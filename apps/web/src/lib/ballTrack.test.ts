import { describe, expect, it } from "vitest";
import { ballSeenFraction, findYellowBlobs, trackBalls, type BallObs } from "./ballTrack";

function mulberry(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("ball track", () => {
  it("does not turn frame noise into a ball", () => {
    const random = mulberry(99);
    const frames: BallObs[][] = [];
    for (let index = 0; index < 200; index += 1) {
      const specks: BallObs[] = [];
      for (let n = 0; n < 4; n += 1) {
        specks.push({
          t: index * 0.1,
          x: random(),
          y: random(),
          area: 1 + Math.floor(random() * 4),
          roundness: random() * 0.4,
          yellow: random() * 0.25,
        });
      }
      frames.push(specks);
    }
    expect(ballSeenFraction(frames, 96)).toBeLessThan(0.02);
    expect(ballSeenFraction(frames, 640)).toBeLessThan(0.02);
  });

  it("ignores a yellow billboard that does not move", () => {
    const frames: BallObs[][] = [];
    for (let index = 0; index < 30; index += 1) {
      frames.push([{ t: index * 0.1, x: 0.12, y: 0.2, area: 80, roundness: 0.95, yellow: 0.98 }]);
    }
    expect(ballSeenFraction(frames, 640)).toBe(0);
  });

  it("follows a yellow ball that moves smoothly at 10 fps", () => {
    const frames: BallObs[][] = [];
    for (let index = 0; index < 20; index += 1) {
      frames.push([
        {
          t: index * 0.1,
          x: 0.2 + index * 0.015,
          y: 0.4 + Math.sin(index / 5) * 0.01,
          area: 36,
          roundness: 0.9,
          yellow: 0.92,
        },
      ]);
    }
    const tracked = trackBalls(frames, 640);
    const seen = tracked.filter((item) => item != null).length / frames.length;
    expect(seen).toBeGreaterThan(0.7);
  });

  it("finds one yellow blob on a 640-wide frame and ignores grey specks", () => {
    const width = 640;
    const height = 360;
    const frame = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i += 1) {
      frame[i * 4] = 40;
      frame[i * 4 + 1] = 90;
      frame[i * 4 + 2] = 160;
      frame[i * 4 + 3] = 255;
    }
    for (let y = 40; y < 48; y += 1) {
      for (let x = 80; x < 88; x += 1) {
        const index = (y * width + x) * 4;
        frame[index] = 230;
        frame[index + 1] = 210;
        frame[index + 2] = 40;
      }
    }
    for (let n = 0; n < 30; n += 1) {
      const x = 200 + n;
      const y = 100;
      const index = (y * width + x) * 4;
      frame[index] = 250;
      frame[index + 1] = 250;
      frame[index + 2] = 250;
    }
    const blobs = findYellowBlobs(frame, width, height, 0);
    expect(blobs).toHaveLength(1);
    expect(blobs[0].area).toBeGreaterThanOrEqual(6);
  });
});
