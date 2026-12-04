"use client";

import { courtSize } from "@/lib/courtPlan";
import { courtFrame, type Placed, type Role } from "@/lib/tactics";
import type { Shot, Sport } from "@/lib/types";
import { RegulationCourt, courtSvgY } from "./RegulationCourt";

const COLOR: Record<Role, string> = {
  self: "#d6ff3f",
  mate: "#7ec8ff",
  oppA: "#ff7a45",
  oppB: "#ff5d6c",
};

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
  const size = courtSize(sport);
  const phase = frame.phase === "attack" ? "Attacco, coppia a rete" : frame.phase === "defense" ? "Difesa, coppia a fondo" : sport === "tennis" ? "Recupero verso il centro" : "Coppia allineata";
  const metres = sport === "tennis" ? "23,77 × 10,97 m" : "20 × 10 m";
  const y = (value: number) => courtSvgY(sport, value);
  return (
    <div data-testid="vista-alto">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-extrabold">Vista dall'alto</h2>
        <p className="text-xs text-mute">{phase}</p>
      </div>
      <RegulationCourt sport={sport}>
        {frame.heat.map((cell) => (
          <rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x * size.widthM}
            y={y(cell.y * size.lengthM + size.lengthM / 10)}
            width={size.widthM / 8}
            height={size.lengthM / 10}
            fill="#d6ff3f"
            opacity={Math.min(0.45, 0.12 + cell.n * 0.1)}
          />
        ))}
        {frame.landings.map((spot, index) => (
          <circle key={`land-${index}`} cx={spot.x * size.widthM} cy={y(spot.y * size.lengthM)} r={0.12} fill="#f4efe4" opacity={0.55} />
        ))}
        {frame.players.map((player) => (
          <PlayerMark key={player.role} player={player} y={y} />
        ))}
      </RegulationCourt>
      <p className="mt-2 text-sm text-sand">
        {metres}
        {frame.netShare == null
          ? ""
          : ` · ${Math.round(frame.netShare * 100)}% dei tuoi colpi oltre la linea di servizio · ${Math.round((frame.baselineShare ?? 0) * 100)}% a fondo`}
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
      <p className="mt-1 text-xs text-mute">
        {frame.note} Il verde chiaro è dove stai di più, i puntini chiari dove finisce la palla.
        {sport === "padel" ? " Vetro azzurro, rete metallica tratteggiata, porte in giallo." : " Corridoi del doppio, caselle di servizio e segno centrale sul fondo."}
      </p>
    </div>
  );
}

function PlayerMark({ player, y }: { player: Placed; y: (value: number) => number }) {
  const color = COLOR[player.role];
  return (
    <g>
      <circle cx={player.ideal.x} cy={y(player.ideal.y)} r={0.28} fill={color} opacity={0.32} />
      {player.measured && (
        <>
          {player.far && <circle cx={player.measured.x} cy={y(player.measured.y)} r={0.42} fill="none" stroke="#ff5d6c" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />}
          <circle cx={player.measured.x} cy={y(player.measured.y)} r={0.24} fill={color} />
        </>
      )}
    </g>
  );
}
