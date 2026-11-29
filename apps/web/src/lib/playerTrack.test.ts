import { describe, expect, it } from "vitest";
import { colorHistogram, histogramIntersection, torsoHistogram } from "./appearance";
import { ballCrossedNet, netLineFromCorners, netSide } from "./netLine";
import { nearestWrist } from "./poseGeom";
import { PlayerTracker, roleOf, shotsFromWrists, trackAtPoint, type PersonDet } from "./playerTrack";

function hist(index: number, extra = 0): number[] {
  const bins = new Array<number>(64).fill(0);
  bins[index] = 1 - extra;
  if (extra) bins[(index + 3) % 64] = extra;
  return bins;
}

function person(x: number, y: number, bins: number[], side: -1 | 0 | 1 = 0, wristX = x): PersonDet {
  return {
    score: 0.9,
    box: { x, y, w: 0.08, h: 0.2 },
    hist: bins,
    shape: [1, 0.8, 1.1, 1.1],
    wrists: [{ x: wristX, y: y - 0.05 }],
    side,
  };
}

describe("four players stay themselves", () => {
  it("follows the tapped shirt, not the player who moves more", () => {
    const tracker = new PlayerTracker();
    let seen = tracker.step([person(0.32, 0.78, hist(20, 0.2)), person(0.48, 0.76, hist(20, 0.05))]);
    const tap = trackAtPoint(seen, { x: 0.32, y: 0.78 });
    for (let step = 1; step <= 8; step += 1) {
      seen = tracker.step([
        person(0.32 + step * 0.004, 0.78, hist(20, 0.2)),
        person(0.48 + step * 0.04, 0.76, hist(20, 0.05)),
      ]);
    }
    const still = seen.find((player) => Math.abs(player.box.x - 0.35) < 0.04);
    const mover = seen.find((player) => player.box.x > 0.7);
    expect(still?.id).toBe(tap);
    expect(mover?.id).not.toBe(tap);
  });

  it("gives a different track when the tap is on the partner", () => {
    const tracker = new PlayerTracker();
    const seen = tracker.step([person(0.3, 0.78, hist(18)), person(0.55, 0.78, hist(18, 0.08))]);
    const a = trackAtPoint(seen, { x: 0.3, y: 0.78 });
    const b = trackAtPoint(seen, { x: 0.55, y: 0.78 });
    expect(a).not.toBe(b);
    expect(roleOf(b!, a, 1, 1)).toBe("mate");
    expect(roleOf(b!, a, -1, 1)).toBe("opponent");
  });

  it("keeps each id when the two players cross", () => {
    const tracker = new PlayerTracker();
    const path = [
      [0.22, 0.62],
      [0.3, 0.54],
      [0.38, 0.46],
      [0.46, 0.38],
      [0.54, 0.3],
    ];
    let seen = tracker.step([person(path[0][0], 0.75, hist(12)), person(path[0][1], 0.75, hist(48))]);
    const leftId = trackAtPoint(seen, { x: 0.22, y: 0.75 });
    for (let step = 1; step < path.length; step += 1) {
      seen = tracker.step([person(path[step][0], 0.75, hist(12)), person(path[step][1], 0.75, hist(48))]);
    }
    const endedLeft = seen.find((player) => player.box.x < 0.4);
    expect(endedLeft?.id).not.toBe(leftId);
    expect(seen.find((player) => player.box.x > 0.5)?.id).toBe(leftId);
  });

  it("keeps four ids and ignores a fifth body on court", () => {
    const tracker = new PlayerTracker();
    const four = [0.2, 0.4, 0.6, 0.8].map((x, index) => person(x, index < 2 ? 0.75 : 0.25, hist(10 + index), index < 2 ? 1 : -1));
    let seen = tracker.step(four);
    seen = tracker.step(four);
    seen = tracker.step(four);
    const ids = seen.map((player) => player.id).sort();
    seen = tracker.step([...four, person(0.5, 0.5, hist(3), 1)]);
    expect(seen.map((player) => player.id).sort()).toEqual(ids);
    expect(seen).toHaveLength(4);
  });

  it("counts one swing per player and attributes the ball to the near wrist", () => {
    const frames = [0, 0.25, 0.5, 0.75, 1].map((t, index) => ({
      t,
      people: [
        { id: 1, side: 1 as const, x: 0.3, y: 0.8, wrists: [{ x: 0.3 + index * 0.03, y: 0.7 }] },
        { id: 2, side: 1 as const, x: 0.6, y: 0.8, wrists: [{ x: 0.6, y: 0.72 }] },
      ],
    }));
    const shots = shotsFromWrists(frames, 0.02, 0.3);
    expect(shots.every((shot) => shot.trackId === 1)).toBe(true);
    expect(nearestWrist({ x: 0.61, y: 0.72 }, [
      { id: 1, wrists: [{ x: 0.3, y: 0.7 }] },
      { id: 2, wrists: [{ x: 0.6, y: 0.72 }] },
    ])).toBe(2);
  });
});

describe("net line", () => {
  it("is horizontal from behind the court and vertical from the side", () => {
    const behind = netLineFromCorners([
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 0 },
      { x: 0, y: 0 },
    ]);
    expect(behind).not.toBeNull();
    expect(Math.abs(behind!.a.y - behind!.b.y)).toBeLessThan(0.05);
    expect(netSide(behind!, { x: 0.5, y: 0.2 })).not.toBe(netSide(behind!, { x: 0.5, y: 0.8 }));
    const side = netLineFromCorners([
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 0 },
    ]);
    expect(side).not.toBeNull();
    expect(Math.abs(side!.a.x - side!.b.x)).toBeLessThan(0.05);
    expect(ballCrossedNet([{ x: 0.2, y: 0.5 }, { x: 0.8, y: 0.5 }], side!)).toBe(true);
    expect(ballCrossedNet([{ x: 0.2, y: 0.4 }, { x: 0.25, y: 0.6 }], side!)).toBe(false);
  });
});

describe("torso colour", () => {
  it("separates two green shirts that share one pixel", () => {
    const width = 20;
    const height = 10;
    const frame = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4;
        const left = x < 10;
        frame[index] = 24;
        frame[index + 1] = left ? 70 : 190;
        frame[index + 2] = 30;
      }
    }
    const a = torsoHistogram(frame, width, height, { x: 0.25, y: 0.5, w: 0.4, h: 0.8 });
    const b = torsoHistogram(frame, width, height, { x: 0.75, y: 0.5, w: 0.4, h: 0.8 });
    expect(histogramIntersection(a, b)).toBeLessThan(0.2);
    const sameGreen = colorHistogram([[24, 160, 40]]);
    expect(histogramIntersection(sameGreen, colorHistogram([[24, 160, 40]]))).toBe(1);
  });
});
