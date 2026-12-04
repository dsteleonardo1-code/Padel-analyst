import { describe, expect, it } from "vitest";
import { effortSplit } from "./effort";

describe("effort across the match", () => {
  it("reports a drop when the last fifth is quieter", () => {
    const points = Array.from({ length: 20 }, (_, index) => ({ t: index * 10, e: index < 16 ? 0.8 : 0.3 }));
    const split = effortSplit(points, 190);
    expect(split.firstHalf).toBeGreaterThan(split.secondHalf ?? 1);
    expect(split.drop).not.toBeNull();
    expect(split.drop!).toBeLessThan(-0.15);
  });

  it("leaves the drop empty when the strip is too short", () => {
    expect(effortSplit([{ t: 1, e: 0.4 }, { t: 2, e: 0.5 }], 10).drop).toBeNull();
  });
});
