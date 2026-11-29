import { classifyHeuristic, detectImpacts, extractBlobs, nearestBlob, type EnergySample } from "./analyze";
import { bounceCallBaseline, bboxCenter, detectImpactsBaseline, largestBlob } from "./baseline";
import { bounceCall } from "./outcome";

export type AccuracySource = "synthetic";

export interface MetricRow {
  metric: string;
  source: AccuracySource;
  matches: number;
  maeBefore: number;
  maeAfter: number;
  pctBefore: number;
  pctAfter: number;
  /** Share of items whose error is at most 2% of the truth (or a correct call, for in/out and attribution). */
  within2Before: number;
  within2After: number;
  note: string;
}

const WITHIN = 0.02;

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function pct(error: number, truth: number): number {
  if (truth === 0) return error === 0 ? 0 : 1;
  return Math.abs(error) / truth;
}

interface CountCase {
  truth: number;
  before: number;
  after: number;
}

function countRow(metric: string, cases: CountCase[], note: string): MetricRow {
  const maeBefore = mean(cases.map((item) => Math.abs(item.before - item.truth)));
  const maeAfter = mean(cases.map((item) => Math.abs(item.after - item.truth)));
  const pctBefore = mean(cases.map((item) => pct(item.before - item.truth, item.truth)));
  const pctAfter = mean(cases.map((item) => pct(item.after - item.truth, item.truth)));
  const within2Before = mean(cases.map((item) => (pct(item.before - item.truth, item.truth) <= WITHIN ? 1 : 0)));
  const within2After = mean(cases.map((item) => (pct(item.after - item.truth, item.truth) <= WITHIN ? 1 : 0)));
  return {
    metric,
    source: "synthetic",
    matches: cases.length,
    maeBefore,
    maeAfter,
    pctBefore,
    pctAfter,
    within2Before,
    within2After,
    note,
  };
}

function sample(t: number, energy: number): EnergySample {
  return { t, playerEnergy: energy, ballSeen: false, playerX: 0.4, playerY: 0.7, ballX: null, ballY: null };
}

function shotCases(random: () => number, matches: number): CountCase[] {
  const cases: CountCase[] = [];
  for (let match = 0; match < matches; match += 1) {
    const samples: EnergySample[] = [];
    let t = 0.4;
    const shots = 40 + Math.floor(random() * 20);
    samples.push(sample(t, 0.92));
    t += 0.5;
    samples.push(sample(t, 0.1));
    t += 1.2;
    let truth = 1;
    for (let shot = 0; shot < shots; shot += 1) {
      const plateau = random() < 0.5;
      const high = 0.72 + random() * 0.25;
      samples.push(sample(t, 0.08));
      t += 0.4;
      samples.push(sample(t, high));
      t += 0.35;
      if (plateau) {
        samples.push(sample(t, high));
        t += 0.35;
      }
      samples.push(sample(t, 0.12));
      t += 1.3;
      truth += 1;
    }
    samples.push(sample(t, 0.2));
    t += 0.4;
    samples.push(sample(t, 0.55));
    t += 0.4;
    samples.push(sample(t, 0.93));
    truth += 1;
    cases.push({
      truth,
      before: detectImpactsBaseline(samples).length,
      after: detectImpacts(samples).length,
    });
  }
  return cases;
}

function pointCases(): CountCase[] {
  const cases: CountCase[] = [];
  for (let match = 0; match < 20; match += 1) {
    const samples: EnergySample[] = [];
    let t = 1;
    const points = 12;
    for (let point = 0; point < points; point += 1) {
      for (let shot = 0; shot < 3; shot += 1) {
        samples.push(sample(t, 0.1));
        t += 0.4;
        samples.push(sample(t, 0.85));
        t += 0.4;
        samples.push(sample(t, 0.1));
        t += 1.2;
      }
      t += 6;
    }
    const gap = 4.5;
    const beforeGroups = groupCount(detectImpactsBaseline(samples), gap);
    const afterGroups = groupCount(detectImpacts(samples), gap);
    cases.push({ truth: points, before: beforeGroups, after: afterGroups });
  }
  return cases;
}

