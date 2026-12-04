import type { ErrorCause, ErrorReason, ShotOutcome } from "./types";

export interface FlightSample {
  t: number;
  x: number;
  y: number;
  /** Wall the ball hit, when the track knows it. */
  glass?: "side" | "back" | null;
}

/** How the ball ended after the last racket contact. Premier Padel. */
export type BallEnd =
  | "in_play"
  | "double_bounce"
  | "por_tres"
  | "por_cuatro"
  | "unreachable"
  | "net"
  | "out"
  | "glass_direct"
  | "glass_after_bounce"
  | "unknown";

export interface PressureFeatures {
  /** Court-lengths per second of the incoming ball. */
  incomingSpeed: number;
  /** 0 at the ground, 1 at head height. */
  height: number;
  /** 0 straight, 1 a sharp angle. */
  angle: number;
  /** How far the player had to run, in court-lengths. */
  runDistance: number;
  /** Seconds between the opponent's contact and this one. */
  reactionTime: number;
  balanced: boolean;
}

export interface RallyShotInput {
  t: number;
  hitter: 1 | 2;
  flight: FlightSample[];
  /**
   * Whether the opponent got a racket on this ball.
   * null means the camera did not show it: do not invent a winner.
   */
  opponentTouched?: boolean | null;
  pressured?: boolean;
  comfortable?: boolean;
  pressure?: PressureFeatures;
  serveNumber?: 1 | 2 | null;
  ball?: BallEnd;
}

export interface RallyShotCall {
  outcome: ShotOutcome;
  errorReason: ErrorReason | null;
  errorCause: ErrorCause | null;
  inOut: "in" | "out" | "unknown";
  lastHitter: 1 | 2 | null;
  isLast: boolean;
  confidence: number;
  note: string;
}

export type CourtSpace = "court" | "image";

const NET = 0.5;

/** Two or more of speed, height, angle, run, late contact or lost balance. */
export function isPressured(features: PressureFeatures): boolean {
  const signals = [
    features.incomingSpeed > 1.2,
    features.height < 0.28,
    features.angle > 0.5,
    features.runDistance > 0.32,
    features.reactionTime < 0.5,
    !features.balanced,
  ].filter(Boolean).length;
  return signals >= 2;
}

export function isComfortable(features: PressureFeatures): boolean {
  return features.balanced && features.reactionTime >= 0.7 && features.incomingSpeed < 0.9 && features.height >= 0.35 && features.angle < 0.35 && features.runDistance < 0.2;
}

export interface PointFacts {
  opponentTouched: boolean;
  pressured: boolean;
  comfortable: boolean;
  serveNumber: 1 | 2 | null;
  ball: BallEnd;
}

/**
 * Who closed the rally, Premier Padel.
 * Opponent never touches a ball that was in play → winner for the one who hit it.
 * Someone touches and then misses → error: forced if they had no time or balance, otherwise gratuito.
 * A second serve that misses is always a double fault (gratuito), even though the returner never touches it.
 * Glass after a valid bounce is still in play. Glass with no bounce is out.
 */
export function decidePoint(facts: PointFacts): {
  outcome: ShotOutcome;
  errorReason: ErrorReason | null;
  errorCause: ErrorCause | null;
  inOut: "in" | "out" | "unknown";
  confidence: number;
  note: string;
} {
  const illegal = facts.ball === "net" || facts.ball === "out" || facts.ball === "glass_direct";
  const winnerBall = facts.ball === "double_bounce" || facts.ball === "por_tres" || facts.ball === "por_cuatro" || facts.ball === "unreachable";
  if (facts.ball === "glass_after_bounce" || facts.ball === "in_play") {
    return {
      outcome: "neutral",
      errorReason: null,
      errorCause: null,
      inOut: "in",
      confidence: 0.78,
      note: "La palla tocca il vetro dopo un rimbalzo valido: è ancora in gioco.",
    };
  }
  if (facts.serveNumber === 2 && illegal) {
    return {
      outcome: "unforced_error",
      errorReason: "double_fault",
      errorCause: "technique",
      inOut: "out",
      confidence: 0.84,
      note: "Doppio fallo: la seconda non entra. Errore gratuito.",
    };
  }
  if (facts.opponentTouched && (winnerBall || illegal)) {
    return miss(facts, facts.ball === "net" ? "net" : facts.ball === "glass_direct" ? "direct_wall" : "long");
  }
  if (!facts.opponentTouched && winnerBall) {
    const label =
      facts.ball === "por_tres" ? "por tres" : facts.ball === "por_cuatro" ? "por cuatro" : facts.ball === "double_bounce" ? "doppio rimbalzo" : "palla irraggiungibile";
    return {
      outcome: "winner",
      errorReason: null,
      errorCause: null,
      inOut: "in",
      confidence: 0.8,
      note: `L'avversario non tocca la palla con la racchetta: vincente (${label}).`,
    };
  }
  if (!facts.opponentTouched && illegal) {
    return miss(facts, facts.ball === "glass_direct" ? "direct_wall" : facts.ball === "net" ? "net" : "long");
  }
  if (facts.ball === "unknown") {
    return {
      outcome: "unclassified",
      errorReason: null,
      errorCause: null,
      inOut: "unknown",
      confidence: 0.28,
      note: "Non vedo se l'avversario ha toccato la palla. Da verificare.",
    };
  }
  return {
    outcome: "unclassified",
    errorReason: null,
    errorCause: null,
    inOut: "unknown",
    confidence: 0.3,
    note: "Traiettoria incompleta. Da verificare.",
  };
}

