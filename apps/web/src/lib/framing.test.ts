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
  it("names the far baseline only when the top of the frame loses the court", () => {
    const note = framingNote(0.01, 0.4);
    expect(note.ok).toBe(false);
    expect(note.message).toContain("fondo");
    const image = frame(20, 20, (_x, y) => (y > 12 ? [30, 140, 40] : [10, 10, 10]));
    const seen = framingFromFrame(image, 20, 20);
    expect(seen.ok).toBe(false);
    expect(seen.message).toContain("fondo");
  });

  it("does not call a cut near side the far baseline", () => {
    const note = framingNote(0.4, 0.01);
    expect(note.message).toContain("vicino");
    expect(note.message).not.toContain("fondo");
    const image = frame(20, 20, (_x, y) => (y < 8 ? [30, 140, 40] : [10, 10, 10]));
    const seen = framingFromFrame(image, 20, 20);
    expect(seen.ok).toBe(false);
    expect(seen.message).toContain("vicino");
    expect(seen.message).not.toContain("fondo");
  });

  it("accepts a frame that includes both ends", () => {
    const image = frame(20, 20, () => [30, 140, 40]);
    const note = framingFromFrame(image, 20, 20);
    expect(note.ok).toBe(true);
    expect(note.message).toContain("Inquadratura ok");
  });
});