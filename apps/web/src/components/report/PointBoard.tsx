"use client";

import { shotLabel } from "@/lib/i18n";
import { formatTime } from "@/lib/format";
import { pointTally, type PointLine } from "@/lib/pointStats";
import type { ShotType } from "@/lib/types";

const howLabel: Record<PointLine["how"], string> = {
  winner: "vincente",
  forced_error: "errore forzato",
  unforced_error: "errore gratuito",
  unknown: "da verificare",
};

const byLabel: Record<PointLine["by"], string> = {
  self: "tu",
  mate: "compagno",
  opponent: "avversario",
  unknown: "giocatore non chiaro",
};

export function PointBoard({ lines, onJump }: { lines: PointLine[]; onJump: (time: number) => void }) {
  const tally = pointTally(lines);
  return (
    <section className="space-y-2" data-testid="punti">
      <h2 className="font-display text-xl font-extrabold">Punti</h2>
      <p className="text-sm text-sand">
        {tally.ours} vostri · {tally.theirs} loro
        {tally.unknown ? ` · ${tally.unknown} da verificare` : ""}
      </p>
      <ul className="space-y-1">
        {lines.map((line) => (
          <li key={line.rallyId}>
            <button type="button" className="flex min-h-11 w-full items-baseline justify-between gap-2 text-left text-sm" onClick={() => onJump(line.t)}>
              <span>
                {line.number}. {line.winner === "ours" ? "Vostro" : line.winner === "theirs" ? "Loro" : "Da verificare"}
                {line.how !== "unknown" ? ` · ${howLabel[line.how]}` : ""}
                {line.shot ? ` di ${shotLabel[line.shot as ShotType].toLowerCase()}` : ""}
                {` · ${byLabel[line.by]}`}
              </span>
              <span className="shrink-0 text-mute">{formatTime(line.t)}{line.confidence < 0.5 ? " · bassa" : ""}</span>
            </button>
          </li>
        ))}
      </ul>
      {lines.length === 0 && <p className="text-sm text-mute">Nessuno scambio chiuso.</p>}
    </section>
  );
}
