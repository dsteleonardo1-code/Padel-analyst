import { describe, expect, it } from "vitest";
import { PADEL_SIZE, TENNIS_SIZE } from "./courtPlan";
import { courtFrame, idealSpots } from "./tactics";
import type { Shot } from "./types";

function shot(partial: Partial<Shot> & Pick<Shot, "id" | "playerId" | "team" | "tImpact" | "type" | "impactX" | "impactY">): Shot {
  return {
    rallyId: "r",
    matchId: "m",
    bodySide: "forehand",
    landX: 0.5,
    landY: 0.7,
    impactHeight: 1,
    outcome: "neutral",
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

describe("top-down positions", () => {
  it("keeps the pair level at the net after an attack and deep when defending", () => {
    const attack = idealSpots("padel", "attack", null);
    expect(attack.self.y).toBeCloseTo(attack.mate.y);
    expect(attack.self.y).toBeGreaterThan(PADEL_SIZE.serviceFromBaselineM);
    expect(attack.self.y).toBeLessThan(PADEL_SIZE.lengthM / 2);
    const defense = idealSpots("padel", "defense", 0.2);
    expect(defense.self.y).toBeLessThan(PADEL_SIZE.serviceFromBaselineM);
    expect(defense.self.x).toBeLessThan(defense.mate.x);
  });

  it("pulls a tennis player back toward the middle after the shot", () => {
    const spots = idealSpots("tennis", "neutral", 0.2);
    expect(Math.abs(spots.self.x - TENNIS_SIZE.widthM / 2)).toBeLessThan(1.6);
    expect(spots.self.y).toBeLessThan(TENNIS_SIZE.serviceFromBaselineM);
  });

  it("flags a player who is far from the recommended spot", () => {
    const frame = courtFrame(
      "padel",
      [
        shot({ id: "a", playerId: "me", team: 1, tImpact: 1, type: "smash", impactX: 0.8, impactY: 0.1 }),
        shot({ id: "b", playerId: "mate", team: 1, tImpact: 1.4, type: "forehand_volley", impactX: 0.66, impactY: 0.4 }),
        shot({ id: "c", playerId: "o1", team: 2, tImpact: 2, type: "backhand", impactX: 0.3, impactY: 0.8 }),
        shot({ id: "d", playerId: "o2", team: 2, tImpact: 2.2, type: "forehand", impactX: 0.7, impactY: 0.78 }),
      ],
      "me",
      new Map([["me", "Io"], ["mate", "Teo"], ["o1", "Ana"], ["o2", "Leo"]]),
      2.2,
    );
    const self = frame.players.find((player) => player.role === "self");
    expect(self?.far).toBe(true);
    expect(frame.players.filter((player) => player.measured)).toHaveLength(4);
    expect(frame.netShare).not.toBeNull();
  });
});
