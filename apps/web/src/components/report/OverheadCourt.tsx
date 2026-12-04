"use client";

import { courtFrame, type Placed, type Role } from "@/lib/tactics";
import type { Shot, Sport } from "@/lib/types";

const COLOR: Record<Role, string> = {
  self: "#d6ff3f",
  mate: "#7ec8ff",
  oppA: "#ff7a45",
  oppB: "#ff5d6c",
};

function sx(value: number): number {
  return 8 + Math.min(1, Math.max(0, value)) * 84;
}
function sy(value: number): number {
  return 148 - Math.min(1, Math.max(0, value)) * 140;
}

export function OverheadCourt({
  sport,
  shots,
  focusId,
  names,
  time,
}: {
  sport: Sport;
  shots: Shot[];
  focusId: string;
  names: Map<string, string>;
  time: number;
}) {
  const frame = courtFrame(sport, shots, focusId, names, time);
  const phase = frame.phase === "attack" ? "Attacco, coppia a rete" : frame.phase === "defense" ? "Difesa, coppia a fondo" : sport === "tennis" ? "Recupero verso il centro" : "Coppia allineata";
  return (
    <div data-testid="vista-alto">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-extrabold">Vista dall'alto</h2>
        <p className="text-xs text-mute">{phase}</p>
      </div>
      <svg viewBox="-8 -8 116 172" className="w-full rounded-3xl bg-[#0c1c16]" role="img" aria-label="Campo visto dall'alto">
        <rect x="8" y="8" width="84" height="140" fill="#164232" stroke="#f4efe4" strokeWidth="0.8" />
        <line x1={sx(0)} y1={sy(0.5)} x2={sx(1)} y2={sy(0.5)} stroke="#d6ff3f" strokeWidth="0.7" />
        <line x1={sx(0)} y1={sy(0.15)} x2={sx(1)} y2={sy(0.15)} stroke="#f4efe4" strokeWidth="0.35" opacity="0.7" />
        <line x1={sx(0)} y1={sy(0.85)} x2={sx(1)} y2={sy(0.85)} stroke="#f4efe4" strokeWidth="0.35" opacity="0.7" />
        {frame.heat.map((cell) => (
          <rect key={`${cell.x}-${cell.y}`} x={sx(cell.x)} y={sy(cell.y + 0.1)} width={84 / 8} height={140 / 10} fill="#d6ff3f" opacity={Math.min(0.45, 0.12 + cell.n * 0.1)} />
        ))}
        {frame.landings.map((spot, index) => (
          <circle key={`land-${index}`} cx={sx(spot.x)} cy={sy(spot.y)} r="0.9" fill="#f4efe4" opacity="0.45" />
        ))}
        {frame.players.map((player) => (
          <PlayerMark key={player.role} player={player} />
        ))}
        <text x="50" y="156" textAnchor="middle" fill="#a8b6ad" fontSize="4">Il tuo fondo</text>
        <text x="50" y="2" textAnchor="middle" fill="#a8b6ad" fontSize="4">Avversari</text>
      </svg>
      <p className="mt-2 text-sm text-sand">
        {frame.netShare == null
          ? "Quota a rete non calcolata."
          : `${Math.round(frame.netShare * 100)}% dei tuoi colpi a rete · ${Math.round((frame.baselineShare ?? 0) * 100)}% a fondo`}
      </p>
      <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-mute">
        {frame.players.map((player) => (
          <li key={player.role}>
            <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: COLOR[player.role] }} />
            {player.name}
            {player.far ? " lontano" : ""}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-mute">{frame.note} Il verde chiaro è dove stai di più, i puntini chiari dove finisce la palla.</p>
    </div>
  );
}

function PlayerMark({ player }: { player: Placed }) {
  const color = COLOR[player.role];
  return (
    <g>
      <circle cx={sx(player.ideal.x)} cy={sy(player.ideal.y)} r="2.3" fill={color} opacity="0.28" />
      {player.measured && (
        <>
          {player.far && <circle cx={sx(player.measured.x)} cy={sy(player.measured.y)} r="3.4" fill="none" stroke="#ff5d6c" strokeWidth="0.7" />}
          <circle cx={sx(player.measured.x)} cy={sy(player.measured.y)} r="2.1" fill={color} />
        </>
      )}
    </g>
  );
}
