import { classifyHeuristic, courtRatio, detectImpacts, extractBlobs, motionMask, playerMinArea } from "./analyze";
import { findYellowBlobs, trackBalls } from "./ballTrack";
import { callFromPhone } from "./courtCall";
import { exchangesAcrossNet, segmentRallies } from "./rallies";
import { attributeHit, findTeammate, reidentify, type Mark } from "./teammates";
import type { Pt } from "./homography";
import { callRally } from "./rallyOutcome";
import type { ErrorCause, ErrorReason, Hand, ShotOutcome, ShotType, Sport, UnclassifiedSegment } from "./types";

export interface BrowserShotDraft {
  rallyIndex: number;
  tImpact: number;
  type: ShotType;
  bodySide: "forehand" | "backhand" | "overhead" | "unknown";
  impactX: number;
  impactY: number;
  landX: number;
  landY: number;
  impactHeight: number;
  outcome: ShotOutcome;
  errorReason: ErrorReason | null;
  errorCause: ErrorCause | null;
  team: 1 | 2;
  who: "self" | "mate" | "opponent" | "unknown";
  situation: "baseline";
  confidence: number;
  serveNumber: 1 | 2 | null;
  note: string;
}

export interface BrowserAnalysis {
  shots: BrowserShotDraft[];
  segments: UnclassifiedSegment[];
  greenMean: number;
  ballSeenRatio: number;
  log: string[];
  coveredSec: number;
}

const COARSE_W = 320;
const COARSE_H = 180;
const FINE_W = 640;
const FINE_H = 360;
const MAX_SECONDS = 8 * 60;
const COARSE_STEP = 0.25;
const FINE_STEP = 0.1;
const POST_SHOT = 3.6;

function waitSeek(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    const target = Math.max(0, time);
    if (Math.abs(video.currentTime - target) < 0.04) {
      resolve();
      return;
    }
    const done = () => {
      video.removeEventListener("seeked", done);
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(done, 700);
    video.addEventListener("seeked", done);
    try {
      video.currentTime = target;
    } catch {
      done();
    }
  });
}

