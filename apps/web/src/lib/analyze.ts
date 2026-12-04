import { recognizeShot } from "./shotKind";
import type { BodySide, Hand, ShotOutcome, ShotType, Sport } from "./types";

export interface MotionBlob {
  x: number;
  y: number;
  w: number;
  h: number;
  area: number;
}

export interface EnergySample {
  t: number;
  playerEnergy: number;
  ballSeen: boolean;
  playerX: number | null;
  playerY: number | null;
  ballX: number | null;
  ballY: number | null;
}

export interface ImpactCandidate {
  t: number;
  energy: number;
  playerX: number | null;
  playerY: number | null;
  ballX: number | null;
  ballY: number | null;
}

export function motionMask(prev: Uint8ClampedArray, curr: Uint8ClampedArray, threshold = 36): Uint8Array {
  const pixels = curr.length / 4;
  const mask = new Uint8Array(pixels);
  for (let i = 0; i < pixels; i++) {
    const delta =
      Math.abs(curr[i * 4] - prev[i * 4]) +
      Math.abs(curr[i * 4 + 1] - prev[i * 4 + 1]) +
      Math.abs(curr[i * 4 + 2] - prev[i * 4 + 2]);
    mask[i] = delta > threshold ? 1 : 0;
  }
  return mask;
}

/** Player blobs were tuned at 96×54. Scale the minimum area with the frame. */
export function playerMinArea(width: number, height: number): number {
  return Math.max(24, Math.round((24 * width * height) / (96 * 54)));
}

export function isCourtColor(r: number, g: number, b: number): boolean {
  const green = g > 60 && g > r * 1.12 && g > b * 1.02;
  const blue = b > 75 && b > r * 1.25 && b >= g * 0.9 && r < 120 && g > 30;
  return green || blue;
}

export function greenRatio(frame: Uint8ClampedArray): number {
  const pixels = frame.length / 4;
  if (!pixels) return 0;
  let green = 0;
  for (let i = 0; i < pixels; i++) {
    const r = frame[i * 4];
    const g = frame[i * 4 + 1];
    const b = frame[i * 4 + 2];
    if (g > 70 && g > r * 1.15 && g > b * 1.05) green += 1;
  }
  return green / pixels;
}

/** Green or blue padel carpet. A blue court is still a court. */
export function courtRatio(frame: Uint8ClampedArray): number {
  const pixels = frame.length / 4;
  if (!pixels) return 0;
  let court = 0;
  for (let i = 0; i < pixels; i++) {
    if (isCourtColor(frame[i * 4], frame[i * 4 + 1], frame[i * 4 + 2])) court += 1;
  }
  return court / pixels;
}

export function extractBlobs(mask: Uint8Array, width: number, height: number): { players: MotionBlob[]; balls: MotionBlob[] } {
  const seen = new Uint8Array(mask.length);
  const players: MotionBlob[] = [];
  const balls: MotionBlob[] = [];
  const stack: number[] = [];

  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    stack.push(start);
    seen[start] = 1;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let area = 0;
    let sumX = 0;
    let sumY = 0;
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
      const neighbors = [index - 1, index + 1, index - width, index + width];
      for (const next of neighbors) {
        if (next < 0 || next >= mask.length || seen[next] || !mask[next]) continue;
        if (next === index - 1 && x === 0) continue;
        if (next === index + 1 && x === width - 1) continue;
        seen[next] = 1;
        stack.push(next);
      }
    }
    if (area < 3) continue;
    const blob: MotionBlob = {
      x: (sumX / area + 0.5) / width,
      y: (sumY / area + 0.5) / height,
      w: (maxX - minX + 1) / width,
      h: (maxY - minY + 1) / height,
      area,
    };
    if (area >= 24) players.push(blob);
    else balls.push(blob);
  }

  players.sort((a, b) => b.area - a.area);
  balls.sort((a, b) => a.area - b.area);
  return { players, balls };
}

