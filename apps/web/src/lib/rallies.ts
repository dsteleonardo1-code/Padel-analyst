export interface RallyHit {
  t: number;
  energy: number;
  playerY: number | null;
}

/**
 * A new rally starts at a serve, after a pause.
 * Weak bounces before that serve are not shots.
 */
export function segmentRallies<T extends RallyHit>(items: T[], pause = 3.2): T[][] {
  const groups: T[][] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    const gap = last ? item.t - last[last.length - 1].t : Infinity;
    if (!last || gap > pause) {
      if (item.energy < 0.55) continue;
      if (item.playerY != null && item.playerY < 0.58) continue;
      groups.push([item]);
      continue;
    }
    last.push(item);
  }
  return groups;
}

export interface SidedHit extends RallyHit {
  trackId: number;
  side: -1 | 0 | 1;
}

/**
 * Split on a pause. The serve can be anywhere in the frame:
 * a side camera has a vertical net, and the far player is not "at the bottom".
 */
export function segmentExchanges<T extends SidedHit>(items: T[], pause = 3.2): T[][] {
  const groups: T[][] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    const gap = last ? item.t - last[last.length - 1].t : Infinity;
    if (!last || gap > pause) {
      if (item.energy < 0.55) continue;
      groups.push([item]);
      continue;
    }
    last.push(item);
  }
  return groups;
}

/**
 * An exchange is the ball changing side of the calibrated net, or shots from both sides.
 * Image height is not a side: the tapped player never crosses, and from the side the net is vertical.
 * Without a net and without a ball path, the time group stays (it is still "da verificare").
 */
export function keepExchange<T extends { side: -1 | 0 | 1 }>(group: T[], ballCrossed: boolean | null): boolean {
  const sides = new Set(group.map((item) => item.side).filter((side) => side !== 0));
  if (ballCrossed === true) return true;
  if (sides.size >= 2) return true;
  if (sides.size === 0 && ballCrossed == null) return true;
  return false;
}