export async function analyzeVideoElement(options: {
  video: HTMLVideoElement;
  sport: Sport;
  hand: Hand;
  hint: { x: number; y: number } | null;
  /** Four image corners, near-left, near-right, far-right, far-left. Enables court calls above 50% when the ending is clear. */
  corners?: Pt[] | null;
  onProgress: (progress: number, line: string) => void;
  signal?: AbortSignal;
}): Promise<BrowserAnalysis> {
  const { video, sport, hand, hint, onProgress, signal } = options;
  const canvas = document.createElement("canvas");
  canvas.width = COARSE_W;
  canvas.height = COARSE_H;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas non disponibile su questo telefono.");

  const duration = Number.isFinite(video.duration) ? video.duration : MAX_SECONDS;
  const covered = Math.min(duration, MAX_SECONDS);
  const log: string[] = [];
  log.push(
    covered < duration - 1
      ? `Sul telefono analizzo i primi ${Math.round(covered / 60)} minuti. Il resto resta non classificato.`
      : "Prima i giocatori, poi la palla a 10 fotogrammi al secondo intorno ai colpi.",
  );
  onProgress(2, log[0]);

  let previous: Uint8ClampedArray | null = null;
  const samples: {
    t: number;
    playerEnergy: number;
    ballSeen: boolean;
    playerX: number | null;
    playerY: number | null;
    mateX: number | null;
    mateY: number | null;
    ballX: number | null;
    ballY: number | null;
  }[] = [];
  let courtSum = 0;
  let frames = 0;
  let sticky: { x: number; y: number } | null = hint;
  let shirt: Mark | null = null;

  for (let time = 0.15; time < covered; time += COARSE_STEP) {
    if (signal?.aborted) throw new DOMException("Analisi annullata", "AbortError");
    await waitSeek(video, time);
    context.drawImage(video, 0, 0, COARSE_W, COARSE_H);
    const frame = context.getImageData(0, 0, COARSE_W, COARSE_H).data;
    courtSum += courtRatio(frame);
    frames += 1;
    if (!shirt && hint) shirt = { x: hint.x, y: hint.y, ...pixelColor(frame, COARSE_W, COARSE_H, hint.x, hint.y) };
    if (previous) {
      const blobs = extractBlobs(motionMask(previous, frame), COARSE_W, COARSE_H);
      const minArea = playerMinArea(COARSE_W, COARSE_H);
      const players = blobs.players.filter((blob) => blob.area >= minArea);
      const marks: Mark[] = players.map((blob) => ({ x: blob.x, y: blob.y, ...pixelColor(frame, COARSE_W, COARSE_H, blob.x, blob.y) }));
      const player: Mark | null = shirt ? reidentify(marks, shirt) : null;
      if (player && shirt) {
        sticky = { x: player.x, y: player.y };
        shirt = { ...shirt, x: player.x, y: player.y };
      }
      const mate = sticky ? findTeammate(players, sticky) : null;
      const matched = player ? players.find((blob) => blob.x === player.x && blob.y === player.y) : null;
      const energy = matched ? Math.min(1, matched.area / (minArea * 2.5)) : 0;
      samples.push({
        t: time,
        playerEnergy: energy,
        ballSeen: false,
        playerX: player?.x ?? sticky?.x ?? null,
        playerY: player?.y ?? sticky?.y ?? null,
        mateX: mate?.x ?? null,
        mateY: mate?.y ?? null,
        ballX: null,
        ballY: null,
      });
    }
    previous = new Uint8ClampedArray(frame);
    if (frames % 8 === 0) {
      onProgress(Math.min(55, Math.round((time / covered) * 55)), `Giocatori ${Math.round(time)}s`);
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
  }

  const greenMean = frames ? courtSum / frames : 0;
  const impacts = detectImpacts(samples, { minEnergy: 0.42, minGap: 0.9 }).map((impact) => {
    const sample = samples.find((item) => item.t === impact.t);
    return { ...impact, energy: impact.energy, playerY: impact.playerY, mateX: sample?.mateX ?? null, mateY: sample?.mateY ?? null };
  });
  const rallies = exchangesAcrossNet(segmentRallies(impacts, 3.2));
  const courtVisible = greenMean >= 0.08;
  log.push(
    courtVisible
      ? "Vedo il campo, verde o blu. Senza un contatto chiaro l'esito resta da verificare."
      : "Il campo non è abbastanza visibile. I colpi, se ci sono, hanno confidenza bassa.",
  );
  log.push(`Scambi dopo il servizio: ${rallies.length}. Colpi: ${impacts.length}.`);

  canvas.width = FINE_W;
  canvas.height = FINE_H;
  const ballByImpact = new Map<number, { x: number; y: number } | null>();
  const flightByImpact = new Map<number, Array<{ t: number; x: number; y: number }>>();
  const touchByImpact = new Map<number, boolean | null>();
  const whoByImpact = new Map<number, "self" | "mate" | "opponent" | "unknown">();
  let ballFixes = 0;
  let fineFrames = 0;
  for (const rally of rallies) {
    for (const impact of rally) {
      if (signal?.aborted) throw new DOMException("Analisi annullata", "AbortError");
      const start = Math.max(0, impact.t - 0.3);
      const end = Math.min(covered, impact.t + POST_SHOT);
      const observations = [];
      const bodies: Array<{ t: number; self: { x: number; y: number } | null; mate: { x: number; y: number } | null; opponents: { x: number; y: number }[] }> = [];
      let prevFine: Uint8ClampedArray | null = null;
      for (let time = start; time <= end; time += FINE_STEP) {
        await waitSeek(video, time);
        context.drawImage(video, 0, 0, FINE_W, FINE_H);
        const frame = context.getImageData(0, 0, FINE_W, FINE_H).data;
        const yellow = findYellowBlobs(frame, FINE_W, FINE_H, time);
        if (prevFine) {
          const blobs = extractBlobs(motionMask(prevFine, frame), FINE_W, FINE_H);
          const minArea = playerMinArea(FINE_W, FINE_H);
          const players = blobs.players.filter((blob) => blob.area >= minArea);
          const marks: Mark[] = players.map((blob) => ({ x: blob.x, y: blob.y, ...pixelColor(frame, FINE_W, FINE_H, blob.x, blob.y) }));
          const locked = shirt ? reidentify(marks, shirt) : null;
          if (locked && shirt) shirt = { ...shirt, x: locked.x, y: locked.y };
          const self = locked;
          const mate = self ? findTeammate(players, self) : null;
          const opponents = players.filter((blob) => {
            if (self && Math.hypot(blob.x - self.x, blob.y - self.y) < 0.05) return false;
            if (mate && Math.hypot(blob.x - mate.x, blob.y - mate.y) < 0.05) return false;
            return self ? Math.abs(blob.y - self.y) >= 0.2 : true;
          });
          bodies.push({ t: time, self, mate, opponents });
        }
        observations.push(yellow);
        prevFine = new Uint8ClampedArray(frame);
        fineFrames += 1;
      }
      const tracked = trackBalls(observations, FINE_W);
      const fixes = tracked.filter((item): item is { t: number; x: number; y: number } => item != null);
      ballFixes += fixes.length;
      const atImpact = fixes.reduce<{ t: number; x: number; y: number } | null>((best, item) => {
        if (!best) return item;
        return Math.abs(item.t - impact.t) < Math.abs(best.t - impact.t) ? item : best;
      }, null);
      ballByImpact.set(impact.t, atImpact);
      flightByImpact.set(impact.t, fixes);
      const nearBody = bodies.find((body) => Math.abs(body.t - impact.t) < 0.16);
      const ballNow = atImpact;
      whoByImpact.set(
        impact.t,
        attributeHit(ballNow, nearBody?.self ?? (impact.playerX != null ? { x: impact.playerX, y: impact.playerY ?? 0.7 } : null), nearBody?.mate ?? null, nearBody?.opponents ?? []),
      );
      const laterTouch = bodies.some((body) => {
        if (body.t < impact.t + 0.25) return false;
        const ball = fixes.find((item) => Math.abs(item.t - body.t) < 0.12);
        if (!ball) return false;
        const people = body.opponents;
        return people.some((person) => Math.hypot(person.x - ball.x, person.y - ball.y) < 0.16);
      });
      touchByImpact.set(impact.t, fixes.length >= 4 ? laterTouch : null);
    }
    onProgress(90, "Palla sui finali di scambio");
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  }
  log.push(fineFrames ? `Palla accettata in ${ballFixes} fotogrammi fini su ${fineFrames}, non sul rumore.` : "Nessun finale riletto.");

  const shots: BrowserShotDraft[] = [];
  rallies.forEach((rally, rallyIndex) => {
    const inputs = rally.map((impact, index) => {
      const nextT = rally[index + 1]?.t ?? impact.t + POST_SHOT;
      const flight = (flightByImpact.get(impact.t) ?? []).filter((point) => point.t >= impact.t && point.t < nextT);
      const who = whoByImpact.get(impact.t) ?? "unknown";
      const hitter: 1 | 2 = who === "opponent" ? 2 : 1;
      const previous = index > 0 ? rally[index - 1] : null;
      const gap = previous ? impact.t - previous.t : 1.2;
      const pressured = gap < 0.55;
      return {
        t: impact.t,
        hitter,
        flight,
        pressured,
        comfortable: !pressured && gap >= 0.8,
        opponentTouched: touchByImpact.get(impact.t) ?? null,
        who,
      };
    });
    const calls = callRally(inputs, "image");
    const last = inputs[inputs.length - 1];
    const lastFlight = last?.flight ?? [];
    if (options.corners && options.corners.length === 4 && lastFlight.length >= 4) {
      const phone = callFromPhone({
        ball: lastFlight,
        corners: options.corners,
        pressured: last?.pressured,
        comfortable: last?.comfortable,
        opponentTouched: last?.opponentTouched,
      });
      if (phone?.reliable) calls[calls.length - 1] = phone;
    }
    rally.forEach((impact, index) => {
      const guess = classifyHeuristic({
        sport,
        hand,
        indexInRally: index,
        imageX: impact.playerX ?? 0.5,
        imageY: impact.playerY ?? 0.7,
        ballX: impact.ballX,
        ballY: impact.ballY,
        heightProxy: 1 - (impact.playerY ?? 0.75),
        courtVisible,
      });
      const call = calls[index];
      shots.push({
        rallyIndex,
        tImpact: impact.t,
        type: guess.type,
        bodySide: guess.bodySide,
        impactX: impact.playerX ?? 0.5,
        impactY: Math.min(0.95, Math.max(0.05, 1 - (impact.playerY ?? 0.7))),
        landX: impact.ballX ?? impact.playerX ?? 0.5,
        landY: impact.ballY != null ? Math.min(0.95, Math.max(0.05, 1 - impact.ballY)) : 0.6,
        impactHeight: 1,
        outcome: call?.outcome ?? "unclassified",
        errorReason: call?.errorReason ?? null,
        errorCause: call?.errorCause ?? null,
        team: inputs[index]?.who === "opponent" ? 2 : 1,
        who: inputs[index]?.who ?? "unknown",
        situation: "baseline",
        confidence: Math.min(guess.confidence, call?.confidence ?? guess.confidence, inputs[index]?.who === "unknown" ? 0.4 : 1),
        serveNumber: guess.type === "serve" ? 1 : null,
        note: call?.note ?? guess.note,
      });
    });
  });

  const segments: UnclassifiedSegment[] = [];
  if (!shots.length) {
    segments.push({
      t0: 0,
      t1: duration,
      note: "Nessun colpo distinto. L'intero video resta non classificato: non è stato scartato.",
    });
  }
  if (duration - covered > 1.5) {
    segments.push({
      t0: covered,
      t1: duration,
      note: "Oltre gli 8 minuti analizzabili sul telefono. Questa parte non è classificata.",
    });
  }
  for (const shot of shots) {
    if (shot.type === "unclassified") {
      segments.push({
        t0: Math.max(0, shot.tImpact - 0.4),
        t1: shot.tImpact + 0.4,
        note: "Movimento visto, colpo non classificato.",
      });
    }
  }

  onProgress(100, "Report pronto.");

function pixelColor(frame: Uint8ClampedArray, width: number, height: number, x: number, y: number): { r: number; g: number; b: number } {
  const px = Math.min(width - 1, Math.max(0, Math.round(x * (width - 1))));
  const py = Math.min(height - 1, Math.max(0, Math.round(y * (height - 1))));
  const index = (py * width + px) * 4;
  return { r: frame[index], g: frame[index + 1], b: frame[index + 2] };
}
  return {
    shots,
    segments,
    greenMean,
    ballSeenRatio: fineFrames ? ballFixes / fineFrames : 0,
    log,
    coveredSec: covered,
  };
}
