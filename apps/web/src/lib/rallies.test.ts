import { describe, expect, it } from "vitest";
import { exchangesAcrossNet, segmentRallies } from "./rallies";

describe("rally cuts", () => {
  it("drops the bounces before the serve and still splits on a pause", () => {
    const hits = [
      { t: 1, energy: 0.3, playerY: 0.8 },
      { t: 1.4, energy: 0.32, playerY: 0.8 },
      { t: 2.2, energy: 0.86, playerY: 0.82 },
      { t: 3.4, energy: 0.7, playerY: 0.7 },
      { t: 9.5, energy: 0.28, playerY: 0.8 },
      { t: 10.4, energy: 0.9, playerY: 0.84 },
      { t: 11.6, energy: 0.66, playerY: 0.6 },
    ];
    const groups = segmentRallies(hits);
    expect(groups).toHaveLength(2);
    expect(groups[0][0].t).toBe(2.2);
    expect(groups[1][0].t).toBe(10.4);
    expect(groups[0]).toHaveLength(2);
    const kept = exchangesAcrossNet([
      [{ t: 1, energy: 0.4, playerY: 0.8 }, { t: 1.4, energy: 0.42, playerY: 0.78 }],
      [{ t: 3, energy: 0.8, playerY: 0.82 }, { t: 4.2, energy: 0.7, playerY: 0.3 }],
    ]);
    expect(kept).toHaveLength(1);
    expect(kept[0][0].t).toBe(3);
  });
});