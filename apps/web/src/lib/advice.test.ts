import { describe, expect, it } from "vitest";
import { pressureAdvice } from "./advice";
import { topPriorities } from "./analyst";
import type { Shot } from "./types";

function shot(partial: Partial<Shot> & Pick<Shot, "id" | "type" | "outcome">): Shot {
  return {
    rallyId: "r",
    matchId: "m",
    playerId: "me",
    team: 1,
    tImpact: 1,
    bodySide: "backhand",
    impactX: 0.4,
    impactY: 0.2,
    landX: 0.5,
    landY: 0.6,
    impactHeight: 1,
    errorReason: partial.outcome === "unforced_error" ? "net" : null,
    errorCause: null,
    situation: "baseline",
    confidence: 0.8,
    manuallyCorrected: false,
    serveNumber: null,
    example: false,
    note: "",
    pressured: false,
    ...partial,
  };
}

describe("pressure advice", () => {
  it("names the share of pressured backhands that miss and links a clip", () => {
    const shots = [
      shot({ id: "a", type: "backhand", outcome: "unforced_error", pressured: true, tImpact: 4 }),
      shot({ id: "b", type: "backhand", outcome: "unforced_error", pressured: true, tImpact: 8 }),
      shot({ id: "c", type: "backhand", outcome: "winner", pressured: false, tImpact: 12 }),
      shot({ id: "d", type: "backhand_volley", outcome: "neutral", pressured: false, tImpact: 16 }),
    ];
    const line = pressureAdvice(shots);
    expect(line?.title).toBe("50% rovesci sbagliati sotto pressione");
    expect(line?.t).toBe(4);
    expect(line?.shotId).toBe("a");
    expect(topPriorities(shots, "me")[0]?.key).toBe("pressure-backhand");
  });

  it("stays quiet when pressure was not marked", () => {
    const shots = [1, 2, 3, 4].map((n) => shot({ id: String(n), type: "backhand", outcome: "unforced_error", pressured: false }));
    expect(pressureAdvice(shots)).toBeNull();
  });
});
