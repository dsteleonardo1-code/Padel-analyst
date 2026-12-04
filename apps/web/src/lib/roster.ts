import { isError } from "./stats";
import type { Shot } from "./types";

export interface RosterRow {
  playerId: string;
  name: string;
  side: "self" | "mate" | "opponent";
  shots: number;
  winners: number;
  errors: number;
  netShare: number | null;
}

export function rosterRows(shots: Shot[], focusId: string, names: Map<string, string>): { rows: RosterRow[]; note: string } {
  const ids = [...new Set(shots.map((shot) => shot.playerId))];
  const rows = ids.map((playerId) => {
    const mine = shots.filter((shot) => shot.playerId === playerId);
    const sample = mine[0];
    const side: RosterRow["side"] = playerId === focusId ? "self" : sample?.team === 1 ? "mate" : "opponent";
    const net = mine.filter((shot) => shot.impactY >= 0.32).length;
    return {
      playerId,
      name: names.get(playerId) ?? playerId,
      side,
      shots: mine.length,
      winners: mine.filter((shot) => shot.outcome === "winner").length,
      errors: mine.filter((shot) => isError(shot.outcome)).length,
      netShare: mine.length ? net / mine.length : null,
    };
  });
  rows.sort((a, b) => sideRank(a.side) - sideRank(b.side) || b.shots - a.shots);
  const opponents = rows.filter((row) => row.side === "opponent").length;
  const note = opponents < 2
    ? "I due avversari non sono separati: i colpi dall'altra parte restano insieme."
    : "Quattro tracce distinte. Il confronto usa solo i colpi già attribuiti.";
  return { rows, note };
}

function sideRank(side: RosterRow["side"]): number {
  if (side === "self") return 0;
  if (side === "mate") return 1;
  return 2;
}
