import { describe, expect, it } from "vitest";
import { trainingProgress } from "./training";

describe("training progress", () => {
  it("compares the percentage in with the previous session", () => {
    const progress = trainingProgress([
      { id: "a", date: "2026-01-01", shots: 20, inPct: 0.5, streak: 3 },
      { id: "b", date: "2026-02-01", shots: 24, inPct: 0.62, streak: 5 },
    ]);
    expect(progress.previous?.id).toBe("a");
    expect(progress.latest?.id).toBe("b");
    expect(progress.inDelta).toBeCloseTo(0.12);
  });

  it("does not invent a delta from a single session", () => {
    expect(trainingProgress([{ id: "a", date: "2026-01-01", shots: 10, inPct: 0.4, streak: 2 }]).inDelta).toBeNull();
  });
});
