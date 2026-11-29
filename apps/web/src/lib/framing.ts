export interface Framing {
  ok: boolean;
  message: string;
}

export function framingNote(topGreen: number, bottomGreen: number, playerNearTop: boolean): Framing {
  if (bottomGreen > 0.12 && topGreen < 0.05) {
    return {
      ok: false,
      message: "L'inquadratura taglia il fondo. Alza il telefono o allontanati: così perdi i giocatori in fondo.",
    };
  }
  if (playerNearTop) {
    return {
      ok: false,
      message: "Qualcuno è sul bordo alto. Inclina il telefono verso l'alto, altrimenti lo tagli.",
    };
  }
  if (bottomGreen < 0.05 && topGreen < 0.05) {
    return { ok: false, message: "Non vedo il campo. Inquadra le linee prima di registrare." };
  }
  return { ok: true, message: "Inquadratura ok: il fondo del campo entra nel fotogramma." };
}

export function framingFromFrame(frame: Uint8ClampedArray, width: number, height: number): Framing {
  if (!width || !height) return framingNote(0, 0, false);
  const topH = Math.max(1, Math.round(height * 0.2));
  const botStart = Math.round(height * 0.55);
  let topGreen = 0;
  let topCount = 0;
  let bottomGreen = 0;
  let bottomCount = 0;
  let topInk = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const r = frame[index];
      const g = frame[index + 1];
      const b = frame[index + 2];
      const green = g > 70 && g > r * 1.15 && g > b * 1.05;
      if (y < topH) {
        topCount += 1;
        if (green) topGreen += 1;
        if (!green && r + g + b > 200) topInk += 1;
      } else if (y >= botStart) {
        bottomCount += 1;
        if (green) bottomGreen += 1;
      }
    }
  }
  return framingNote(
    topCount ? topGreen / topCount : 0,
    bottomCount ? bottomGreen / bottomCount : 0,
    topCount ? topInk / topCount > 0.08 : false,
  );
}
