import { describe, expect, it } from "vitest";
import { CURVE_BASE, intensityCurve, waveformBars } from "./intensity";

describe("intensity waveform", () => {
  it("keeps every bar unknown when nothing was measured or tagged", () => {
    const bars = waveformBars([], [], 100, 20);
    expect(bars.every((bar) => !bar.known && bar.e === 0)).toBe(true);
  });

  it("raises only the bucket that contains a real sample or a tagged shot", () => {
    const bars = waveformBars(
      [{ t: 10, e: 0.4 }],
      [{ tImpact: 80, type: "forehand", outcome: "forced_error" }],
      100,
      10,
    );
    expect(bars[1].known).toBe(true);
    expect(bars[1].e).toBeCloseTo(0.4);
    expect(bars[8].known).toBe(true);
    expect(bars.filter((bar) => bar.known)).toHaveLength(2);
  });

  it("stays a flat line without data and marks only real peaks", () => {
    const empty = intensityCurve([], [], 120, 40);
    expect(empty.samples.every((sample) => sample.y === CURVE_BASE)).toBe(true);
    expect(empty.peaks).toHaveLength(0);
    const curve = intensityCurve([], [{ tImpact: 40, type: "forehand", outcome: "forced_error" }], 120, 40);
    expect(curve.peaks.length).toBeGreaterThanOrEqual(1);
    expect(curve.peaks[0].t).toBeGreaterThan(30);
    expect(curve.peaks[0].t).toBeLessThan(50);
    const far = curve.samples.find((sample) => sample.t < 10);
    expect(far?.y).toBe(CURVE_BASE);
  });
});
