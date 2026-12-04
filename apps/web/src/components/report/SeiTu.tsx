"use client";

import { applyCheckFix, statChecks, type CheckFix } from "@/lib/checks";
import type { Rally, Shot } from "@/lib/types";

export function SeiTu({
  shots,
  rallies,
  focusPlayerId,
  onChange,
}: {
  shots: Shot[];
  rallies: Rally[];
  focusPlayerId: string;
  onChange: (shots: Shot[], rallies: Rally[]) => void;
}) {
  const checks = statChecks(shots, rallies);

  function tap(id: string, fix: CheckFix) {
    const check = checks.find((row) => row.id === id);
    if (!check) return;
    const next = applyCheckFix(shots, rallies, check, fix, focusPlayerId);
    onChange(next.shots, next.rallies);
  }

  return (
    <section className="space-y-3" data-testid="sei-tu">
      <h2 className="font-display text-2xl font-extrabold leading-none">Controlla i numeri</h2>
      <p className="text-sm text-mute">Accanto a ogni numero vedi quanto è preciso. Sotto il 50% è una stima: toccalo per correggerlo.</p>
      <ul className="space-y-2">
        {checks.map((row) => (
          <li key={row.id} className="surface px-3 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-mute">{row.label}</span>
              <span className="font-display text-3xl font-extrabold leading-none">{row.value}</span>
            </div>
            <p className={`mt-1 text-xs ${row.low ? "text-coral" : "text-mute"}`}>
              Precisione: {Math.round(row.confidence * 100)}%{row.low ? " · da correggere" : ""}
            </p>
            {row.low && (
              <div className="mt-2 flex flex-wrap gap-2">
                <Fix label="Colpo mio" onClick={() => tap(row.id, "mine")} />
                <Fix label="Colpo suo" onClick={() => tap(row.id, "theirs")} />
                <Fix label="Dentro" onClick={() => tap(row.id, "in")} />
                <Fix label="Fuori" onClick={() => tap(row.id, "out")} />
                <Fix label="Punto mio" onClick={() => tap(row.id, "point-mine")} />
                <Fix label="Punto suo" onClick={() => tap(row.id, "point-theirs")} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Fix({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-11 rounded-full bg-white/10 px-3 text-sm font-semibold text-sand">
      {label}
    </button>
  );
}
