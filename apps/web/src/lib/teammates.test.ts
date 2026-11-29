import { describe, expect, it } from "vitest";
import { attributeHit, findTeammate } from "./teammates";

describe("teammates", () => {
  it("keeps the partner on the same end and gives the ball to the nearest", () => {
    const self = { x: 0.32, y: 0.78 };
    const mate = findTeammate(
      [self, { x: 0.68, y: 0.8 }, { x: 0.4, y: 0.22 }, { x: 0.7, y: 0.2 }],
      self,
    );
    expect(mate?.x).toBeCloseTo(0.68);
    expect(attributeHit({ x: 0.66, y: 0.79 }, self, mate, [{ x: 0.4, y: 0.22 }])).toBe("mate");
    expect(attributeHit({ x: 0.33, y: 0.77 }, self, mate, [])).toBe("self");
    expect(attributeHit({ x: 0.9, y: 0.1 }, self, mate, [])).toBe("unknown");
  });
});
