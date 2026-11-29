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

/** Keep a rally only when the ball is played on both sides of the net. */
export function exchangesAcrossNet<T extends RallyHit>(groups: T[][]): T[][] {
  return groups.filter((group) => {
    const heights = group.map((item) => item.playerY).filter((value): value is number => value != null);
    if (heights.length < 2) return false;
    return heights.some((value) => value >= 0.6) && heights.some((value) => value <= 0.45);
  });
}
