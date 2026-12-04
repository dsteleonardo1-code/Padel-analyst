import { describe, expect, it } from "vitest";
import { rosterRows } from "./roster";
import type { Shot } from "./types";

function shot(id: string, playerId: string, team: 1 | 2, outcome: Shot["outcome"]): Shot {
  return {
    id,
    rallyId: "r",
    matchId: "m",
    playerId,
    team,
    tImpact: 1,
    type: "forehand",
    bodySide: "forehand",
    impactX: 0.4,
    impactY: team === 1 ? 0.2 : 0.8,
    landX: 0.5,
    landY: 0.6,
    impactHeight: 1,
    outcome,
    errorReason: outcome === "unforced_error" ? "net" : null,
    errorCause: null,
    situation: "baseline",
    confidence: 0.8,
    manuallyCorrected: false,
    serveNumber: null,
    example: false,
    note: "",
  };
}

describe("four players", () => {
  it("compares you, your partner and each opponent", () => {
    const rows = rosterRows(
      [
        shot("a", "me", 1, "winner"),
        shot("b", "mate", 1, "unforced_error"),
        shot("c", "o1", 2, "winner"),
        shot("d", "o2", 2, "forced_error"),
      ],
      "me",
      new Map([["me", "Io"], ["mate", "Teo"], ["o1", "Ana"], ["o2", "Leo"]]),
    );
    expect(rows.rows.map((row) => row.side)).toEqual(["self", "mate", "opponent", "opponent"]);
    expect(rows.rows[1]).toMatchObject({ name: "Teo", errors: 1, winners: 0 });
    expect(rows.note).toContain("Quattro tracce");
  });

  it("says so when the two opponents share one identity", () => {
    const rows = rosterRows([shot("a", "me", 1, "winner"), shot("b", "opp", 2, "winner")], "me", new Map());
    expect(rows.rows.filter((row) => row.side === "opponent")).toHaveLength(1);
    expect(rows.note).toContain("non sono separati");
  });
});
