import type { Rally, Shot, ShotType } from "./types";

export interface PointLine {
  rallyId: string;
  number: number;
  t: number;
  winner: "ours" | "theirs" | "unknown";
  how: "winner" | "forced_error" | "unforced_error" | "unknown";
  shot: ShotType | null;
  by: "self" | "mate" | "opponent" | "unknown";
  confidence: number;
  note: string;
}

function roleOf(shot: Shot, focusId: string): PointLine["by"] {
  if (shot.playerId === focusId) return "self";
  if (shot.team === 1) return "mate";
  if (shot.team === 2) return "opponent";
  return "unknown";
}

/**
 * One line per rally. The last shot decides, with the Premier Padel outcome already stored on that shot.
 * An unclassified ending stays unknown.
 */
export function pointLines(shots: Shot[], rallies: Rally[], focusId: string, matchId: string): PointLine[] {
  return rallies
    .filter((rally) => rally.matchId === matchId)
    .sort((a, b) => a.number - b.number)
    .map((rally) => {
      const rallyShots = shots.filter((shot) => shot.rallyId === rally.id).sort((a, b) => a.tImpact - b.tImpact);
      const last = rallyShots[rallyShots.length - 1];
      if (!last || last.outcome === "unclassified" || last.outcome === "neutral") {
        return {
          rallyId: rally.id,
          number: rally.number,
          t: last?.tImpact ?? rally.tEnd,
          winner: "unknown" as const,
          how: "unknown" as const,
          shot: last && last.type !== "unclassified" ? last.type : null,
          by: last ? roleOf(last, focusId) : "unknown",
          confidence: last?.confidence ?? rally.winnerConfidence ?? 0.2,
          note: "Chiusura non vista. Il punto resta da verificare.",
        };
      }
      const missed = last.outcome === "forced_error" || last.outcome === "unforced_error";
      const winnerTeam = missed ? (last.team === 1 ? 2 : 1) : last.team;
      const confirmed = rally.winnerMarked && rally.winnerTeam != null ? rally.winnerTeam : winnerTeam;
      return {
        rallyId: rally.id,
        number: rally.number,
        t: last.tImpact,
        winner: confirmed === 1 ? "ours" as const : "theirs" as const,
        how: last.outcome,
        shot: last.type === "unclassified" ? null : last.type,
        by: roleOf(last, focusId),
        confidence: last.manuallyCorrected ? 1 : last.confidence,
        note: last.manuallyCorrected ? "Chiusura corretta a mano." : last.note || "Chiusura letta dall'ultimo colpo.",
      };
    });
}

export function pointTally(lines: PointLine[]): { ours: number; theirs: number; unknown: number } {
  return {
    ours: lines.filter((line) => line.winner === "ours" && line.confidence >= 0.5).length,
    theirs: lines.filter((line) => line.winner === "theirs" && line.confidence >= 0.5).length,
    unknown: lines.filter((line) => line.winner === "unknown" || line.confidence < 0.5).length,
  };
}
