"use client";

import { useState } from "react";
import { courtSize } from "@/lib/courtPlan";
import { outcomeLabel } from "@/lib/i18n";
import type { Shot, Sport } from "@/lib/types";
import { RegulationCourt, courtSvgY } from "./RegulationCourt";

type Mode = "impact" | "landing" | "heat";

export function CourtMap({ sport, shots, selectedId }: { sport: Sport; shots: Shot[]; selectedId?: string | null }) {
  const [mode, setMode] = useState<Mode>("landing");
  const selected = shots.find((shot) => shot.id === selectedId) ?? null;
  const heat = heatCells(shots);
  const size = courtSize(sport);
  const y = (value: number) => courtSvgY(sport, value);
  const pointOf = (nx: number, ny: number) => ({ x: nx * size.widthM, y: ny * size.lengthM });

  return (
    <div>
      <div className="mb-3 flex gap-2">
        {(
          [
            ["landing", "Atterraggi"],
            ["impact", "Impatti"],
            ["heat", "Calore errori"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            className={`min-h-11 rounded-full px-3 text-sm ${mode === id ? "bg-lime font-semibold text-ink" : "bg-white/5 text-sand"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <RegulationCourt sport={sport}>
        {mode === "heat" &&
          heat.map((cell) =>
            cell.count ? (
              <rect
                key={`${cell.x}-${cell.y}`}
                x={cell.x * size.widthM}
                y={y((cell.y + cell.h) * size.lengthM)}
                width={size.widthM / 8}
                height={cell.h * size.lengthM * 0.92}
                fill="#ff5d6c"
                opacity={Math.min(0.75, 0.18 + cell.count * 0.16)}
              />
            ) : null,
          )}
        {mode !== "heat" &&
          shots.map((shot) => {
            const point = pointOf(...(mode === "impact" ? [shot.impactX, shot.impactY] as const : [shot.landX, shot.landY] as const));
            const color = shot.outcome === "winner" ? "#d6ff3f" : shot.outcome === "unforced_error" ? "#ff7a45" : shot.outcome === "forced_error" ? "#ff5d6c" : "#8aa399";
            return <circle key={shot.id} cx={point.x} cy={y(point.y)} r={shot.id === selectedId ? 0.28 : 0.16} fill={color} opacity={shot.id === selectedId ? 1 : 0.85} />;
          })}
        {selected && (
          <line
            x1={pointOf(selected.impactX, selected.impactY).x}
            y1={y(pointOf(selected.impactX, selected.impactY).y)}
            x2={pointOf(selected.landX, selected.landY).x}
            y2={y(pointOf(selected.landX, selected.landY).y)}
            stroke="#d6ff3f"
            strokeWidth={2}
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </RegulationCourt>
      <p className="mt-2 text-xs text-mute">
        Lime vincenti, arancio gratuiti, corallo errori.
        {selected ? ` Selezionato: ${outcomeLabel[selected.outcome]}.` : ""}
      </p>
    </div>
  );
}

function heatCells(shots: Shot[]): Array<{ x: number; y: number; h: number; count: number }> {
  const cols = 8;
  const rows = 12;
  const cells = Array.from({ length: cols * rows }, (_, index) => ({
    x: (index % cols) / cols,
    y: Math.floor(index / cols) / rows,
    h: 1 / rows,
    count: 0,
  }));
  for (const shot of shots) {
    if (shot.outcome !== "unforced_error" && shot.outcome !== "forced_error") continue;
    const col = Math.floor(Math.min(0.999, Math.max(0, shot.landX)) * cols);
    const row = Math.floor(Math.min(0.999, Math.max(0, shot.landY)) * rows);
    const cell = cells[row * cols + col];
    if (cell) cell.count += 1;
  }
  return cells;
}

