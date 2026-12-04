import { courtSize, normToMeters } from "./courtPlan";
import type { Shot, Sport } from "./types";

export type Role = "self" | "mate" | "oppA" | "oppB";
export type Phase = "defense" | "attack" | "neutral";

/** Metres from the left sideline and from the near baseline. */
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

const FAR_M = 2.2;

function clampMeter(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Recommended spots in metres. Nobody stands on the far side of the net. */
export function idealSpots(sport: Sport, phase: Phase, ballX: number | null): Record<Role, Spot> {
  const size = courtSize(sport);
  const net = size.lengthM / 2;
  const attack = phase === "attack";
  const defense = phase === "defense";
  const ownY = sport === "tennis" ? (defense ? 1.8 : attack ? 9.2 : 2.3) : defense ? 1.8 : attack ? 8.4 : 4;
  const left = sport === "tennis" ? 3.1 : 2.7;
  const right = size.widthM - left;
  const spots: Record<Role, Spot> = {
    self: { x: left, y: ownY },
    mate: { x: right, y: ownY },
    oppA: { x: left, y: size.lengthM - ownY },
    oppB: { x: right, y: size.lengthM - ownY },
  };
  if (ownY >= net) spots.self.y = net - 1.2;
  if (spots.mate.y >= net) spots.mate.y = net - 1.2;
  if (ballX != null) {
    const ball = clampMeter(ballX * size.widthM, 0.4, size.widthM - 0.4);
    const own = ball < size.widthM / 2 ? "self" : "mate";
    spots[own] = {
      x: clampMeter(spots[own].x + (ball - spots[own].x) * 0.45, 0.6, size.widthM - 0.6),
      y: spots[own].y,
    };
  }
  if (sport === "tennis" && phase !== "attack") {
    const mid = size.widthM / 2;
    spots.self = { x: mid + (spots.self.x - mid) * 0.35, y: spots.self.y };
    spots.mate = { x: mid + (spots.mate.x - mid) * 0.35, y: spots.mate.y };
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

function lerp(shots: Shot[], time: number, sport: Sport): Spot | null {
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
  if (!prev || !next || next.tImpact - prev.tImpact > 5) return normToMeters(sport, anchor.impactX, anchor.impactY);
  const mix = (time - prev.tImpact) / (next.tImpact - prev.tImpact);
  return normToMeters(
    sport,
    prev.impactX + (next.impactX - prev.impactX) * mix,
    prev.impactY + (next.impactY - prev.impactY) * mix,
  );
}

function farFrom(measured: Spot | null, ideal: Spot): boolean {
  if (!measured) return false;
  return Math.hypot(measured.x - ideal.x, measured.y - ideal.y) > FAR_M;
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
    self: { spot: lerp(mine, time, sport), id: focusId },
    mate: { spot: lerp(mates, time, sport), id: mates[0]?.playerId ?? null },
    oppA: { spot: lerp(foes.filter((shot) => shot.playerId === leftFoe[0]), time, sport), id: leftFoe[0] ?? null },
    oppB: { spot: lerp(foes.filter((shot) => shot.playerId === leftFoe[1]), time, sport), id: leftFoe[1] ?? null },
  };
  const roleName: Record<Role, string> = { self: "Tu", mate: "Compagno", oppA: "Avversario", oppB: "Altro avversario" };
  const players = (Object.keys(measured) as Role[]).map((role) => {
    const row = measured[role];
    return {
      role,
      name: row.id ? names.get(row.id) ?? roleName[role] : roleName[role],
      measured: row.spot,
      ideal: ideal[role],
      far: farFrom(row.spot, ideal[role]),
    };
  });
  const size = courtSize(sport);
  const net = mine.filter((shot) => shot.impactY * size.lengthM >= size.netSideM).length;
  const known = mine.length;
  return {
    phase,
    players,
    note: known
      ? "I pallini seguono i colpi già letti. Quelli sbiaditi sono dove conviene stare."
      : "Ancora nessun colpo tuo. Si vede solo dove conviene stare.",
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
