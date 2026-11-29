import { describe, expect, it } from "vitest";
import { buildLevel, levelBand, stepLevel } from "./level";
import type { Match, Shot } from "./types";

describe("Fondocampo level", () => {
  it("shows a half-level range and keeps two losses small", () => {
    expect(levelBand(3.2).label).toBe("tra 3 e 3,5");
    let level = 4;
    const first = stepLevel(level, { classified: 10, winners: 1, errors: 7 });
    level = first.exact;
    const second = stepLevel(level, { classified: 10, winners: 1, errors: 7 });
    expect(first.delta).toBeLessThan(0);
    expect(first.delta).toBeGreaterThan(-0.25);
    expect(4 - second.exact).toBeLessThan(0.4);
    expect(second.reason).toContain("errori 7");
    expect(second.reason).toContain("scende");
  });

  it("does not move when almost nothing was classified", () => {
    const step = stepLevel(4, { classified: 2, winners: 0, errors: 2 });
    expect(step.delta).toBe(0);
    expect(step.reason).toContain("resta fermo");
  });

  it("builds one explained step per match", () => {
    const match = {
      id: "m1",
      date: "2026-11-01",
      focusPlayerId: "p1",
    } as Match;
    const shots = Array.from({ length: 8 }, (_, index) => ({
      id: `s${index}`,
      matchId: "m1",
      playerId: "p1",
      outcome: index < 5 ? "unforced_error" : "winner",
      type: "forehand",
    })) as Shot[];
    const view = buildLevel([match], shots);
    expect(view.steps).toHaveLength(1);
    expect(view.steps[0].clipIds).toHaveLength(8);
    expect(view.exact).toBeLessThan(4);
    expect(view.label.startsWith("tra ")).toBe(true);
  });
});
