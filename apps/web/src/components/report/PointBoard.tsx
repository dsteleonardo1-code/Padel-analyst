"use client";

import { shotLabel } from "@/lib/i18n";
import { formatTime } from "@/lib/format";
import { pointTally, type PointLine } from "@/lib/pointStats";
import type { ShotType } from "@/lib/types";

const howLabel: Record<PointLine["how"], string> = {
  winner: "vincente",
  forced_error: "errore forzato",
  unforced_error: "errore gratuito",
  unknown: "da controllare",
};

const byLabel: Record<PointLine["by"], string> = {
  self: "tu",
  mate: "compagno",
  opponent: "avversario",
  unknown: "non si capisce chi",
};

export function PointBoard({ lines, onJump }: { lines: PointLine[]; onJump: (time: number) => void }) {
  const tally = pointTally(lines);
  return (
    <section className="space-y-2" data-testid="punti">
      <h2 className="font-display text-xl font-extrabold">Punti</h2>
      <p className="text-sm text-sand">
        Punti vostri: {tally.ours} · loro: {tally.theirs}
        {tally.unknown ? ` · ${tally.unknown} da controllare` : ""}
      </p>
      <ul className="space-y-1">
        {lines.map((line) => (
          <li key={line.rallyId}>
            <button type="button" className="flex min-h-11 w-full items-baseline justify-between gap-2 text-left text-sm" onClick={() => onJump(line.t)}>
              <span>
                {line.number}. {line.winner === "ours" ? "Punto vostro" : line.winner === "theirs" ? "Punto loro" : "Da controllare"}
                {line.how !== "unknown" ? ` · ${howLabel[line.how]}` : ""}
                {line.shot ? ` di ${shotLabel[line.shot as ShotType].toLowerCase()}` : ""}
                {` · ${byLabel[line.by]}`}
              </span>
              <span className="shrink-0 text-mute">{formatTime(line.t)}{line.confidence < 0.5 ? " · poco preciso" : ""}</span>
            </button>
          </li>
        ))}
      </ul>
      {lines.length === 0 && <p className="text-sm text-mute">Nessun punto chiuso.</p>}
    </section>
  );
}
