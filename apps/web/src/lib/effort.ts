export interface EffortPoint {
  t: number;
  e: number;
}

export interface EffortSplit {
  firstHalf: number | null;
  secondHalf: number | null;
  opening: number | null;
  closing: number | null;
  /** Closing mean minus opening mean, divided by the opening. Negative is a drop. */
  drop: number | null;
  note: string;
}

function mean(rows: EffortPoint[]): number | null {
  if (!rows.length) return null;
  return rows.reduce((sum, row) => sum + row.e, 0) / rows.length;
}

/**
 * Compares the two halves and the last fifth with the first fifth.
 * There is no set score here, so the halves stand in for the two sets.
 */
export function effortSplit(points: EffortPoint[], duration: number): EffortSplit {
  const usable = points.filter((point) => Number.isFinite(point.t) && Number.isFinite(point.e));
  if (usable.length < 8 || duration < 30) {
    return { firstHalf: null, secondHalf: null, opening: null, closing: null, drop: null, note: "Troppi pochi tratti per vedere il calo. Il numero resta vuoto." };
  }
  const end = Math.max(duration, ...usable.map((point) => point.t));
  const firstHalf = mean(usable.filter((point) => point.t < end / 2));
  const secondHalf = mean(usable.filter((point) => point.t >= end / 2));
  const opening = mean(usable.filter((point) => point.t <= end * 0.2));
  const closing = mean(usable.filter((point) => point.t >= end * 0.8));
  const drop = opening && closing != null && opening > 0.05 ? (closing - opening) / opening : null;
  const note = drop == null
    ? "Confronto fra prima e seconda metà. Il finale non ha abbastanza intensità misurata."
    : drop < -0.15
      ? "Il finale è più basso dell'inizio. È una stima sull'intensità, non sui set ufficiali."
      : "Il finale non cala rispetto all'inizio. È una stima sull'intensità, non sui set ufficiali.";
  return { firstHalf, secondHalf, opening, closing, drop, note };
}
