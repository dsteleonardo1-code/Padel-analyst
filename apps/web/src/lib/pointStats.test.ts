import { describe, expect, it } from "vitest";
import { pointLines, pointTally } from "./pointStats";
import type { Rally, Shot } from "./types";

function shot(partial: Partial<Shot> & Pick<Shot, "id" | "rallyId" | "outcome" | "team" | "type">): Shot {
  return {
    matchId: "m",
    playerId: partial.team === 2 ? "opp" : "me",
    tImpact: 1,
    bodySide: "forehand",
    impactX: 0.5,
    impactY: 0.2,
    landX: 0.5,
    landY: 0.8,
    impactHeight: 1,
    errorReason: null,
    errorCause: null,
    situation: "baseline",
    confidence: 0.8,
    manuallyCorrected: false,
    serveNumber: null,
    example: false,
    note: "",
    ...partial,
  };
}

const rally = (id: string, number: number): Rally => ({
  id,
  matchId: "m",
  number,
  tStart: number,
  tEnd: number + 1,
  winnerTeam: null,
  serverTeam: 1,
});

describe("point lines", () => {
  it("credits a winner to the hitter and an error to the other side", () => {
    const lines = pointLines(
      [
        shot({ id: "a", rallyId: "r1", outcome: "winner", team: 1, type: "smash", playerId: "me", tImpact: 2 }),
        shot({ id: "b", rallyId: "r2", outcome: "unforced_error", team: 2, type: "backhand", playerId: "opp", tImpact: 8, confidence: 0.8 }),
        shot({ id: "c", rallyId: "r3", outcome: "unclassified", team: 1, type: "forehand", playerId: "me", tImpact: 14, confidence: 0.3 }),
      ],
      [rally("r1", 1), rally("r2", 2), rally("r3", 3)],
      "me",
      "m",
    );
    expect(lines[0]).toMatchObject({ winner: "ours", how: "winner", shot: "smash", by: "self" });
    expect(lines[1]).toMatchObject({ winner: "ours", how: "unforced_error", shot: "backhand", by: "opponent" });
    expect(lines[2].winner).toBe("unknown");
    expect(lines[2].how).toBe("unknown");
    expect(pointTally(lines)).toEqual({ ours: 2, theirs: 0, unknown: 1 });
  });

  it("does not count a low-confidence winner as a closed point", () => {
    const lines = pointLines(
      [shot({ id: "a", rallyId: "r1", outcome: "forced_error", team: 1, type: "vibora", playerId: "mate", confidence: 0.36 })],
      [rally("r1", 1)],
      "me",
      "m",
    );
    expect(lines[0]).toMatchObject({ winner: "theirs", how: "forced_error", by: "mate", shot: "vibora" });
    expect(pointTally(lines).unknown).toBe(1);
    expect(pointTally(lines).theirs).toBe(0);
  });
});
