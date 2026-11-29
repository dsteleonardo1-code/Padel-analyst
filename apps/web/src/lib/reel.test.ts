import { describe, expect, it } from "vitest";
import { highlightWindow, reelCaption, windowBars } from "./reel";

describe("reel", () => {
  it("keeps the Fondocampo mark on the free tier and the name on premium", () => {
    expect(reelCaption("free", "Pary")).toEqual({ watermark: "Fondocampo", name: null });
    expect(reelCaption("premium", "Pary")).toEqual({ watermark: null, name: "Pary" });
  });

  it("picks the stretch where the rallies are intense", () => {
    const points = [
      { t: 2, e: 0 },
      { t: 30, e: 0.1 },
      { t: 48, e: 0.95 },
      { t: 50, e: 0.9 },
      { t: 70, e: 0 },
    ];
    const window = highlightWindow(points, 90, 12);
    expect(window.end - window.start).toBeCloseTo(12, 1);
    expect(window.start).toBeLessThan(50);
    expect(window.end).toBeGreaterThan(48);
    const bars = windowBars(points, window.start, window.end);
    expect(bars.some((bar) => bar.e > 0.5)).toBe(true);
    expect(bars.filter((bar) => bar.t < 0.2).every((bar) => bar.e < 0.5)).toBe(true);
  });

  it("uses the whole clip when it is shorter than the reel", () => {
    expect(highlightWindow([], 3, 12)).toEqual({ start: 0, end: 3 });
  });
});
