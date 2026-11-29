import { applyHomography, courtHomography, invertHomography, type Pt } from "./homography";

export interface NetLine {
  a: Pt;
  b: Pt;
}

/** Image line of the net from the four court corners. Vertical in a side view, horizontal from behind. */
export function netLineFromCorners(corners: Pt[]): NetLine | null {
  if (corners.length !== 4) return null;
  const forward = courtHomography(corners);
  if (!forward) return null;
  const back = invertHomography(forward);
  if (!back) return null;
  const a = applyHomography(back, { x: 0, y: 10 });
  const b = applyHomography(back, { x: 10, y: 10 });
  if (!a || !b) return null;
  if (Math.hypot(a.x - b.x, a.y - b.y) < 0.02) return null;
  return { a, b };
}

/** Positive and negative are opposite sides. 0 sits on the net. */
export function netSide(line: NetLine, point: Pt): -1 | 0 | 1 {
  const cross = (line.b.x - line.a.x) * (point.y - line.a.y) - (line.b.y - line.a.y) * (point.x - line.a.x);
  if (Math.abs(cross) < 0.008) return 0;
  return cross > 0 ? 1 : -1;
}

export function ballCrossedNet(points: Pt[], line: NetLine): boolean {
  let previous: -1 | 1 | null = null;
  for (const point of points) {
    const side = netSide(line, point);
    if (side === 0) continue;
    if (previous && previous !== side) return true;
    previous = side;
  }
  return false;
}
