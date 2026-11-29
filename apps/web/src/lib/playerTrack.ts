import { histogramIntersection, mixHistogram } from "./appearance";
import type { Pt } from "./homography";
import { shapeDistance } from "./poseGeom";

export interface BodyBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PersonDet {
  score: number;
  box: BodyBox;
  hist: number[];
  shape: number[];
  wrists: Pt[];
  side: -1 | 0 | 1;
}

export interface PlayerTrack {
  id: number;
  box: BodyBox;
  hist: number[];
  shape: number[];
  wrists: Pt[];
  side: -1 | 0 | 1;
  vx: number;
  vy: number;
  hits: number;
  missed: number;
}

interface LiveTrack extends PlayerTrack {
  obsX: number;
  obsY: number;
  updated: boolean;
}

const HIGH = 0.45;
const LOW = 0.15;
const MAX_MISS = 8;
const GATE = 0.22;
const COURT_SLOTS = 4;

function iou(a: BodyBox, b: BodyBox): number {
  const ax = a.x - a.w / 2;
  const ay = a.y - a.h / 2;
  const bx = b.x - b.w / 2;
  const by = b.y - b.h / 2;
  const left = Math.max(ax, bx);
  const top = Math.max(ay, by);
  const right = Math.min(ax + a.w, bx + b.w);
  const bottom = Math.min(ay + a.h, by + b.h);
  const inter = Math.max(0, right - left) * Math.max(0, bottom - top);
  const union = a.w * a.h + b.w * b.h - inter;
  return union <= 0 ? 0 : inter / union;
}

function pairCost(track: LiveTrack, det: PersonDet): number {
  if (track.side !== 0 && det.side !== 0 && track.side !== det.side) return Infinity;
  const predX = track.obsX + track.vx;
  const predY = track.obsY + track.vy;
  const place = Math.hypot(predX - det.box.x, predY - det.box.y);
  if (place > GATE) return Infinity;
  const appearance = histogramIntersection(track.hist, det.hist);
  return (1 - iou(track.box, det.box)) * 0.25 + (1 - appearance) * 0.85 + shapeDistance(track.shape, det.shape) * 0.2 + place * 1.1;
}

function bestAssignment(tracks: LiveTrack[], dets: PersonDet[]): Array<{ track: number; det: number; cost: number; margin: number }> {
  const n = tracks.length;
  const m = dets.length;
  if (!n || !m) return [];
  const costs = tracks.map((track) => dets.map((det) => pairCost(track, det)));
  let bestSum = Infinity;
  let chosen = new Array<number>(n).fill(-1);
  const used = new Array<boolean>(m).fill(false);
  const pick = new Array<number>(n).fill(-1);
  const search = (row: number, sum: number) => {
    if (row === n) {
      if (sum < bestSum) {
        bestSum = sum;
        chosen = pick.slice();
      }
      return;
    }
    search(row + 1, sum + 1.6);
    for (let col = 0; col < m; col += 1) {
      if (used[col] || !Number.isFinite(costs[row][col])) continue;
      used[col] = true;
      pick[row] = col;
      search(row + 1, sum + costs[row][col]);
      pick[row] = -1;
      used[col] = false;
    }
  };
  search(0, 0);
  const out: Array<{ track: number; det: number; cost: number; margin: number }> = [];
  chosen.forEach((col, row) => {
    if (col < 0 || !Number.isFinite(costs[row][col])) return;
    let second = Infinity;
    for (let other = 0; other < m; other += 1) if (other !== col) second = Math.min(second, costs[row][other]);
    out.push({ track: row, det: col, cost: costs[row][col], margin: second - costs[row][col] });
  });
  return out.filter((pair) => pair.cost < 1.35);
}

/**
 * Two-stage association: confident detections first, then the weak ones.
 * The velocity comes from the last real observation. IDs are not reused.
 */
export class PlayerTracker {
  private nextId = 1;
  private tracks: LiveTrack[] = [];

  step(dets: PersonDet[]): PlayerTrack[] {
    for (const track of this.tracks) track.updated = false;
    const taken = new Set<PersonDet>();
    const high = dets.filter((det) => det.score >= HIGH);
    const low = dets.filter((det) => det.score >= LOW && det.score < HIGH);
    this.bind(this.tracks, high, taken);
    this.bind(
      this.tracks.filter((track) => !track.updated),
      low,
      taken,
    );
    const confirmed = this.tracks.filter((track) => track.hits >= 3).length;
    for (const det of high) {
      if (taken.has(det)) continue;
      if (confirmed >= COURT_SLOTS && det.side !== 0) continue;
      if (this.tracks.length >= 6) continue;
      this.tracks.push(this.spawn(det));
    }
    for (const track of this.tracks) if (!track.updated) track.missed += 1;
    this.tracks = this.tracks.filter((track) => track.missed <= MAX_MISS);
    return this.playing();
  }

