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
      groups.push([item]);
      continue;
    }
    last.push(item);
  }
  return groups;
}
