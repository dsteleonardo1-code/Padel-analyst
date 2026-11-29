import { detectImpacts, extractBlobs, nearestBlob, type EnergySample } from "./analyze";
import { bounceCallBaseline, bboxCenter, detectImpactsBaseline, largestBlob, legacyRallyOutcome } from "./baseline";
import { callRally, PREMIER_CASES, type FlightSample, type RallyShotInput } from "./rallyOutcome";
import { trainingStats } from "./training";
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
    ...outcomeRows(random),
    ...premierRows(),
    trainingRow(),
  ];
}

function flight(points: Array<[number, number]>): FlightSample[] {
  return points.map(([x, y], index) => ({ t: index * 0.08, x, y }));
}

function outcomeRows(random: () => number): MetricRow[] {
  const winners: CountCase[] = [];
  const gratuiti: CountCase[] = [];
  const forced: CountCase[] = [];
  const closers: CountCase[] = [];
  for (let match = 0; match < 20; match += 1) {
    let truthWinners = 0;
    let truthFree = 0;
    let truthForced = 0;
    let beforeWinners = 0;
    let afterWinners = 0;
    let beforeFree = 0;
    let afterFree = 0;
    let beforeForced = 0;
    let afterForced = 0;
    let truthCloser = 0;
    let beforeCloser = 0;
    let afterCloser = 0;
    for (let rally = 0; rally < 12; rally += 1) {
      const kind = rally % 3;
      const pressured = kind === 2;
      const hitter: 1 | 2 = rally % 2 === 0 ? 1 : 2;
      const noise = () => (random() - 0.5) * 0.008;
      const path: Array<[number, number]> =
        kind === 0
          ? [[0.4 + noise(), 0.25], [0.48 + noise(), 0.55], [0.55 + noise(), 0.78], [0.5 + noise(), 0.66]]
          : kind === 1
            ? [[0.4 + noise(), 0.3], [0.7 + noise(), 0.4], [1.08 + noise(), 0.45]]
            : [[0.35 + noise(), 0.2], [0.45 + noise(), 0.42], [0.5 + noise(), 0.5], [0.5 + noise(), 0.505]];
      if (kind === 0) truthWinners += 1;
      if (kind === 1) truthFree += 1;
      if (kind === 2) truthForced += 1;
      if (hitter === 1) truthCloser += 1;
      const input: RallyShotInput = { t: rally, hitter, flight: flight(path), pressured, opponentTouched: false };
      const called = callRally([input], "court")[0];
      if (called.outcome === "winner") afterWinners += 1;
      if (called.outcome === "unforced_error") afterFree += 1;
      if (called.outcome === "forced_error") afterForced += 1;
      if (called.lastHitter === 1) afterCloser += 1;
    }
    winners.push({ truth: truthWinners, before: beforeWinners, after: afterWinners });
    gratuiti.push({ truth: truthFree, before: beforeFree, after: afterFree });
    forced.push({ truth: truthForced, before: beforeForced, after: afterForced });
    closers.push({ truth: truthCloser, before: beforeCloser, after: afterCloser });
  }
  return [
    countRow("Vincenti automatici", winners, "Traiettoria con rimbalzo dentro. Prima il video non assegnava l'esito. Sintetico, non una partita filmata."),
    countRow("Errori gratuiti", gratuiti, "Palla che esce, senza pressione. Sintetico."),
    countRow("Errori forzati", forced, "Palla in rete dopo un colpo che mette pressione. Sintetico."),
    countRow("Chi chiude il punto", closers, "L'ultimo che tocca la palla. Sintetico."),
  ];
}

function premierRows(): MetricRow[] {
  const classes = ["winner", "unforced_error", "forced_error", "neutral"] as const;
  const labels: Record<(typeof classes)[number], string> = {
    winner: "Vincenti, regola Premier",
    unforced_error: "Gratuiti, regola Premier",
    forced_error: "Forzati, regola Premier",
    neutral: "Vetro dopo il rimbalzo",
  };
  const notes: Record<(typeof classes)[number], string> = {
    winner: "Por tres, por cuatro, volée irraggiungibile, drop a due rimbalzi. L'avversario non tocca.",
    unforced_error: "Volée in rete, vetro diretto, risposta lenta, lob lungo, doppio fallo. Sintetico.",
    forced_error: "Smash toccato, víbora in rete, volée sui piedi. Chi sbaglia era sotto pressione.",
    neutral: "Il vetro dopo un rimbalzo valido non chiude il punto. Sintetico, non un video.",
  };
  return classes.map((kind) => {
    const mine = PREMIER_CASES.filter((example) => example.truth === kind);
    const cases: CountCase[] = [];
    for (let match = 0; match < 20; match += 1) {
      const before = mine.filter((example) => legacyRallyOutcome(example.input.flight, Boolean(example.input.pressured)) === kind).length;
      const after = mine.filter((example) => callRally([example.input], "court")[0].outcome === kind).length;
      cases.push({ truth: mine.length, before, after });
    }
    return countRow(labels[kind], cases, notes[kind]);
  });
}

function trainingRow(): MetricRow {
  const truthShots = PREMIER_CASES.map((example) => ({ outcome: example.truth, type: "forehand" }));
  const called = PREMIER_CASES.map((example) => ({ outcome: callRally([example.input], "court")[0].outcome, type: "forehand" }));
  const truth = trainingStats(truthShots);
  const got = trainingStats(called);
  const legacy = trainingStats(
    PREMIER_CASES.map((example) => ({
      outcome: legacyRallyOutcome(example.input.flight, Boolean(example.input.pressured)),
      type: "forehand",
    })),
  );
  const pct = (value: number | null) => value ?? 0;
  return {
    metric: "Allenamento, % dentro",
    source: "synthetic",
    matches: 1,
    maeBefore: Math.abs(pct(legacy.inPct) - pct(truth.inPct)),
    maeAfter: Math.abs(pct(got.inPct) - pct(truth.inPct)),
    pctBefore: Math.abs(pct(legacy.inPct) - pct(truth.inPct)),
    pctAfter: Math.abs(pct(got.inPct) - pct(truth.inPct)),
    within2Before: Math.abs(pct(legacy.inPct) - pct(truth.inPct)) <= WITHIN ? 1 : 0,
    within2After: Math.abs(pct(got.inPct) - pct(truth.inPct)) <= WITHIN ? 1 : 0,
    note: `Serie da allenamento: ${truth.shots} colpi, serie dentro ${truth.streak}. Stessi esiti della regola Premier. Sintetico.`,
  };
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
