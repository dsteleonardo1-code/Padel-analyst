export interface Body {
  x: number;
  y: number;
}

export interface Mark extends Body {
  r: number;
  g: number;
  b: number;
}

function colorGap(a: Mark, b: Mark): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) / 441;
}

/** Stay on the tapped shirt. A louder nearby player with another colour is not you. */
export function reidentify(candidates: Mark[], lock: Mark): Mark | null {
  let best: Mark | null = null;
  let bestScore = Infinity;
  for (const cand of candidates) {
    const color = colorGap(cand, lock);
    if (color > 0.22) continue;
    const place = Math.hypot(cand.x - lock.x, cand.y - lock.y);
    if (place > 0.28) continue;
    const score = color * 1.6 + place;
    if (score < bestScore) {
      best = cand;
      bestScore = score;
    }
  }
  return best;
}

/** The other player on the same baseline as the tapped one. Same shirt colour is fine. */
export function findTeammate(players: Body[], self: Body): Body | null {
  const others = players.filter((player) => Math.hypot(player.x - self.x, player.y - self.y) > 0.05);
  const sameEnd = others.filter((player) => Math.abs(player.y - self.y) < 0.2);
  if (!sameEnd.length) return null;
  return [...sameEnd].sort((a, b) => Math.abs(a.y - self.y) - Math.abs(b.y - self.y))[0];
}

export function attributeHit(
  ball: Body | null,
  self: Body | null,
  mate: Body | null,
  opponents: Body[],
): "self" | "mate" | "opponent" | "unknown" {
  if (!ball) return "unknown";
  const options: Array<{ id: "self" | "mate" | "opponent"; x: number; y: number }> = [];
  if (self) options.push({ id: "self", ...self });
  if (mate) options.push({ id: "mate", ...mate });
  for (const opponent of opponents) options.push({ id: "opponent", ...opponent });
  if (!options.length) return "unknown";
  let best = options[0];
  let bestD = Infinity;
  for (const option of options) {
    const distance = Math.hypot(option.x - ball.x, option.y - ball.y);
    if (distance < bestD) {
      best = option;
      bestD = distance;
    }
  }
  if (bestD > 0.22) return "unknown";
  return best.id;
}
