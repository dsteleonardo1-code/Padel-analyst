export interface Body {
  x: number;
  y: number;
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
