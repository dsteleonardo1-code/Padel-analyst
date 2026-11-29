import type { ShotType } from "./types";

export interface TypeLine {
  type: ShotType | string;
  shots: number;
  errors: number;
}

export interface TrainingSummary {
  shots: number;
  inShots: number;
  inPct: number | null;
  streak: number;
  byType: TypeLine[];
}

function isIn(outcome: string): boolean {
  return outcome === "winner" || outcome === "neutral";
}

function isError(outcome: string): boolean {
  return outcome === "unforced_error" || outcome === "forced_error";
}

/** Session numbers for a training video. No score, no sets. */
export function trainingStats(shots: Array<{ outcome: string; type: string }>): TrainingSummary {
  const inShots = shots.filter((shot) => isIn(shot.outcome)).length;
  const decided = shots.filter((shot) => isIn(shot.outcome) || isError(shot.outcome)).length;
  let run = 0;
  let streak = 0;
  for (const shot of shots) {
    if (isIn(shot.outcome)) {
      run += 1;
      streak = Math.max(streak, run);
    } else if (isError(shot.outcome)) run = 0;
  }
  const map = new Map<string, TypeLine>();
  for (const shot of shots) {
    const row = map.get(shot.type) ?? { type: shot.type, shots: 0, errors: 0 };
    row.shots += 1;
    if (isError(shot.outcome)) row.errors += 1;
    map.set(shot.type, row);
  }
  return {
    shots: shots.length,
    inShots,
    inPct: decided ? inShots / decided : null,
    streak,
    byType: [...map.values()].filter((row) => row.errors > 0 || row.shots > 0),
  };
}
