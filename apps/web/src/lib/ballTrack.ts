/** A small moving mark that might be the ball. Coordinates are 0–1. */
export interface BallObs {
  t: number;
  x: number;
  y: number;
  /** Pixels in the blob. */
  area: number;
  /** 1 is a circle. */
  roundness: number;
  /** Share of pixels that look optic yellow. */
  yellow: number;
}

export interface BallFix {
  t: number;
  x: number;
  y: number;
}

const MIN_AREA = 6;
const MAX_AREA_AT_640 = 220;

export function yellowPixel(r: number, g: number, b: number): boolean {
  return r > 170 && g > 150 && b < 120 && r + g > b * 3;
}

/** Size, roundness and colour. A one-pixel speck is not a ball. */
export function acceptBallObs(obs: BallObs, frameWidth = 640): boolean {
  const maxArea = Math.max(MAX_AREA_AT_640, (frameWidth / 640) * (frameWidth / 640) * MAX_AREA_AT_640);
  if (obs.area < MIN_AREA || obs.area > maxArea) return false;
  if (obs.roundness < 0.45) return false;
  if (obs.yellow < 0.45) return false;
  return true;
}

/**
 * Constant-velocity gate. A detection counts only after three consistent hits.
 * Isolated noise never becomes a ball.
 */
export function trackBalls(frames: BallObs[][], frameWidth = 640): Array<BallFix | null> {
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  let hits = 0;
  const out: Array<BallFix | null> = [];
  for (const cands of frames) {
    const gated = cands.filter((item) => acceptBallObs(item, frameWidth));
    if (hits === 0) {
      const seed = [...gated].sort((a, b) => b.yellow - a.yellow)[0];
      if (seed) {
        x = seed.x;
        y = seed.y;
        vx = 0;
        vy = 0;
        hits = 1;
      }
      out.push(null);
      continue;
    }
    const predX = x + vx;
    const predY = y + vy;
    let best: BallObs | null = null;
    let bestD = 0.06;
    for (const cand of gated) {
      const distance = Math.hypot(cand.x - predX, cand.y - predY);
      if (distance < bestD) {
        best = cand;
        bestD = distance;
      }
    }
    if (!best) {
      hits = 0;
      out.push(null);
      continue;
    }
    vx = best.x - x;
    vy = best.y - y;
    x = best.x;
    y = best.y;
    hits += 1;
    out.push(hits >= 3 ? { t: best.t, x: best.x, y: best.y } : null);
  }
  return dropStatic(out);
}

/** A yellow sign that never moves is not the ball. */
function dropStatic(fixes: Array<BallFix | null>, minTravel = 0.03): Array<BallFix | null> {
  const seen = fixes.filter((item): item is BallFix => item != null);
  if (seen.length < 2) return fixes;
  const origin = seen[0];
  let travel = 0;
  for (const point of seen) travel = Math.max(travel, Math.hypot(point.x - origin.x, point.y - origin.y));
  if (travel >= minTravel) return fixes;
  return fixes.map(() => null);
}

export function ballSeenFraction(frames: BallObs[][], frameWidth = 640): number {
  if (!frames.length) return 0;
  const tracked = trackBalls(frames, frameWidth);
  return tracked.filter((item) => item != null).length / frames.length;
}

/** Yellow blobs on a full frame. Used at 640 px, not at 96×54. */
export function findYellowBlobs(frame: Uint8ClampedArray, width: number, height: number, t = 0): BallObs[] {
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    if (yellowPixel(frame[i * 4], frame[i * 4 + 1], frame[i * 4 + 2])) mask[i] = 1;
  }
  const seen = new Uint8Array(mask.length);
  const blobs: BallObs[] = [];
  const stack: number[] = [];
  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || seen[start]) continue;
    stack.push(start);
    seen[start] = 1;
    let area = 0;
    let sumX = 0;
    let sumY = 0;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let yellow = 0;
    while (stack.length) {
      const index = stack.pop() as number;
      const x = index % width;
      const y = (index - x) / width;
      area += 1;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (yellowPixel(frame[index * 4], frame[index * 4 + 1], frame[index * 4 + 2])) yellow += 1;
      const neighbors = [index - 1, index + 1, index - width, index + width];
      for (const next of neighbors) {
        if (next < 0 || next >= mask.length || seen[next] || !mask[next]) continue;
        if (next === index - 1 && x === 0) continue;
        if (next === index + 1 && x === width - 1) continue;
        seen[next] = 1;
        stack.push(next);
      }
    }
    if (area < MIN_AREA) continue;
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    const roundness = Math.min(w, h) / Math.max(w, h);
    blobs.push({
      t,
      x: (sumX / area + 0.5) / width,
      y: (sumY / area + 0.5) / height,
      area,
      roundness,
      yellow: yellow / area,
    });
  }
  return blobs.filter((blob) => acceptBallObs(blob, width));
}