  playing(): PlayerTrack[] {
    return this.tracks
      .filter((track) => track.missed === 0 && track.hits >= 1)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, COURT_SLOTS)
      .map((track) => ({
        id: track.id,
        box: track.box,
        hist: track.hist,
        shape: track.shape,
        wrists: track.wrists,
        side: track.side,
        vx: track.vx,
        vy: track.vy,
        hits: track.hits,
        missed: track.missed,
      }));
  }

  private bind(tracks: LiveTrack[], dets: PersonDet[], taken: Set<PersonDet>) {
    const pool = dets.filter((det) => !taken.has(det));
    const pairs = bestAssignment(tracks, pool);
    for (const pair of pairs) {
      const track = tracks[pair.track];
      const det = pool[pair.det];
      if (!track || !det) continue;
      taken.add(det);
      track.updated = true;
      if (pair.margin < 0.08) continue;
      this.commit(track, det);
    }
  }

  private commit(track: LiveTrack, det: PersonDet) {
    track.vx = det.box.x - track.obsX;
    track.vy = det.box.y - track.obsY;
    track.obsX = det.box.x;
    track.obsY = det.box.y;
    track.box = det.box;
    track.hist = mixHistogram(track.hist, det.hist);
    if (det.shape.some((value) => value > 0)) track.shape = det.shape;
    track.wrists = det.wrists;
    if (track.side === 0) track.side = det.side;
    track.hits += 1;
    track.missed = 0;
    track.updated = true;
  }

  private spawn(det: PersonDet): LiveTrack {
    const id = this.nextId;
    this.nextId += 1;
    return {
      id,
      box: det.box,
      hist: det.hist.slice(),
      shape: det.shape.slice(),
      wrists: det.wrists,
      side: det.side,
      vx: 0,
      vy: 0,
      hits: 1,
      missed: 0,
      updated: true,
      obsX: det.box.x,
      obsY: det.box.y,
    };
  }
}

export function trackAtPoint(people: Array<{ id: number; box: BodyBox }>, point: Pt): number | null {
  const inside = people.filter((person) => {
    const left = person.box.x - person.box.w / 2;
    const top = person.box.y - person.box.h / 2;
    return point.x >= left && point.x <= left + person.box.w && point.y >= top && point.y <= top + person.box.h;
  });
  const pool = inside.length ? inside : people;
  if (!pool.length) return null;
  return [...pool].sort((a, b) => Math.hypot(a.box.x - point.x, a.box.y - point.y) - Math.hypot(b.box.x - point.x, b.box.y - point.y))[0].id;
}

export function roleOf(
  id: number,
  selfId: number | null,
  side: -1 | 0 | 1,
  selfSide: -1 | 0 | 1,
): "self" | "mate" | "opponent" | "unknown" {
  if (selfId == null) return "unknown";
  if (id === selfId) return "self";
  if (side === 0 || selfSide === 0) return "unknown";
  return side === selfSide ? "mate" : "opponent";
}

export interface WristFrame {
  t: number;
  people: Array<{ id: number; side: -1 | 0 | 1; wrists: Pt[]; x: number; y: number }>;
}

export interface WristShot {
  t: number;
  energy: number;
  playerY: number | null;
  trackId: number;
  side: -1 | 0 | 1;
  x: number;
  y: number;
}

/** One swing is one peak per player. The other three players are tracked as well. */
export function shotsFromWrists(frames: WristFrame[], minMove = 0.055, minGap = 0.4): WristShot[] {
  const previous = new Map<number, { t: number; wrists: Pt[]; x: number; y: number; side: -1 | 0 | 1 }>();
  const series = new Map<number, WristShot[]>();
  for (const frame of frames) {
    for (const person of frame.people) {
      const last = previous.get(person.id);
      previous.set(person.id, { t: frame.t, wrists: person.wrists, x: person.x, y: person.y, side: person.side });
      if (!last) continue;
      const dt = frame.t - last.t;
      if (dt <= 0 || dt > 0.8) continue;
      let move = Math.hypot(person.x - last.x, person.y - last.y);
      for (const wrist of person.wrists) {
        for (const before of last.wrists) move = Math.max(move, Math.hypot(wrist.x - before.x, wrist.y - before.y));
      }
      if (move < minMove) continue;
      const shot: WristShot = {
        t: frame.t,
        energy: Math.min(1, move / 0.07),
        playerY: person.y,
        trackId: person.id,
        side: person.side,
        x: person.x,
        y: person.y,
      };
      const list = series.get(person.id) ?? [];
      const prior = list[list.length - 1];
      if (!prior || frame.t - prior.t >= minGap) list.push(shot);
      else if (shot.energy > prior.energy) list[list.length - 1] = shot;
      series.set(person.id, list);
    }
  }
  return [...series.values()].flat().sort((a, b) => a.t - b.t);
}
