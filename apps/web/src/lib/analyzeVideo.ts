import { classifyHeuristic, courtRatio } from "./analyze";
import { findYellowBlobs, trackBalls } from "./ballTrack";
import { callFromPhone } from "./courtCall";
import type { Pt } from "./homography";
import { ballCrossedNet, netLineFromCorners } from "./netLine";
import { PlayerTracker, roleOf, shotsFromWrists, trackAtPoint, type PlayerTrack } from "./playerTrack";
import { nearestWrist } from "./poseGeom";
import { detectionFromPose, loadMoveNet, POSE_MODEL, type PoseSource } from "./poseModel";
import { keepExchange, segmentExchanges } from "./rallies";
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
  trackId: number | null;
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
      : "Prima le quattro persone, poi la palla a 10 fotogrammi al secondo intorno ai colpi.",
  );
  onProgress(2, log[0]);

  const net = options.corners && options.corners.length === 4 ? netLineFromCorners(options.corners) : null;
  let pose: PoseSource | null = null;
  try {
    onProgress(4, "Carico MoveNet, licenza Apache-2.0.");
    pose = await loadMoveNet();
    log.push(
      `${POSE_MODEL.name}, ${POSE_MODEL.license}, circa ${POSE_MODEL.weightsMb} MB. Resta sul telefono. Velocità pubblicata: ${POSE_MODEL.phoneFps.iphone12} fps su iPhone 12, ${POSE_MODEL.phoneFps.pixel5} fps su Pixel 5.`,
    );
  } catch {
    log.push("Il modello delle persone non si è caricato. Non assegno i colpi a nessuno.");
  }

  let courtSum = 0;
  let frames = 0;
  const tracker = new PlayerTracker();
  const tracked: Array<{ t: number; people: PlayerTrack[] }> = [];

  try {
    for (let time = 0.15; time < covered; time += COARSE_STEP) {
      if (signal?.aborted) throw new DOMException("Analisi annullata", "AbortError");
      await waitSeek(video, time);
      context.drawImage(video, 0, 0, COARSE_W, COARSE_H);
      const frame = context.getImageData(0, 0, COARSE_W, COARSE_H).data;
      courtSum += courtRatio(frame);
      frames += 1;
      let people: PlayerTrack[] = [];
      if (pose) {
        try {
          const poses = await pose.detect(canvas);
          const dets = poses
            .map((item) => detectionFromPose(item, frame, COARSE_W, COARSE_H, net))
            .filter((item): item is NonNullable<typeof item> => item != null);
          people = tracker.step(dets);
        } catch {
          people = tracker.step([]);
        }
      }
      tracked.push({ t: time, people });
      if (frames % 8 === 0) {
        onProgress(Math.min(55, Math.round((time / covered) * 55)), `Giocatori ${Math.round(time)}s`);
        await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
    }
  } finally {
    pose?.close();
  }

  const votes = new Map<number, number>();
  if (hint) {
    for (const frame of tracked.slice(0, 8)) {
      const id = trackAtPoint(frame.people, hint);
      if (id == null) continue;
      votes.set(id, (votes.get(id) ?? 0) + 1);
    }
  }
  const selfId = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const selfSide = tracked.flatMap((frame) => frame.people).find((person) => person.id === selfId)?.side ?? 0;
  const wristShots = shotsFromWrists(
    tracked.map((frame) => ({
      t: frame.t,
      people: frame.people.map((person) => ({
        id: person.id,
        side: person.side,
        wrists: person.wrists,
        x: person.box.x,
        y: person.box.y,
      })),
    })),
  );
  const rallies = segmentExchanges(wristShots);
  const greenMean = frames ? courtSum / frames : 0;
  const courtVisible = greenMean >= 0.08;
  log.push(selfId == null ? "Il tocco non ha agganciato una persona. I colpi restano da verificare." : `Il tocco segue la traccia ${selfId}, non chi si muove di più.`);
  log.push(net ? "La rete è quella dei quattro angoli, anche se inquadrata di lato." : "Senza i quattro angoli non decido se la palla ha passato la rete.");
  log.push(`Candidati scambio: ${rallies.length}. Colpi di racchetta: ${wristShots.length}.`);

  canvas.width = FINE_W;
  canvas.height = FINE_H;
  const ballByImpact = new Map<number, { x: number; y: number } | null>();
  const flightByImpact = new Map<number, Array<{ t: number; x: number; y: number }>>();
  const whoByImpact = new Map<number, "self" | "mate" | "opponent" | "unknown">();
  const overheadByImpact = new Map<number, boolean>();
  const idByImpact = new Map<number, number | null>();
  const touchByImpact = new Map<number, boolean | null>();
  let ballFixes = 0;
  let fineFrames = 0;

  const peopleAt = (time: number) => {
    let best: PlayerTrack[] = [];
    let bestGap = Infinity;
    for (const frame of tracked) {
      const gap = Math.abs(frame.t - time);
      if (gap < bestGap) {
        bestGap = gap;
        best = frame.people;
      }
    }
    return bestGap <= 0.35 ? best : [];
  };

  for (const rally of rallies) {
    for (const impact of rally) {
      if (signal?.aborted) throw new DOMException("Analisi annullata", "AbortError");
      const start = Math.max(0, impact.t - 0.3);
      const end = Math.min(covered, impact.t + POST_SHOT);
      const observations = [];
      for (let time = start; time <= end; time += FINE_STEP) {
        await waitSeek(video, time);
        context.drawImage(video, 0, 0, FINE_W, FINE_H);
        const frame = context.getImageData(0, 0, FINE_W, FINE_H).data;
        observations.push(findYellowBlobs(frame, FINE_W, FINE_H, time));
        fineFrames += 1;
      }
      const fixes = trackBalls(observations, FINE_W).filter((item): item is { t: number; x: number; y: number } => item != null);
      ballFixes += fixes.length;
      const atImpact = fixes.reduce<{ t: number; x: number; y: number } | null>((best, item) => {
        if (!best || Math.abs(item.t - impact.t) < Math.abs(best.t - impact.t)) return item;
        return best;
      }, null);
      ballByImpact.set(impact.t, atImpact);
      flightByImpact.set(impact.t, fixes);
      const near = peopleAt(impact.t);
      const byWrist = atImpact ? nearestWrist(atImpact, near.map((person) => ({ id: person.id, wrists: person.wrists }))) : null;
      const hitterId = byWrist ?? (atImpact ? null : impact.trackId);
      idByImpact.set(impact.t, hitterId);
      const hitter = near.find((person) => person.id === hitterId) ?? null;
      whoByImpact.set(impact.t, hitter ? roleOf(hitter.id, selfId, hitter.side, selfSide) : "unknown");
      overheadByImpact.set(
        impact.t,
        hitter ? hitter.wrists.some((wrist) => wrist.y < hitter.box.y - hitter.box.h * 0.35) : false,
      );
      const laterTouch = fixes.some((ball) => {
        if (ball.t < impact.t + 0.25) return false;
        const around = peopleAt(ball.t);
        const id = nearestWrist(ball, around.map((person) => ({ id: person.id, wrists: person.wrists })), 0.1);
        if (id == null || id === hitterId) return false;
        const other = around.find((person) => person.id === id);
        return other ? roleOf(other.id, selfId, other.side, selfSide) === "opponent" : false;
      });
      touchByImpact.set(impact.t, fixes.length >= 4 ? laterTouch : null);
    }
    onProgress(90, "Palla sui finali di scambio");
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  }
  log.push(fineFrames ? `Palla accettata in ${ballFixes} fotogrammi fini su ${fineFrames}.` : "Nessun finale riletto.");

  const kept = rallies.filter((rally) => {
    const flight = rally.flatMap((impact) => flightByImpact.get(impact.t) ?? []);
    const crossed = net && flight.length >= 4 ? ballCrossedNet(flight, net) : null;
    return keepExchange(rally, crossed);
  });

  const shots: BrowserShotDraft[] = [];
  kept.forEach((rally, rallyIndex) => {
    const seen = new Set<string>();
    const unique = rally.filter((impact) => {
      const id = idByImpact.get(impact.t);
      if (id == null) return false;
      const key = `${id}:${Math.round(impact.t * 8)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const inputs = unique.map((impact, index) => {
      const nextT = unique[index + 1]?.t ?? impact.t + POST_SHOT;
      const flight = (flightByImpact.get(impact.t) ?? []).filter((point) => point.t >= impact.t && point.t < nextT);
      const who = whoByImpact.get(impact.t) ?? "unknown";
      const previous = index > 0 ? unique[index - 1] : null;
      const gap = previous ? impact.t - previous.t : 1.2;
      const pressured = gap < 0.55;
      return {
        t: impact.t,
        hitter: who === "opponent" ? 2 as const : 1 as const,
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
    unique.forEach((impact, index) => {
      const who = inputs[index]?.who ?? "unknown";
      const guess = classifyHeuristic({
        sport,
        hand,
        indexInRally: index,
        imageX: impact.x,
        imageY: impact.y,
        ballX: ballByImpact.get(impact.t)?.x ?? null,
        ballY: ballByImpact.get(impact.t)?.y ?? null,
        heightProxy: 1 - impact.y,
        courtVisible,
        overhead: overheadByImpact.get(impact.t) === true,
        atGlass: impact.y > 0.88,
      });
      const call = calls[index];
      shots.push({
        rallyIndex,
        tImpact: impact.t,
        type: guess.type,
        bodySide: guess.bodySide,
        impactX: impact.x,
        impactY: Math.min(0.95, Math.max(0.05, 1 - impact.y)),
        landX: ballByImpact.get(impact.t)?.x ?? impact.x,
        landY: ballByImpact.get(impact.t) ? Math.min(0.95, Math.max(0.05, 1 - (ballByImpact.get(impact.t)?.y ?? 0.4))) : 0.6,
        impactHeight: 1,
        outcome: call?.outcome ?? "unclassified",
        errorReason: call?.errorReason ?? null,
        errorCause: call?.errorCause ?? null,
        team: who === "opponent" ? 2 : 1,
        who,
        trackId: idByImpact.get(impact.t) ?? null,
        situation: "baseline",
        confidence: Math.min(guess.confidence, call?.confidence ?? guess.confidence, who === "unknown" ? 0.4 : 1),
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
  return {
    shots,
    segments,
    greenMean,
    ballSeenRatio: fineFrames ? ballFixes / fineFrames : 0,
    log,
    coveredSec: covered,
  };
}