function groupCount(items: Array<{ t: number }>, gap: number): number {
  let groups = 0;
  let last = -Infinity;
  for (const item of items) {
    if (item.t - last > gap) groups += 1;
    last = item.t;
  }
  return groups;
}

interface CallCase {
  truth: "in" | "out";
  before: "in" | "out";
  after: "in" | "out";
}

function bounceCases(random: () => number, count: number): CallCase[] {
  const cases: CallCase[] = [];
  for (let index = 0; index < count; index += 1) {
    const x = -0.12 + random() * 1.24;
    const y = -0.12 + random() * 1.24;
    const truth = x >= 0 && x <= 1 && y >= 0 && y <= 1 ? "in" : "out";
    cases.push({ truth, before: bounceCallBaseline(x, y), after: bounceCall(x, y) });
  }
  return cases;
}

function callRow(metric: string, cases: CallCase[], note: string): MetricRow {
  const wrongBefore = cases.filter((item) => item.before !== item.truth).length;
  const wrongAfter = cases.filter((item) => item.after !== item.truth).length;
  return {
    metric,
    source: "synthetic",
    matches: cases.length,
    maeBefore: wrongBefore / cases.length,
    maeAfter: wrongAfter / cases.length,
    pctBefore: wrongBefore / cases.length,
    pctAfter: wrongAfter / cases.length,
    within2Before: 1 - wrongBefore / cases.length,
    within2After: 1 - wrongAfter / cases.length,
    note,
  };
}

function positionCases(): MetricRow {
  const errorsBefore: number[] = [];
  const errorsAfter: number[] = [];
  for (let shape = 0; shape < 30; shape += 1) {
    const width = 48;
    const height = 36;
    const mask = new Uint8Array(width * height);
    const pixels: Array<{ x: number; y: number }> = [];
    const x0 = 4 + (shape % 5);
    const y0 = 6;
    for (let y = y0; y < y0 + 14; y += 1) {
      for (let x = x0; x < x0 + 4; x += 1) paint(mask, width, pixels, x, y);
    }
    for (let x = x0; x < x0 + 16; x += 1) paint(mask, width, pixels, x, y0 + 12);
    const truthX = pixels.reduce((sum, pixel) => sum + pixel.x + 0.5, 0) / pixels.length / width;
    const truthY = pixels.reduce((sum, pixel) => sum + pixel.y + 0.5, 0) / pixels.length / height;
    const before = bboxCenter(mask, width, height);
    const blobs = extractBlobs(mask, width, height);
    const after = blobs.players[0] ?? blobs.balls[0] ?? null;
    if (!before || !after) continue;
    errorsBefore.push(Math.hypot(before.x - truthX, before.y - truthY));
    errorsAfter.push(Math.hypot(after.x - truthX, after.y - truthY));
  }
  const within = (errors: number[]) => mean(errors.map((error) => (error <= WITHIN ? 1 : 0)));
  return {
    metric: "Posizione sul campo",
    source: "synthetic",
    matches: errorsBefore.length,
    maeBefore: mean(errorsBefore),
    maeAfter: mean(errorsAfter),
    pctBefore: mean(errorsBefore),
    pctAfter: mean(errorsAfter),
    within2Before: within(errorsBefore),
    within2After: within(errorsAfter),
    note: "Verità: baricentro dei pixel disegnati. Non è un video reale.",
  };
}

function paint(mask: Uint8Array, width: number, pixels: Array<{ x: number; y: number }>, x: number, y: number) {
  mask[y * width + x] = 1;
  pixels.push({ x, y });
}

