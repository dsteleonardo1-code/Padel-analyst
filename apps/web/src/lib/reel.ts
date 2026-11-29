import type { Plan } from "./account";
import { waveformBars, type WaveBar } from "./intensity";

export const REEL_W = 720;
export const REEL_H = 1280;

/** The loudest stretch of rally intensity, capped at `length` seconds. */
export function highlightWindow(
  points: Array<{ t: number; e: number }>,
  duration: number,
  length = 12,
): { start: number; end: number } {
  const span = Number.isFinite(duration) && duration > 0.4 ? duration : Math.max(length, 0.4);
  const window = Math.min(length, span);
  if (span <= window + 0.05) return { start: 0, end: round(span) };
  const bars = waveformBars(points, [], span, 96);
  const slot = span / bars.length;
  const need = Math.max(1, Math.round(window / slot));
  let best = 0;
  let bestScore = -1;
  for (let index = 0; index + need <= bars.length; index += 1) {
    let score = 0;
    for (let offset = 0; offset < need; offset += 1) score += bars[index + offset].e;
    if (score > bestScore) {
      bestScore = score;
      best = index;
    }
  }
  const start = Math.max(0, Math.min(span - window, best * slot));
  return { start: round(start), end: round(start + window) };
}

export function windowBars(
  points: Array<{ t: number; e: number }>,
  start: number,
  end: number,
  count = 42,
): WaveBar[] {
  const span = Math.max(0.4, end - start);
  const shifted = points
    .filter((point) => point.t >= start - 0.05 && point.t <= end + 0.05)
    .map((point) => ({ t: point.t - start, e: point.e }));
  return waveformBars(shifted, [], span, count);
}

/** Free tier carries the Fondocampo mark. Premium carries the player's name and no mark. */
export function reelCaption(plan: Plan, name: string): { watermark: string | null; name: string | null } {
  if (plan === "premium") return { watermark: null, name: name.trim() || "Giocatore" };
  return { watermark: "Fondocampo", name: null };
}

export function paintReel(
  ctx: CanvasRenderingContext2D,
  frame: CanvasImageSource & { videoWidth?: number; videoHeight?: number },
  options: {
    bars: WaveBar[];
    /** Seconds from the start of the highlight. */
    localTime: number;
    watermark: string | null;
    name: string | null;
  },
): void {
  const width = REEL_W;
  const height = REEL_H;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#07110e";
  ctx.fillRect(0, 0, width, height);

  const videoWidth = frame.videoWidth && frame.videoWidth > 0 ? frame.videoWidth : width;
  const videoHeight = frame.videoHeight && frame.videoHeight > 0 ? frame.videoHeight : Math.round(width * 0.56);
  const stageH = Math.round(height * 0.72);
  const scale = Math.max(width / videoWidth, stageH / videoHeight);
  const dw = videoWidth * scale;
  const dh = videoHeight * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, stageH);
  ctx.clip();
  ctx.drawImage(frame, (width - dw) / 2, (stageH - dh) / 2, dw, dh);
  ctx.restore();

  ctx.fillStyle = "#07110e";
  ctx.fillRect(0, stageH, width, height - stageH);
  ctx.fillStyle = "#d6ff3f";
  ctx.font = "700 22px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Intensità", 28, stageH + 40);

  const bars = options.bars.length ? options.bars : [{ t: 0, e: 0, known: false }];
  const gap = 4;
  const inner = width - 56;
  const barW = Math.max(3, (inner - gap * (bars.length - 1)) / bars.length);
  const baseline = height - 48;
  const maxH = 150;
  bars.forEach((bar, index) => {
    const energy = bar.known ? bar.e : 0;
    const h = Math.max(6, energy * maxH);
    const x = 28 + index * (barW + gap);
    const watched = bar.t <= options.localTime + 0.02;
    ctx.fillStyle = watched && energy > 0.04 ? "#d6ff3f" : "rgba(255,255,255,0.45)";
    ctx.fillRect(x, baseline - h, barW, h);
  });

  if (options.watermark) {
    ctx.fillStyle = "rgba(214,255,63,0.95)";
    ctx.font = "800 30px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(options.watermark, width - 28, 64);
    ctx.textAlign = "left";
  }
  if (options.name) {
    ctx.fillStyle = "#f6f3ea";
    ctx.font = "700 34px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(options.name, 28, stageH + 78);
  }
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
