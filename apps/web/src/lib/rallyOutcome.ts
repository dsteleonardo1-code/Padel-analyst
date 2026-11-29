import type { ErrorCause, ErrorReason, ShotOutcome } from "./types";

export interface FlightSample {
  t: number;
  x: number;
  y: number;
}

export interface RallyShotInput {
  t: number;
  hitter: 1 | 2;
  flight: FlightSample[];
  pressured: boolean;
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

/**
 * Court space uses the padel rectangle. Image space only sees the frame:
 * leaving the picture is not the same as leaving the court, so the confidence stays under 50%.
 */
export function callRally(shots: RallyShotInput[], space: CourtSpace = "court"): RallyShotCall[] {
  return shots.map((shot, index) => {
    const last = index === shots.length - 1;
    const flight = shot.flight.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
    if (!flight.length) {
      return {
        outcome: "unclassified",
        errorReason: null,
        errorCause: null,
        inOut: "unknown",
        lastHitter: last ? shot.hitter : null,
        isLast: last,
        confidence: 0.22,
        note: "Palla non seguita dopo il colpo. Esito da verificare.",
      };
    }
    const end = readFlight(flight, space);
    if (!last) {
      return {
        outcome: "neutral",
        errorReason: null,
        errorCause: null,
        inOut: end.kind === "out" || end.kind === "net" ? "out" : end.kind === "in" ? "in" : "unknown",
        lastHitter: null,
        isLast: false,
        confidence: cap(end.kind === "unknown" ? 0.34 : 0.66, space),
        note: "C'è un colpo dopo: la palla è tornata.",
      };
    }
    if (end.kind === "out" || end.kind === "net") {
      const forced = shot.pressured;
      return {
        outcome: forced ? "forced_error" : "unforced_error",
        errorReason: end.kind === "net" ? "net" : end.reason,
        errorCause: forced ? "position" : "technique",
        inOut: "out",
        lastHitter: shot.hitter,
        isLast: true,
        confidence: cap(end.confidence, space),
        note: forced
          ? "Errore sotto pressione."
          : "Errore gratuito: la palla esce o prende la rete, senza pressione evidente.",
      };
    }
    if (end.kind === "in") {
      return {
        outcome: "winner",
        errorReason: null,
        errorCause: null,
        inOut: "in",
        lastHitter: shot.hitter,
        isLast: true,
        confidence: cap(end.confidence, space),
        note: space === "court"
          ? "Ultimo colpo, rimbalzo dentro, nessuno risponde."
          : "Scambio finito con la palla ancora in quadro. Le linee non sono misurate: da verificare.",
      };
    }
    return {
      outcome: "unclassified",
      errorReason: null,
      errorCause: null,
      inOut: "unknown",
      lastHitter: last ? shot.hitter : null,
      isLast: last,
      confidence: 0.28,
      note: "Traiettoria incompleta. Da verificare.",
    };
  });
}

function cap(confidence: number, space: CourtSpace): number {
  if (space === "image") return Math.min(confidence, 0.46);
  return confidence;
}

function readFlight(flight: FlightSample[], space: CourtSpace): {
  kind: "in" | "out" | "net" | "unknown";
  reason: ErrorReason | null;
  confidence: number;
} {
  const edge = space === "court" ? 0.01 : 0.03;
  for (let index = 1; index < flight.length; index += 1) {
    const point = flight[index];
    if (space === "court" && Math.abs(point.y - NET) <= 0.015) {
      const later = flight.slice(index);
      const crossed = later.some((sample) => Math.abs(sample.y - NET) > 0.08);
      if (!crossed) return { kind: "net", reason: "net", confidence: 0.7 };
    }
    if (point.x < -edge || point.x > 1 + edge) return { kind: "out", reason: "wide", confidence: space === "court" ? 0.74 : 0.44 };
    if (point.y < -edge || point.y > 1 + edge) return { kind: "out", reason: "long", confidence: space === "court" ? 0.74 : 0.44 };
  }
  for (let index = 1; index < flight.length - 1; index += 1) {
    const before = flight[index].y - flight[index - 1].y;
    const after = flight[index + 1].y - flight[index].y;
    const inside = flight[index].x >= 0 && flight[index].x <= 1 && flight[index].y >= 0 && flight[index].y <= 1;
    if (before * after < 0 && inside) return { kind: "in", reason: null, confidence: space === "court" ? 0.72 : 0.42 };
  }
  return { kind: "unknown", reason: null, confidence: 0.3 };
}