function attributionCases(random: () => number): MetricRow {
  let beforeRight = 0;
  let afterRight = 0;
  const total = 80;
  for (let index = 0; index < total; index += 1) {
    const hint = { x: 0.25 + random() * 0.15, y: 0.6 };
    const mine = { x: hint.x + 0.02, y: hint.y, w: 0.05, h: 0.12, area: 30 };
    const theirs = { x: 0.72, y: 0.55, w: 0.12, h: 0.2, area: 90 };
    const blobs = [theirs, mine];
    const before = largestBlob(blobs);
    const after = nearestBlob(blobs, null, hint);
    if (before && Math.hypot(before.x - mine.x, before.y - mine.y) < 0.05) beforeRight += 1;
    if (after && Math.hypot(after.x - mine.x, after.y - mine.y) < 0.05) afterRight += 1;
  }
  return {
    metric: "Di chi è il colpo",
    source: "synthetic",
    matches: total,
    maeBefore: (total - beforeRight) / total,
    maeAfter: (total - afterRight) / total,
    pctBefore: (total - beforeRight) / total,
    pctAfter: (total - afterRight) / total,
    within2Before: beforeRight / total,
    within2After: afterRight / total,
    note: "Il blob più grande è l'avversario. La verità è il blob vicino al tocco.",
  };
}

function winnerCases(random: () => number): CountCase[] {
  const cases: CountCase[] = [];
  for (let match = 0; match < 20; match += 1) {
    let truth = 0;
    let before = 0;
    let after = 0;
    const shots = 30;
    for (let shot = 0; shot < shots; shot += 1) {
      const x = -0.08 + random() * 1.16;
      const y = -0.08 + random() * 1.16;
      const last = shot % 3 === 2;
      if (!last) continue;
      const truthIn = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (truthIn) truth += 1;
      if (bounceCallBaseline(x, y) === "in") before += 1;
      if (bounceCall(x, y) === "in") after += 1;
    }
    cases.push({ truth, before, after });
  }
  return cases;
}

export function evaluateAccuracy(seed = 7196): MetricRow[] {
  const random = rng(seed);
  const bounces = bounceCases(random, 400);
  return [
    countRow("Colpi", shotCases(random, 20), "Picchi di energia, metà con il massimo piatto. Sintetico."),
    countRow("Punti", pointCases(), "Scambi separati da 6 secondi. Sintetico, pause nette."),
    callRow("Palla dentro o fuori", bounces, "Coordinate note. La fascia centrale non è più chiamata fuori."),
    countRow("Vincenti sull'ultimo colpo", winnerCases(random), "Un vincente è l'ultimo rimbalzo dentro. Sintetico."),
    attributionCases(random),
    positionCases(),
    outcomeFromVideo(),
  ];
}

/** The video heuristic never emits a winner or an error. That gap is measured, not patched. */
function outcomeFromVideo(): MetricRow {
  const cases: CountCase[] = [];
  for (let match = 0; match < 20; match += 1) {
    let predicted = 0;
    const truth = 12;
    for (let index = 0; index < truth; index += 1) {
      const guess = classifyHeuristic({
        sport: "padel",
        hand: "right",
        indexInRally: index === 0 ? 0 : 2,
        imageX: 0.4,
        imageY: index === 0 ? 0.8 : 0.75,
        ballX: 0.45,
        ballY: 0.7,
        heightProxy: 0.2,
        courtVisible: true,
      });
      if (guess.outcome === "winner" || guess.outcome === "unforced_error" || guess.outcome === "forced_error") predicted += 1;
    }
    cases.push({ truth, before: predicted, after: predicted });
  }
  const row = countRow("Esito dal video", cases, "Il browser lascia l'esito non classificato. Non è stato forzato per passare il ±2%.");
  return row;
}

export function formatAccuracyTable(rows: MetricRow[]): string {
  const header = "metrica | MAE prima | MAE dopo | errore % prima | errore % dopo | entro ±2% prima | entro ±2% dopo";
  const lines = rows.map((row) =>
    [
      row.metric,
      row.maeBefore.toFixed(3),
      row.maeAfter.toFixed(3),
      pctText(row.pctBefore),
      pctText(row.pctAfter),
      pctText(row.within2Before),
      pctText(row.within2After),
    ].join(" | "),
  );
  return [header, ...lines].join("\n");
}

function pctText(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function reachesTwoPercent(row: MetricRow): boolean {
  return row.pctAfter <= WITHIN && row.within2After >= 1 - WITHIN;
}
