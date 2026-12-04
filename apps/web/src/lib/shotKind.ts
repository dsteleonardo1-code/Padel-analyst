import type { BodySide, Hand, ShotType, Sport } from "./types";

export interface ShotRead {
  type: ShotType;
  bodySide: BodySide;
  confidence: number;
  note: string;
}

export interface ShotCues {
  sport: Sport;
  hand: Hand;
  /** 0 is the player's own baseline, 1 is the far baseline. */
  depth: number | null;
  playerX: number | null;
  ballX: number | null;
  /** True only when a wrist is above the torso. Image height alone is not enough. */
  overhead: boolean;
  /** Player is on the back glass, not merely near the baseline. */
  atGlass: boolean;
  indexInRally: number;
}

function wing(hand: Hand, playerX: number | null, ballX: number | null): BodySide {
  if (playerX == null || ballX == null) return "unknown";
  const ballOnRight = ballX >= playerX - 0.02;
  if (hand === "right") return ballOnRight ? "forehand" : "backhand";
  return ballOnRight ? "backhand" : "forehand";
}

function ground(side: BodySide): ShotType {
  if (side === "backhand") return "backhand";
  if (side === "forehand") return "forehand";
  return "unclassified";
}

function volley(side: BodySide): ShotType {
  if (side === "backhand") return "backhand_volley";
  if (side === "forehand") return "forehand_volley";
  return "unclassified";
}

/**
 * Names the shot from where the player is and whether the arm is up.
 * Bandeja and víbora stay under 50%: the phone does not see the slice.
 * Tennis never receives a padel-only name.
 */
export function recognizeShot(cues: ShotCues): ShotRead {
  if (cues.depth == null || !Number.isFinite(cues.depth)) {
    return { type: "unclassified", bodySide: "unknown", confidence: 0.2, note: "Senza la posizione sul campo il colpo resta da verificare." };
  }
  const depth = Math.min(1, Math.max(0, cues.depth));
  const side = wing(cues.hand, cues.playerX, cues.ballX);
  const lateral = cues.playerX != null && cues.ballX != null ? Math.abs(cues.ballX - cues.playerX) : 0;
  let type: ShotType = "unclassified";
  let body: BodySide = side;
  let confidence = 0.34;
  let note = "Stima dal punto in cui è il giocatore. Si corregge con un tocco.";

  if (cues.indexInRally === 0 && depth < 0.42 && !cues.overhead) {
    type = "serve";
    body = cues.sport === "tennis" ? "overhead" : side === "unknown" ? "forehand" : side;
    confidence = 0.5;
    note = "Primo colpo dal fondo: servizio.";
  } else if (cues.sport === "padel" && cues.atGlass && depth < 0.16 && !cues.overhead) {
    type = "bajada";
    body = side;
    confidence = 0.5;
    note = "Colpo preso sul vetro di fondo: uscita dal vetro.";
  } else if (cues.sport === "padel" && cues.overhead && depth >= 0.28 && depth <= 0.62) {
    const vibora = lateral > 0.18;
    type = vibora ? "vibora" : "bandeja";
    body = "overhead";
    confidence = 0.44;
    note = vibora
      ? "Braccio alto e palla laterale: possibile víbora. Senza l'effetto resta da verificare."
      : "Braccio alto a metà campo: possibile bandeja. Senza l'effetto resta da verificare.";
  } else if (cues.overhead && depth > 0.62) {
    type = "smash";
    body = "overhead";
    confidence = 0.56;
    note = "Braccio alto sopra la rete: smash.";
  } else if (depth > 0.62) {
    type = volley(side);
    body = side;
    confidence = side === "unknown" ? 0.36 : 0.48;
    note = "Vicino alla rete, braccio non alto: volée.";
  } else if (cues.indexInRally === 1 && depth < 0.55) {
    type = "return";
    body = side;
    confidence = side === "unknown" ? 0.34 : 0.46;
    note = "Secondo colpo dal fondo: risposta.";
  } else {
    type = ground(side);
    body = side;
    confidence = side === "unknown" ? 0.3 : 0.42;
    note = side === "backhand" ? "Dal fondo, palla sul lato del rovescio." : "Dal fondo, palla sul lato del dritto.";
  }

  if (cues.sport === "tennis" && (type === "bandeja" || type === "vibora" || type === "bajada" || type === "contrapared")) {
    type = cues.overhead ? "smash" : depth > 0.62 ? volley(side) : ground(side);
    note = "A tennis questo gesto è smash, volée o colpo da fondo.";
  }
  if (type === "unclassified") {
    return { type, bodySide: "unknown", confidence: 0.22, note: "Il lato della palla non è chiaro. Colpo da verificare." };
  }
  return { type, bodySide: body, confidence, note };
}
