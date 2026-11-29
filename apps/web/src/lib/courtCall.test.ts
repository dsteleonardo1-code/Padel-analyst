import { describe, expect, it } from "vitest";
import { callFromPhone } from "./courtCall";
import { applyHomography, courtHomography, invertHomography, type Pt } from "./homography";

const phoneCorners: Pt[] = [
  { x: 0.08, y: 0.9 },
  { x: 0.92, y: 0.9 },
  { x: 0.64, y: 0.22 },
  { x: 0.36, y: 0.22 },
];

function toImage(court: Array<{ t: number; x: number; y: number }>) {
  const h = courtHomography(phoneCorners);
  const inverse = h ? invertHomography(h) : null;
  if (!h || !inverse) throw new Error("homography");
  return court.map((point) => {
    const image = applyHomography(inverse, point);
    if (!image) throw new Error("project");
    return { t: point.t, x: image.x, y: image.y };
  });
}

describe("phone court call", () => {
  it("round-trips a court point through the phone view", () => {
    const h = courtHomography(phoneCorners);
    const inverse = h ? invertHomography(h) : null;
    expect(inverse).toBeTruthy();
    const image = applyHomography(inverse!, { x: 5, y: 15 });
    const back = applyHomography(h!, image!);
    expect(back!.x).toBeCloseTo(5, 1);
    expect(back!.y).toBeCloseTo(15, 1);
  });

  it("calls a clear side exit after the bounce a winner, above 50%", () => {
    const ball = toImage([
      { t: 0, x: 5, y: 8 },
      { t: 0.12, x: 6.5, y: 12 },
      { t: 0.24, x: 8, y: 16 },
      { t: 0.36, x: 7.6, y: 14.2 },
      { t: 0.48, x: 9.2, y: 16.4 },
      { t: 0.6, x: 11.2, y: 17 },
    ]);
    const call = callFromPhone({ ball, corners: phoneCorners, opponentTouched: false, pressured: false });
    expect(call?.outcome).toBe("winner");
    expect(call?.reliable).toBe(true);
    expect(call!.confidence).toBeGreaterThan(0.5);
  });

  it("keeps a ball within 40 cm of the line under 50%", () => {
    const ball = toImage([
      { t: 0, x: 5, y: 8 },
      { t: 0.12, x: 6, y: 11 },
      { t: 0.24, x: 7, y: 14 },
      { t: 0.36, x: 8, y: 12.5 },
      { t: 0.48, x: 9.7, y: 13 },
      { t: 0.6, x: 10.15, y: 13.2 },
    ]);
    const call = callFromPhone({ ball, corners: phoneCorners, opponentTouched: false });
    expect(call).toBeTruthy();
    expect(call!.confidence).toBeLessThanOrEqual(0.46);
  });

  it("treats a player on the ball after the bounce as a touch, not a winner", () => {
    const ball = toImage([
      { t: 0, x: 5, y: 8 },
      { t: 0.12, x: 6, y: 12 },
      { t: 0.24, x: 7, y: 16 },
      { t: 0.36, x: 6.5, y: 14 },
      { t: 0.48, x: 8, y: 18 },
      { t: 0.6, x: 8.2, y: 21.2 },
    ]);
    const alone = callFromPhone({ ball, corners: phoneCorners, pressured: true, comfortable: false, players: [] });
    const touched = callFromPhone({
      ball,
      corners: phoneCorners,
      pressured: true,
      comfortable: false,
      players: [{ t: 0.5, x: 8, y: 18 }],
    });
    expect(alone?.outcome).toBe("winner");
    expect(touched?.outcome).toBe("forced_error");
  });
});
