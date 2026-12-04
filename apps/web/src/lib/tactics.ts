import type { Shot, Sport } from "./types";

export type Role = "self" | "mate" | "oppA" | "oppB";
export type Phase = "defense" | "attack" | "neutral";

export interface Spot {
  x: number;
  y: number;
}

export interface Placed {
  role: Role;
  name: string;
  measured: Spot | null;
  ideal: Spot;
  far: boolean;
}

const FAR = 0.18;

function clamp(value: number): number {
  return Math.min(0.92, Math.max(0.08, value));
}

/** Basic shapes. Nobody crosses the net: 0 is your baseline, 0.5 is the net. */
export function idealSpots(sport: Sport, phase: Phase, ballX: number | null): Record<Role, Spot> {
  const attack = phase === "attack";
  const defense = phase === "defense";
  const ownY = sport === "tennis" ? 0.16 : attack ? 0.4 : defense ? 0.14 : 0.28;
  const theirY = sport === "tennis" ? 0.84 : attack ? 0.78 : defense ? 0.62 : 0.72;
  const spots: Record<Role, Spot> = {
    self: { x: 0.32, y: ownY },
    mate: { x: 0.68, y: ownY },
    oppA: { x: 0.34, y: theirY },
    oppB: { x: 0.66, y: theirY },
  };
  if (ballX == null) return spots;
  const toward = clamp(ballX);
  const own = toward < 0.5 ? "self" : "mate";
  spots[own] = { x: clamp(spots[own].x + (toward - spots[own].x) * 0.45), y: spots[own].y };
  if (sport === "tennis" && phase !== "attack") {
    spots.self = { x: clamp(0.5 + (spots.self.x - 0.5) * 0.35), y: ownY };
    spots.mate = { x: clamp(0.5 + (spots.mate.x - 0.5) * 0.35), y: ownY };
  }
  return spots;
}

export function phaseAt(shots: Shot[], time: number): Phase {
  const past = shots.filter((shot) => shot.tImpact <= time + 0.05).sort((a, b) => b.tImpact - a.tImpact)[0];
  if (!past) return "neutral";
  const overhead = past.type === "smash" || past.type === "bandeja" || past.type === "vibora";
  const volley = past.type === "forehand_volley" || past.type === "backhand_volley";
  if (past.team === 1 && (overhead || volley)) return "attack";
  if (past.team === 2 && (overhead || past.landY < 0.22)) return "defense";
  return "neutral";
}

function lerp(shots: Shot[], time: number): Spot | null {
  if (!shots.length) return null;
  const ordered = [...shots].sort((a, b) => a.tImpact - b.tImpact);
  let prev: Shot | null = null;
  let next: Shot | null = null;
  for (const shot of ordered) {
    if (shot.tImpact <= time) prev = shot;
    else {
      next = shot;
      break;
    }
  }
  const anchor = prev ?? next;
  if (!anchor) return null;
  if (!prev || !next || next.tImpact - prev.tImpact > 5) {
    return { x: clamp(anchor.impactX), y: clamp(anchor.impactY) };
  }
  const mix = (time - prev.tImpact) / (next.tImpact - prev.tImpact);
  return {
    x: clamp(prev.impactX + (next.impactX - prev.impactX) * mix),
    y: clamp(prev.impactY + (next.impactY - prev.impactY) * mix),
  };
}

function farFrom(measured: Spot | null, ideal: Spot): boolean {
  if (!measured) return false;
  return Math.hypot(measured.x - ideal.x, measured.y - ideal.y) > FAR;
}

export interface CourtFrame {
  phase: Phase;
  players: Placed[];
  note: string;
  /** Share of the focus player's shots, not of the clock. Null when there are none. */
  netShare: number | null;
  baselineShare: number | null;
  heat: Array<{ x: number; y: number; n: number }>;
  landings: Spot[];
}

export function courtFrame(
  sport: Sport,
  shots: Shot[],
  focusId: string,
  names: Map<string, string>,
  time: number,
): CourtFrame {
  const mine = shots.filter((shot) => shot.playerId === focusId);
  const mates = shots.filter((shot) => shot.team === 1 && shot.playerId !== focusId);
  const foes = shots.filter((shot) => shot.team === 2);
  const foeIds = [...new Set(foes.map((shot) => shot.playerId))];
  const leftFoe = foeIds.length > 1
    ? [...foeIds].sort((a, b) => averageX(foes, a) - averageX(foes, b))
    : foeIds;
  const phase = phaseAt(shots, time);
  const ball = [...shots].filter((shot) => shot.tImpact <= time).sort((a, b) => b.tImpact - a.tImpact)[0];
  const ideal = idealSpots(sport, phase, ball?.landX ?? null);
  const measured: Record<Role, { spot: Spot | null; id: string | null }> = {
    self: { spot: lerp(mine, time), id: focusId },
    mate: { spot: lerp(mates, time), id: mates[0]?.playerId ?? null },
    oppA: { spot: lerp(foes.filter((shot) => shot.playerId === leftFoe[0]), time), id: leftFoe[0] ?? null },
    oppB: { spot: lerp(foes.filter((shot) => shot.playerId === leftFoe[1]), time), id: leftFoe[1] ?? null },
  };
  const players = (Object.keys(measured) as Role[]).map((role) => {
    const row = measured[role];
    return {
      role,
      name: row.id ? names.get(row.id) ?? role : role,
      measured: row.spot,
      ideal: ideal[role],
      far: farFrom(row.spot, ideal[role]),
    };
  });
  const net = mine.filter((shot) => shot.impactY >= 0.32).length;
  const known = mine.length;
  return {
    phase,
    players,
    note: known
      ? "I pallini seguono i colpi già letti, non la corsa continua. I fantasmi sono la posizione di base."
      : "Nessun colpo del giocatore. Mostro solo la posizione di base.",
    netShare: known ? net / known : null,
    baselineShare: known ? (known - net) / known : null,
    heat: heatOf(mine),
    landings: mine.map((shot) => ({ x: shot.landX, y: shot.landY })),
  };
}

function averageX(shots: Shot[], id: string): number {
  const rows = shots.filter((shot) => shot.playerId === id);
  if (!rows.length) return 0.5;
  return rows.reduce((sum, shot) => sum + shot.impactX, 0) / rows.length;
}

function heatOf(shots: Shot[]): Array<{ x: number; y: number; n: number }> {
  const cells = new Map<string, { x: number; y: number; n: number }>();
  for (const shot of shots) {
    const x = Math.floor(Math.min(0.999, Math.max(0, shot.impactX)) * 8) / 8;
    const y = Math.floor(Math.min(0.999, Math.max(0, shot.impactY)) * 10) / 10;
    const key = `${x}:${y}`;
    const cell = cells.get(key) ?? { x, y, n: 0 };
    cell.n += 1;
    cells.set(key, cell);
  }
  return [...cells.values()];
}
