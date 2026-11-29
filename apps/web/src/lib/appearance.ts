/** 4×4×4 RGB histogram of a torso, not one shirt pixel. */
export const HIST_BINS = 64;

export function colorHistogram(pixels: Array<[number, number, number]>): number[] {
  const bins = new Array<number>(HIST_BINS).fill(0);
  if (!pixels.length) return bins;
  for (const [r, g, b] of pixels) {
    const index = ((r >> 6) << 4) + ((g >> 6) << 2) + (b >> 6);
    bins[index] += 1;
  }
  const scale = 1 / pixels.length;
  for (let i = 0; i < bins.length; i += 1) bins[i] *= scale;
  return bins;
}

/** 1 when the distributions match. A shared mean colour can still score low. */
export function histogramIntersection(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = 0;
  for (let i = 0; i < n; i += 1) sum += Math.min(a[i], b[i]);
  return sum;
}

export function mixHistogram(previous: number[], next: number[], keep = 0.8): number[] {
  return previous.map((value, index) => value * keep + (next[index] ?? 0) * (1 - keep));
}

/** Torso box in normalized coordinates: x,y center, w,h size. */
export function torsoHistogram(
  frame: Uint8ClampedArray,
  width: number,
  height: number,
  box: { x: number; y: number; w: number; h: number },
): number[] {
  const x0 = Math.max(0, Math.floor((box.x - box.w / 2) * width));
  const x1 = Math.min(width - 1, Math.ceil((box.x + box.w / 2) * width));
  const y0 = Math.max(0, Math.floor((box.y - box.h / 2) * height));
  const y1 = Math.min(height - 1, Math.ceil((box.y + box.h / 2) * height));
  const pixels: Array<[number, number, number]> = [];
  for (let y = y0; y <= y1; y += 2) {
    for (let x = x0; x <= x1; x += 2) {
      const index = (y * width + x) * 4;
      pixels.push([frame[index], frame[index + 1], frame[index + 2]]);
    }
  }
  return colorHistogram(pixels);
}
