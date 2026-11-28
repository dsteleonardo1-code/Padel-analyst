export const CURVE_BASE = 0.1;

export interface CurvePoint {
  t: number;
  /** 0–1. Sits on CURVE_BASE where nothing was measured. */
  y: number;
  known: boolean;
}

export interface SalientPeak {
  t: number;
  y: number;
}

/** Smooth hills only where a sample or a tagged shot exists. Everywhere else the line stays flat. */
export function intensityCurve(
  points: Array<{ t: number; e: number }>,
  shots: Array<{ tImpact: number; type: string; outcome: string }>,
  duration: number,
  count = 96,
): { samples: CurvePoint[]; peaks: SalientPeak[] } {
  const bars = waveformBars(points, shots, duration, count);
  const span = Number.isFinite(duration) && duration > 0.4 ? duration : 1;
  const y = bars.map(() => CURVE_BASE);
  const radius = 4;
  for (let index = 0; index < bars.length; index += 1) {
    if (!bars[index].known) continue;
    const peak = CURVE_BASE + Math.min(1, bars[index].e) * (1 - CURVE_BASE);
    for (let offset = -radius; offset <= radius; offset += 1) {
      const slot = index + offset;
      if (slot < 0 || slot >= bars.length) continue;
      const weight = 0.5 * (1 + Math.cos((Math.PI * offset) / radius));
      y[slot] = Math.max(y[slot], CURVE_BASE + (peak - CURVE_BASE) * weight);
    }
  }
  const samples = bars.map((bar, index) => ({ t: bar.t, y: y[index], known: bars[index].known }));
  return { samples, peaks: salientPeaks(samples, span) };
}

export function salientPeaks(samples: CurvePoint[], span: number): SalientPeak[] {
  const found: SalientPeak[] = [];
  for (let index = 0; index < samples.length; index += 1) {
    const sample = samples[index];
    if (!sample.known || sample.y < CURVE_BASE + 0.2) continue;
    const left = index === 0 ? -1 : samples[index - 1].y;
    const right = index === samples.length - 1 ? -1 : samples[index + 1].y;
    if (sample.y < left || sample.y < right) continue;
    found.push({ t: sample.t, y: sample.y });
  }
  found.sort((a, b) => b.y - a.y);
  const picked: SalientPeak[] = [];
  const gap = Math.max(span * 0.05, 0.4);
  for (const peak of found) {
    if (picked.some((item) => Math.abs(item.t - peak.t) < gap)) continue;
    picked.push(peak);
    if (picked.length === 5) break;
  }
  return picked.sort((a, b) => a.t - b.t);
}

/** Filled area in a 0–1000 by 0–100 box. Y grows upward. */
export function areaPath(samples: CurvePoint[], span: number): string {
  if (!samples.length) return "";
  const length = span > 0.4 ? span : 1;
  const xOf = (time: number) => (time / length) * 1000;
  const yOf = (value: number) => 100 - value * 100;
  let path = `M 0 100 L 0 ${yOf(samples[0].y).toFixed(2)}`;
  for (const sample of samples) path += ` L ${xOf(sample.t).toFixed(2)} ${yOf(sample.y).toFixed(2)}`;
  path += ` L 1000 ${yOf(samples[samples.length - 1].y).toFixed(2)} L 1000 100 Z`;
  return path;
}

export interface WaveBar {
  t: number;
  /** 0–1. Zero when the bucket has no measurement and no tagged shot. */
  e: number;
  known: boolean;
}

/** Buckets the match into bars. Untagged, unmeasured time stays unknown. */
export function waveformBars(
  points: Array<{ t: number; e: number }>,
  shots: Array<{ tImpact: number; type: string; outcome: string }>,
  duration: number,
  count: number,
): WaveBar[] {
  const bars = Math.max(8, count);
  const span = Number.isFinite(duration) && duration > 0.4 ? duration : 1;
  const row: WaveBar[] = Array.from({ length: bars }, (_, index) => ({
    t: ((index + 0.5) / bars) * span,
    e: 0,
    known: false,
  }));
  const slot = (time: number) => Math.min(bars - 1, Math.max(0, Math.floor((time / span) * bars)));
  for (const point of points) {
    if (!Number.isFinite(point.t) || point.t < 0 || point.t > span + 0.05) continue;
    const bar = row[slot(point.t)];
    const energy = Math.max(0, Math.min(1, point.e));
    bar.e = Math.max(bar.e, energy);
    bar.known = true;
  }
  for (const shot of shots) {
    const marked = shot.type !== "unclassified" || shot.outcome !== "unclassified";
    if (!marked || !Number.isFinite(shot.tImpact) || shot.tImpact < 0 || shot.tImpact > span + 0.05) continue;
    const bar = row[slot(shot.tImpact)];
    bar.e = Math.max(bar.e, 0.62);
    bar.known = true;
  }
  return row;
}