function miss(facts: PointFacts, reason: ErrorReason): {
  outcome: ShotOutcome;
  errorReason: ErrorReason | null;
  errorCause: ErrorCause | null;
  inOut: "out";
  confidence: number;
  note: string;
} {
  const forced = facts.pressured && !facts.comfortable;
  return {
    outcome: forced ? "forced_error" : "unforced_error",
    errorReason: reason,
    errorCause: forced ? "position" : "technique",
    inOut: "out",
    confidence: 0.76,
    note: forced
      ? "Tocca la palla e la sbaglia senza tempo né equilibrio: errore forzato."
      : "Sbaglia in equilibrio, con tempo: errore gratuito.",
  };
}

export function inferEnd(flight: FlightSample[], space: CourtSpace): BallEnd {
  const bounces = countBounces(flight);
  const sides = flight.filter((point) => point.glass === "side").length;
  const backs = flight.filter((point) => point.glass === "back").length;
  if (bounces >= 1 && sides >= 1 && backs >= 1) return sides + backs >= 3 ? "por_cuatro" : "por_tres";
  if (backs >= 1 && bounces === 0) return "glass_direct";
  if (backs >= 1 && bounces >= 1) return "glass_after_bounce";
  const edge = space === "court" ? 0.01 : 0.03;
  for (let index = 1; index < flight.length; index += 1) {
    const point = flight[index];
    if (space === "court" && Math.abs(point.y - NET) <= 0.015) {
      const later = flight.slice(index);
      const crossed = later.some((sample) => Math.abs(sample.y - NET) > 0.08);
      if (!crossed) return "net";
    }
    if (point.x < -edge || point.x > 1 + edge || point.y < -edge || point.y > 1 + edge) return "out";
  }
  if (bounces >= 2) return "double_bounce";
  if (bounces === 1) return "unreachable";
  return "unknown";
}

export function callRally(shots: RallyShotInput[], space: CourtSpace = "court"): RallyShotCall[] {
  const judged = shots.map((shot, index) => judgeShot(shot, index, shots.length));
  if (space !== "image") return judged;
  return judged.map((call) => ({
    outcome: "unclassified" as const,
    errorReason: null,
    errorCause: null,
    inOut: "unknown" as const,
    lastHitter: null,
    isLast: call.isLast,
    confidence: 0.36,
    note: "Senza i quattro angoli del campo l'esito è da controllare.",
  }));
}

function judgeShot(shot: RallyShotInput, index: number, count: number): RallyShotCall {
    const last = index === count - 1;
    const flight = shot.flight.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
    if (!last) {
      return {
        outcome: "neutral",
        errorReason: null,
        errorCause: null,
        inOut: "in",
        lastHitter: null,
        isLast: false,
        confidence: 0.62,
        note: "C'è un colpo dopo: la palla è tornata.",
      };
    }
    if (!flight.length && !shot.ball) {
      return {
        outcome: "unclassified",
        errorReason: null,
        errorCause: null,
        inOut: "unknown",
        lastHitter: shot.hitter,
        isLast: true,
        confidence: 0.22,
        note: "Non ho seguito la palla dopo il colpo. Esito da controllare.",
      };
    }
    const ball = shot.ball ?? inferEnd(flight, "court");
    const pressured = shot.pressure ? isPressured(shot.pressure) : Boolean(shot.pressured);
    const comfortable = shot.comfortable ?? (shot.pressure ? isComfortable(shot.pressure) : !pressured);
    const touch = shot.opponentTouched;
    const decision = decidePoint({
      opponentTouched: touch === true,
      pressured,
      comfortable,
      serveNumber: shot.serveNumber ?? null,
      ball,
    });
    if (touch == null && decision.outcome === "winner") {
      return {
        outcome: "unclassified",
        errorReason: null,
        errorCause: null,
        inOut: decision.inOut,
        lastHitter: null,
        isLast: true,
        confidence: 0.34,
        note: "Non vedo se l'avversario ha toccato la palla. Da verificare.",
      };
    }
    return {
      ...decision,
      confidence: decision.confidence,
      lastHitter: decision.outcome === "winner" ? shot.hitter : decision.outcome === "neutral" ? null : shot.hitter,
      isLast: true,
    };
}

function sample(points: Array<[number, number, FlightSample["glass"]]>): FlightSample[] {
  return points.map(([x, y, glass], index) => ({ t: index * 0.08, x, y, glass: glass ?? null }));
}

