import { describe, expect, it } from "vitest";
import { applyCheckFix, statChecks } from "./checks";
import { summarize } from "./stats";
import type { Rally, Shot } from "./types";

function shot(partial: Partial<Shot>): Shot {
  return {
    id: "s1",
    rallyId: "r1",
    matchId: "m1",
    playerId: "p1",
    team: 1,
    tImpact: 1,
    type: "forehand",
    bodySide: "forehand",
    impactX: 0.4,
    impactY: 0.7,
    landX: 0.5,
    landY: 0.6,
    impactHeight: 1,
    outcome: "unclassified",
    errorReason: null,
    errorCause: null,
    situation: "baseline",
    confidence: 0.3,
    manuallyCorrected: false,
    serveNumber: null,
    example: false,
    note: "",
    ...partial,
  };
}

describe("Sei tu?", () => {
  it("flags a low-confidence count and lets one tap change the stats", () => {
    const shots = [shot({ id: "a", outcome: "winner" }), shot({ id: "b", outcome: "unforced_error", errorReason: "long" })];
    const rallies: Rally[] = [{ id: "r1", matchId: "m1", number: 1, tStart: 0, tEnd: 3, winnerTeam: null, serverTeam: 1 }];
    const checks = statChecks(shots, rallies);
    expect(checks.find((row) => row.id === "winners")?.low).toBe(true);
    expect(checks.find((row) => row.id === "winners")?.confidence).toBeLessThan(0.5);
    const winners = checks.find((row) => row.id === "winners");
    if (!winners) throw new Error("missing");
    const fixed = applyCheckFix(shots, rallies, winners, "out", "p1");
    expect(fixed.shots.find((item) => item.id === "a")?.outcome).toBe("unforced_error");
    expect(fixed.shots.find((item) => item.id === "a")?.manuallyCorrected).toBe(true);
    expect(summarize(fixed.shots).winners).toBe(0);
    expect(summarize(fixed.shots).unforced).toBe(2);
    const points = statChecks(fixed.shots, fixed.rallies).find((row) => row.id === "points");
    if (!points) throw new Error("missing points");
    const before = statChecks(fixed.shots, fixed.rallies).find((row) => row.id === "points");
    const owned = applyCheckFix(fixed.shots, fixed.rallies, points, "point-mine", "p1");
    expect(owned.rallies[0].winnerTeam).toBe(1);
    const after = statChecks(owned.shots, owned.rallies).find((row) => row.id === "points");
    expect(before).toBeTruthy();
    expect(after).toBeTruthy();
    if (!before || !after) throw new Error("manca la riga punti");
    expect(after.confidence).toBeGreaterThan(before.confidence);
    expect(after?.low).toBe(false);
    expect(after?.value).toContain("1 tuoi");
  });
});
