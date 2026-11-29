import type { EnergySample, ImpactCandidate, MotionBlob } from "./analyze";

/** Frozen copy of detectImpacts before the plateau fix. Do not "improve" this file. */
export function detectImpactsBaseline(samples: EnergySample[], options?: { minGap?: number; minEnergy?: number }): ImpactCandidate[] {
  const minGap = options?.minGap ?? 0.8;
  const minEnergy = options?.minEnergy ?? 0.45;
  const peaks: ImpactCandidate[] = [];
  for (let i = 1; i < samples.length - 1; i++) {
    const sample = samples[i];
    if (sample.playerEnergy < minEnergy) continue;
    if (sample.playerEnergy < samples[i - 1].playerEnergy || sample.playerEnergy <= samples[i + 1].playerEnergy) continue;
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

/** Old in/out: a band around mid-court was called out, as if it were the net. */
export function bounceCallBaseline(landX: number, landY: number): "in" | "out" {
  if (!Number.isFinite(landX) || !Number.isFinite(landY)) return "out";
  if (landX < 0 || landX > 1 || landY < 0 || landY > 1) return "out";
  if (landY >= 0.47 && landY <= 0.53) return "out";
  return "in";
}

export function bboxCenter(mask: Uint8Array, width: number, height: number): { x: number; y: number } | null {
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let area = 0;
  for (let index = 0; index < mask.length; index += 1) {
    if (!mask[index]) continue;
    const x = index % width;
    const y = (index - x) / width;
    area += 1;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  if (area < 3) return null;
  return { x: (minX + maxX) / 2 / width, y: (minY + maxY) / 2 / height };
}

export function largestBlob(blobs: MotionBlob[]): MotionBlob | null {
  if (!blobs.length) return null;
  return [...blobs].sort((a, b) => b.area - a.area)[0];
}

/** Outcome rule before the Premier Padel touch test. Out or net is an error; a bounce inside is a winner. */
export function legacyRallyOutcome(flight: Array<{ x: number; y: number }>, pressured: boolean): "winner" | "unforced_error" | "forced_error" | "unclassified" {
  for (let index = 1; index < flight.length; index += 1) {
    const point = flight[index];
    if (Math.abs(point.y - 0.5) <= 0.015) {
      const later = flight.slice(index);
      if (!later.some((sample) => Math.abs(sample.y - 0.5) > 0.08)) return pressured ? "forced_error" : "unforced_error";
    }
    if (point.x < -0.01 || point.x > 1.01 || point.y < -0.01 || point.y > 1.01) return pressured ? "forced_error" : "unforced_error";
  }
  for (let index = 1; index < flight.length - 1; index += 1) {
    const before = flight[index].y - flight[index - 1].y;
    const after = flight[index + 1].y - flight[index].y;
    const inside = flight[index].x >= 0 && flight[index].x <= 1 && flight[index].y >= 0 && flight[index].y <= 1;
    if (before * after < 0 && inside) return "winner";
  }
  return "unclassified";
}