/** One of every Premier Padel example. The flight is what the old rule saw; `ball` is the real ending. */
export const PREMIER_CASES: Array<{ name: string; truth: ShotOutcome; input: RallyShotInput }> = [
  {
    name: "Smash por tres",
    truth: "winner",
    input: { t: 0, hitter: 1, opponentTouched: false, ball: "por_tres", flight: sample([[0.4, 0.4, null], [0.9, 0.7, "side"], [1.12, 0.9, "back"]]) },
  },
  {
    name: "Smash por cuatro",
    truth: "winner",
    input: { t: 0, hitter: 1, opponentTouched: false, ball: "por_cuatro", flight: sample([[0.4, 0.35, null], [0.15, 0.6, "side"], [0.8, 0.95, "back"], [1.1, 0.7, "side"]]) },
  },
  {
    name: "Volée angolata",
    truth: "winner",
    input: { t: 0, hitter: 1, opponentTouched: false, ball: "unreachable", flight: sample([[0.5, 0.4, null], [0.85, 0.62, null], [0.9, 0.5, null]]) },
  },
  {
    name: "Drop a due rimbalzi",
    truth: "winner",
    input: { t: 0, hitter: 1, opponentTouched: false, ball: "double_bounce", flight: sample([[0.5, 0.2, null], [0.5, 0.55, null], [0.5, 0.4, null], [0.5, 0.7, null], [0.5, 0.55, null]]) },
  },
  {
    name: "Volée comoda in rete",
    truth: "unforced_error",
    input: { t: 0, hitter: 1, opponentTouched: false, comfortable: true, pressured: false, ball: "net", flight: sample([[0.5, 0.3, null], [0.5, 0.48, null], [0.5, 0.5, null], [0.5, 0.505, null]]) },
  },
  {
    name: "Volée sul vetro di fondo",
    truth: "unforced_error",
    input: { t: 0, hitter: 1, opponentTouched: false, comfortable: true, pressured: false, ball: "glass_direct", flight: sample([[0.5, 0.4, null], [0.5, 0.75, null], [0.5, 0.96, "back"]]) },
  },
  {
    name: "Risposta su seconda lenta",
    truth: "unforced_error",
    input: { t: 0, hitter: 2, opponentTouched: true, comfortable: true, pressured: false, ball: "out", flight: sample([[0.4, 0.3, null], [0.45, 0.5, null], [0.5, 1.08, null]]) },
  },
  {
    name: "Lob lungo comodo",
    truth: "unforced_error",
    input: { t: 0, hitter: 1, opponentTouched: false, comfortable: true, pressured: false, ball: "out", flight: sample([[0.5, 0.4, null], [0.5, 0.8, null], [0.5, 1.1, null]]) },
  },
  {
    name: "Doppio fallo",
    truth: "unforced_error",
    input: { t: 0, hitter: 1, opponentTouched: false, comfortable: true, serveNumber: 2, ball: "out", flight: sample([[0.5, 0.15, null], [0.2, 0.4, null], [-0.08, 0.55, null]]) },
  },
  {
    name: "Smash toccato che esce",
    truth: "forced_error",
    input: { t: 0, hitter: 2, opponentTouched: true, pressured: true, comfortable: false, ball: "out", flight: sample([[0.5, 0.2, null], [0.55, 0.5, null], [1.15, 0.4, null]]) },
  },
  {
    name: "Víbora bassa in rete",
    truth: "forced_error",
    input: { t: 0, hitter: 2, opponentTouched: true, pressured: true, comfortable: false, ball: "net", flight: sample([[0.7, 0.2, null], [0.55, 0.4, null], [0.5, 0.5, null], [0.5, 0.502, null]]) },
  },
  {
    name: "Volée sui piedi",
    truth: "forced_error",
    input: { t: 0, hitter: 2, opponentTouched: true, pressured: true, comfortable: false, ball: "net", flight: sample([[0.3, 0.15, null], [0.45, 0.4, null], [0.5, 0.5, null], [0.5, 0.503, null]]) },
  },
  {
    name: "Vetro dopo il rimbalzo",
    truth: "neutral",
    input: { t: 0, hitter: 1, opponentTouched: false, ball: "glass_after_bounce", flight: sample([[0.5, 0.2, null], [0.5, 0.6, null], [0.5, 0.45, null], [0.5, 0.92, "back"]]) },
  },
];

function countBounces(flight: FlightSample[]): number {
  let bounces = 0;
  for (let index = 1; index < flight.length - 1; index += 1) {
    const before = flight[index].y - flight[index - 1].y;
    const after = flight[index + 1].y - flight[index].y;
    const inside = flight[index].x >= -0.02 && flight[index].x <= 1.02 && flight[index].y >= -0.02 && flight[index].y <= 1.02;
    if (before * after < 0 && inside) bounces += 1;
  }
  return bounces;
}
