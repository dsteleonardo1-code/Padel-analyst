import type { Pt } from "./homography";

export interface Keypoint {
  name: string;
  x: number;
  y: number;
  score: number;
}

export interface BodyBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const TORSO = ["left_shoulder", "right_shoulder", "left_hip", "right_hip"];

function byName(points: Keypoint[], name: string): Keypoint | null {
  const found = points.find((point) => point.name === name && point.score >= 0.25);
  return found ?? null;
}

export function torsoBox(points: Keypoint[]): BodyBox | null {
  const used = TORSO.map((name) => byName(points, name)).filter((point): point is Keypoint => point != null);
  if (used.length < 2) return null;
  const xs = used.map((point) => point.x);
  const ys = used.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = Math.max(0.03, (maxX - minX) * 1.15);
  const h = Math.max(0.04, (maxY - minY) * 1.05);
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, w, h };
}

/** Wrist, and a point further along the forearm where the racket head usually is. */
export function racketPoints(points: Keypoint[]): Pt[] {
  const out: Pt[] = [];
  for (const side of ["left", "right"]) {
    const wrist = byName(points, `${side}_wrist`);
    const elbow = byName(points, `${side}_elbow`);
    if (!wrist) continue;
    out.push({ x: wrist.x, y: wrist.y });
    if (!elbow) continue;
    out.push({
      x: wrist.x + (wrist.x - elbow.x) * 0.45,
      y: wrist.y + (wrist.y - elbow.y) * 0.45,
    });
  }
  return out;
}

/** Shoulder width, hip width, torso, arms. Scale-free so a far player still matches. */
export function bodyShape(points: Keypoint[]): number[] {
  const leftShoulder = byName(points, "left_shoulder");
  const rightShoulder = byName(points, "right_shoulder");
  const leftHip = byName(points, "left_hip");
  const rightHip = byName(points, "right_hip");
  const torso = leftShoulder && leftHip ? Math.hypot(leftShoulder.x - leftHip.x, leftShoulder.y - leftHip.y) : 0.12;
  const scale = Math.max(0.04, torso);
  const width = (a: Keypoint | null, b: Keypoint | null) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) / scale : 0);
  const arm = (side: string) => {
    const shoulder = byName(points, `${side}_shoulder`);
    const elbow = byName(points, `${side}_elbow`);
    const wrist = byName(points, `${side}_wrist`);
    if (!shoulder || !elbow || !wrist) return 0;
    return (Math.hypot(shoulder.x - elbow.x, shoulder.y - elbow.y) + Math.hypot(elbow.x - wrist.x, elbow.y - wrist.y)) / scale;
  };
  return [width(leftShoulder, rightShoulder), width(leftHip, rightHip), arm("left"), arm("right")];
}

export function shapeDistance(a: number[], b: number[]): number {
  if (!a.length || !b.length) return 0;
  let sum = 0;
  let n = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    if (a[i] === 0 || b[i] === 0) continue;
    sum += (a[i] - b[i]) ** 2;
    n += 1;
  }
  if (!n) return 0;
  return Math.min(1, Math.sqrt(sum / n));
}

export function nearestWrist(ball: Pt, people: Array<{ id: number; wrists: Pt[] }>, maxDistance = 0.1): number | null {
  let best: number | null = null;
  let bestDistance = maxDistance;
  for (const person of people) {
    for (const wrist of person.wrists) {
      const distance = Math.hypot(wrist.x - ball.x, wrist.y - ball.y);
      if (distance < bestDistance) {
        best = person.id;
        bestDistance = distance;
      }
    }
  }
  return best;
}
