"use client";

import { rosterRows } from "@/lib/roster";
import type { Shot } from "@/lib/types";

const sideLabel = { self: "Tu", mate: "Compagno", opponent: "Avversario" };

export function RosterBoard({ shots, focusId, names }: { shots: Shot[]; focusId: string; names: Map<string, string> }) {
  const board = rosterRows(shots, focusId, names);
  if (board.rows.length < 2) return null;
  return (
    <section className="space-y-2" data-testid="in-campo">
      <h2 className="font-display text-xl font-extrabold">In campo</h2>
      <ul className="space-y-1 text-sm">
        {board.rows.map((row) => (
          <li key={row.playerId} className="flex items-baseline justify-between gap-2">
            <span>{sideLabel[row.side]} · {row.name}</span>
            <span className="text-mute">
              {row.winners} vincenti · {row.errors} errori
              {row.netShare == null ? "" : ` · ${Math.round(row.netShare * 100)}% a rete`}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-mute">{board.note}</p>
    </section>
  );
}
