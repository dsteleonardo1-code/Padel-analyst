export interface Framing {
  ok: boolean;
  message: string;
}

/**
 * farGreen is the top strip (the other baseline, "in fondo").
 * nearGreen is the bottom strip (the side closest to the phone).
 * A dark bottom is the near side cut, not the far baseline.
 */
export function framingNote(farGreen: number, nearGreen: number): Framing {
  const farCut = farGreen < 0.08;
  const nearCut = nearGreen < 0.08;
  if (farCut && nearCut) {
    return { ok: false, message: "Non vedo il campo. Inquadra le linee prima di registrare." };
  }
  if (nearCut) {
    return {
      ok: false,
      message: "Tagli il lato vicino. Abbassa un po' il telefono o allontanati, altrimenti perdi chi gioca davanti a te.",
    };
  }
  if (farCut) {
    return {
      ok: false,
      message: "Tagli il fondo, dall'altra parte. Alza il telefono o allontanati: perdi i giocatori in fondo.",
    };
  }
  return { ok: true, message: "Inquadratura ok: il lato vicino e il fondo entrano nel fotogramma." };
}

export function framingFromFrame(frame: Uint8ClampedArray, width: number, height: number): Framing {
  if (!width || !height) return framingNote(0, 0);
  const farEnd = Math.max(1, Math.round(height * 0.15));
  const nearStart = Math.min(height - 1, Math.round(height * 0.85));
  let farGreen = 0;
  let farCount = 0;
  let nearGreen = 0;
  let nearCount = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const r = frame[index];
      const g = frame[index + 1];
      const b = frame[index + 2];
      const green = g > 70 && g > r * 1.15 && g > b * 1.05;
      if (y < farEnd) {
        farCount += 1;
        if (green) farGreen += 1;
      } else if (y >= nearStart) {
        nearCount += 1;
        if (green) nearGreen += 1;
      }
    }
  }
  return framingNote(farCount ? farGreen / farCount : 0, nearCount ? nearGreen / nearCount : 0);
}
