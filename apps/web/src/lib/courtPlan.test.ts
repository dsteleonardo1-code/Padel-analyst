import { describe, expect, it } from "vitest";
import { PADEL_SIZE, TENNIS_SIZE, courtSegments } from "./courtPlan";

describe("regulation court", () => {
  it("places the padel service lines 6.95 m from the net and the centre line between them", () => {
    expect(PADEL_SIZE.serviceFromBaselineM).toBeCloseTo(3.05, 2);
    const { lines } = courtSegments("padel");
    const service = lines.filter((line) => line.kind === "line" && line.y1 === line.y2 && Math.abs(line.y1 - 3.05) < 0.02);
    expect(service).toHaveLength(1);
    expect(service[0].x1).toBe(0);
    expect(service[0].x2).toBe(10);
    const centre = lines.find((line) => line.x1 === 5 && line.y1 < 4 && line.y2 === 10);
    expect(centre?.y1).toBeCloseTo(3.05 - 0.2, 2);
    const glass = lines.filter((line) => line.kind === "glass" && line.x1 < 0);
    expect(glass.some((line) => line.y2 - line.y1 === 4)).toBe(true);
    expect(lines.some((line) => line.kind === "mesh")).toBe(true);
    expect(lines.some((line) => line.kind === "door")).toBe(true);
    expect(lines.some((line) => line.kind === "net" && line.y1 === 10)).toBe(true);
  });

  it("draws a doubles tennis court with alleys, service boxes and the centre mark", () => {
    expect(TENNIS_SIZE.widthM).toBeCloseTo(10.97, 2);
    expect(TENNIS_SIZE.lengthM).toBeCloseTo(23.77, 2);
    expect((TENNIS_SIZE.widthM - 8.23) / 2).toBeCloseTo(1.37, 2);
    const { lines, posts } = courtSegments("tennis");
    const net = TENNIS_SIZE.lengthM / 2;
    expect(lines.some((line) => line.kind === "net" && line.y1 === net)).toBe(true);
    const alley = (10.97 - 8.23) / 2;
    expect(lines.some((line) => line.x1 === alley && line.y1 === 0 && line.y2 === TENNIS_SIZE.lengthM)).toBe(true);
    const serviceY = net - 6.4;
    expect(lines.some((line) => line.y1 === serviceY && line.x1 === alley)).toBe(true);
    const mark = lines.find((line) => line.x1 === TENNIS_SIZE.widthM / 2 && line.y1 === 0 && line.kind === "line");
    expect(mark?.y2).toBeCloseTo(0.1, 2);
    expect(posts).toHaveLength(2);
  });
});
