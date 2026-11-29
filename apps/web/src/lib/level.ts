import { isError, summarize } from "./stats";
import type { Match, Shot } from "./types";

export const LEVEL_START = 4;
export const LEVEL_MIN = 1;
export const LEVEL_MAX = 7;

export interface LevelStep {
  matchId: string;
  date: string;
  exact: number;
  delta: number;
  reason: string;
  clipIds: string[];
}

export interface LevelView {
  exact: number;
  /** Inclusive band shown on the free plan, half a level wide. */
  low: number;
  high: number;
  label: string;
  steps: LevelStep[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatLevel(value: number): string {
  const text = (Math.round(value * 10) / 10).toFixed(1).replace(".", ",");
  return text.endsWith(",0") ? text.slice(0, -2) : text;
}

export function levelBand(exact: number): { low: number; high: number; label: string } {
  const clamped = clamp(exact, LEVEL_MIN, LEVEL_MAX);
  const low = Math.floor(clamped * 2) / 2;
  const high = Math.min(LEVEL_MAX, low + 0.5);
  return { low, high, label: `tra ${formatLevel(low)} e ${formatLevel(high)}` };
}

/**
 * One match can move the level by at most ~0.2, and only in proportion to how
 * many shots were actually classified. Two losses cannot drop a level by a whole point.
 */
export function stepLevel(
  previous: number,
  input: { classified: number; winners: number; errors: number },
): { exact: number; delta: number; reason: string } {
  if (input.classified < 4) {
    return {
      exact: round2(clamp(previous, LEVEL_MIN, LEVEL_MAX)),
      delta: 0,
      reason: "Meno di 4 colpi classificati: il livello resta fermo.",
    };
  }
  const signal = clamp((input.winners - input.errors) / input.classified, -1, 1);
  const weight = Math.min(1, input.classified / 16);
  const raw = 0.2 * signal * weight;
  const exact = round2(clamp(previous + raw, LEVEL_MIN, LEVEL_MAX));
  const delta = round2(exact - previous);
  const direction = delta > 0 ? "sale" : delta < 0 ? "scende" : "resta fermo";
  const reason = `Vincenti ${input.winners}, errori ${input.errors}, su ${input.classified} colpi classificati. Il livello ${direction} di ${formatLevel(Math.abs(delta))}.`;
  return { exact, delta, reason };
}

export function buildLevel(matches: Match[], shots: Shot[]): LevelView {
  const ordered = [...matches].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  let exact = LEVEL_START;
  const steps: LevelStep[] = [];
  for (const match of ordered) {
    const mine = shots.filter((shot) => shot.matchId === match.id && shot.playerId === match.focusPlayerId);
    const summary = summarize(mine);
    const step = stepLevel(exact, {
      classified: summary.classified,
      winners: summary.winners,
      errors: summary.errors,
    });
    exact = step.exact;
    const clipIds = mine.filter((shot) => shot.outcome === "winner" || isError(shot.outcome)).map((shot) => shot.id);
    steps.push({ matchId: match.id, date: match.date, exact, delta: step.delta, reason: step.reason, clipIds });
  }
  const band = levelBand(exact);
  return { exact, ...band, steps };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
