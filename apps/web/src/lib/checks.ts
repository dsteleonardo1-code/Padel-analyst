import type { Rally, Shot, ShotOutcome } from "./types";

export const LOW_CONFIDENCE = 0.5;

export type CheckFix = "mine" | "theirs" | "in" | "out" | "point-mine" | "point-theirs";

export interface StatCheck {
  id: string;
  label: string;
  value: string;
  confidence: number;
  low: boolean;
  shotIds: string[];
  rallyIds: string[];
}

function confidenceOf(shot: Shot): number {
  if (shot.manuallyCorrected) return 0.95;
  return Number.isFinite(shot.confidence) ? shot.confidence : 0;
}

function pointsCheck(rallies: Rally[]): StatCheck {
  const confidence = rallies.length
    ? Math.round(
        (rallies.reduce((sum, rally) => sum + (rally.winnerMarked ? 0.95 : (rally.winnerConfidence ?? 0.3)), 0) / rallies.length) * 100,
      ) / 100
    : 0;
  const mine = rallies.filter((rally) => rally.winnerTeam === 1).length;
  return {
    id: "points",
    label: "Punti",
    value: rallies.length ? `${mine} tuoi su ${rallies.length}` : "0",
    confidence,
    low: rallies.length > 0 && confidence < LOW_CONFIDENCE,
    shotIds: [],
    rallyIds: rallies.map((rally) => rally.id),
  };
}

function pack(id: string, label: string, value: string, shots: Shot[], rallyIds: string[] = []): StatCheck {
  const confidence = shots.length
    ? Math.round((shots.reduce((sum, shot) => sum + confidenceOf(shot), 0) / shots.length) * 100) / 100
    : 0;
  return {
    id,
    label,
    value,
    confidence,
    low: shots.length > 0 && confidence < LOW_CONFIDENCE,
    shotIds: shots.map((shot) => shot.id),
    rallyIds,
  };
}

/** One row per number the player sees. Low confidence is a "Sei tu?" flag. */
export function statChecks(shots: Shot[], rallies: Rally[]): StatCheck[] {
  const winners = shots.filter((shot) => shot.outcome === "winner");
  const errors = shots.filter((shot) => shot.outcome === "unforced_error" || shot.outcome === "forced_error");
  return [
    pack("shots", "Colpi", String(shots.length), shots),
    pack("winners", "Vincenti", String(winners.length), winners),
    pack("errors", "Errori", String(errors.length), errors),
    pointsCheck(rallies),
  ];
}

export function applyCheckFix(
  shots: Shot[],
  rallies: Rally[],
  check: StatCheck,
  fix: CheckFix,
  focusPlayerId: string,
): { shots: Shot[]; rallies: Rally[] } {
  const shotIds = new Set(check.shotIds);
  const rallyIds = new Set(check.rallyIds);
  const nextShots = shots.map((shot) => {
    if (!shotIds.has(shot.id)) return shot;
    const marked = { ...shot, manuallyCorrected: true, confidence: 0.95 };
    if (fix === "mine") return { ...marked, playerId: focusPlayerId, team: 1 as const };
    if (fix === "theirs") return { ...marked, team: 2 as const };
    if (fix === "in") {
      const outcome: ShotOutcome = "neutral";
      return { ...marked, outcome, errorReason: null, errorCause: null };
    }
    if (fix === "out") {
      return { ...marked, outcome: "unforced_error" as const, errorReason: shot.errorReason ?? "wide", errorCause: shot.errorCause ?? "technique" };
    }
    return shot;
  });
  const nextRallies = rallies.map((rally) => {
    if (!rallyIds.has(rally.id)) return rally;
    if (fix === "point-mine") return { ...rally, winnerTeam: 1 as const, winnerMarked: true, winnerConfidence: 0.95 };
    if (fix === "point-theirs") return { ...rally, winnerTeam: 2 as const, winnerMarked: true, winnerConfidence: 0.95 };
    return rally;
  });
  return { shots: nextShots, rallies: nextRallies };
}