export function nearestBlob(
  blobs: MotionBlob[],
  previous: { x: number; y: number } | null,
  hint: { x: number; y: number } | null,
): MotionBlob | null {
  if (!blobs.length) return null;
  const anchor = previous ?? hint;
  if (!anchor) return blobs[0];
  return [...blobs].sort((a, b) => {
    const da = (a.x - anchor.x) ** 2 + (a.y - anchor.y) ** 2;
    const db = (b.x - anchor.x) ** 2 + (b.y - anchor.y) ** 2;
    return da - db;
  })[0];
}

export function detectImpacts(samples: EnergySample[], options?: { minGap?: number; minEnergy?: number }): ImpactCandidate[] {
  const minGap = options?.minGap ?? 0.8;
  const minEnergy = options?.minEnergy ?? 0.45;
  const peaks: ImpactCandidate[] = [];
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    if (sample.playerEnergy < minEnergy) continue;
    const before = i > 0 ? samples[i - 1].playerEnergy : -1;
    const after = i < samples.length - 1 ? samples[i + 1].playerEnergy : -1;
    const above = sample.playerEnergy >= before && sample.playerEnergy >= after && sample.playerEnergy > Math.min(before, after);
    if (!above) continue;
    // A flat top counts once, on its first sample.
    if (i > 0 && sample.playerEnergy === before && before >= minEnergy) continue;
    const candidate: ImpactCandidate = {
      t: sample.t,
      energy: sample.playerEnergy,
      playerX: sample.playerX,
      playerY: sample.playerY,
      ballX: sample.ballX,
      ballY: sample.ballY,
    };
    const prev = peaks[peaks.length - 1];
    if (!prev || sample.t - prev.t >= minGap) peaks.push(candidate);
    else if (candidate.energy > prev.energy) peaks[peaks.length - 1] = candidate;
  }
  return peaks;
}

export function groupByGap<T extends { t: number }>(items: T[], gap = 4.5): T[][] {
  const groups: T[][] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (!last || item.t - last[last.length - 1].t > gap) groups.push([item]);
    else last.push(item);
  }
  return groups;
}

export interface ClassifyInput {
  sport: Sport;
  hand: Hand;
  indexInRally: number;
  imageX: number;
  imageY: number;
  ballX: number | null;
  ballY: number | null;
  heightProxy: number;
  courtVisible: boolean;
  /** Set only when a wrist is above the torso. */
  overhead?: boolean;
  atGlass?: boolean;
}

export interface ClassifiedGuess {
  type: ShotType;
  bodySide: BodySide;
  outcome: ShotOutcome;
  confidence: number;
  note: string;
}

/** Names the shot. The outcome stays unclassified until the court lines are known. */
export function classifyHeuristic(input: ClassifyInput): ClassifiedGuess {
  const cap = input.courtVisible ? 0.56 : 0.32;
  const read = recognizeShot({
    sport: input.sport,
    hand: input.hand,
    depth: Number.isFinite(input.imageY) ? 1 - input.imageY : null,
    playerX: input.imageX,
    ballX: input.ballX,
    overhead: input.overhead === true,
    atGlass: input.atGlass === true,
    indexInRally: input.indexInRally,
  });
  const confidence = input.courtVisible ? read.confidence : Math.min(0.32, Math.round(read.confidence * 0.6 * 100) / 100);
  return {
    type: read.type,
    bodySide: read.bodySide,
    outcome: "unclassified",
    confidence: Math.min(cap, confidence),
    note: input.courtVisible ? read.note : "Campo poco visibile. Il nome del colpo è una stima debole.",
  };
}

export function shirtColorName(rgb: [number, number, number] | null): string {
  if (!rgb) return "non indicata";
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 28) return max > 170 ? "chiara" : "scura";
  if (r >= g && r >= b) return "rossa o arancione";
  if (b >= r && b >= g) return "blu";
  if (g >= r && g >= b) return "verde";
  return "mista";
}
