import { describe, expect, it } from "vitest";
import { keepExchange, segmentExchanges, segmentRallies } from "./rallies";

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
  });

  it("keeps a point when the tapped player never crosses and the net is vertical", () => {
    const tappedOnly = [
      { t: 1, energy: 0.8, playerY: 0.82, trackId: 1, side: 1 as const },
      { t: 2, energy: 0.7, playerY: 0.8, trackId: 1, side: 1 as const },
    ];
    expect(keepExchange(tappedOnly, false)).toBe(false);
    const bothSides = [
      ...tappedOnly,
      { t: 1.6, energy: 0.74, playerY: 0.8, trackId: 2, side: -1 as const },
    ];
    expect(keepExchange(bothSides, null)).toBe(true);
    expect(keepExchange(tappedOnly, true)).toBe(true);
    const sideView = segmentExchanges([
      { t: 1, energy: 0.9, playerY: 0.4, trackId: 1, side: 1 as const },
      { t: 2.1, energy: 0.7, playerY: 0.42, trackId: 3, side: -1 as const },
    ]);
    expect(sideView).toHaveLength(1);
    expect(keepExchange(sideView[0], null)).toBe(true);
  });
});