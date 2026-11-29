import { describe, expect, it } from "vitest";
import { framingFromFrame, framingNote } from "./framing";

function frame(width: number, height: number, paint: (x: number, y: number) => [number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = paint(x, y);
      const index = (y * width + x) * 4;
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      data[index + 3] = 255;
    }
  }
  return data;
}

describe("framing", () => {
  it("warns when the far court is out of frame", () => {
    const note = framingNote(0.01, 0.4, false);
    expect(note.ok).toBe(false);
    expect(note.message).toContain("fondo");
    const image = frame(20, 20, (_x, y) => (y > 12 ? [30, 140, 40] : [10, 10, 10]));
    expect(framingFromFrame(image, 20, 20).ok).toBe(false);
  });

  it("accepts a frame that includes the far baseline", () => {
    const image = frame(20, 20, () => [30, 140, 40]);
    const note = framingFromFrame(image, 20, 20);
    expect(note.ok).toBe(true);
    expect(note.message).toContain("Inquadratura ok");
  });
});
