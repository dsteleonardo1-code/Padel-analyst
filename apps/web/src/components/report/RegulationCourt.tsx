"use client";

import type { ReactNode } from "react";
import { courtSegments, courtSize } from "@/lib/courtPlan";
import type { Sport } from "@/lib/types";

export function courtSvgY(sport: Sport, yM: number): number {
  return courtSize(sport).lengthM - yM;
}

export function RegulationCourt({ sport, children }: { sport: Sport; children?: ReactNode }) {
  const size = courtSize(sport);
  const { lines, posts } = courtSegments(sport);
  const pad = 1.35;
  const y = (value: number) => size.lengthM - value;
  const fill = sport === "tennis" ? "#1a4f86" : "#1c7a46";
  return (
    <svg
      viewBox={`${-pad} ${-1.2} ${size.widthM + pad * 2} ${size.lengthM + pad + 1.85}`}
      className="w-full rounded-3xl bg-[#07140f]"
      role="img"
      aria-label={sport === "tennis" ? "Campo da tennis in scala, doppio" : "Campo da padel in scala"}
    >
      <rect x={0} y={0} width={size.widthM} height={size.lengthM} fill={fill} />
      {lines.map((line, index) => (
        <line
          key={`${line.kind}-${index}`}
          x1={line.x1}
          y1={y(line.y1)}
          x2={line.x2}
          y2={y(line.y2)}
          stroke={strokeFor(line.kind)}
          strokeWidth={widthFor(line.kind)}
          strokeDasharray={line.kind === "mesh" ? "5 4" : undefined}
          strokeLinecap="square"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {posts.map((post) => (
        <circle key={`${post.x}-${post.y}`} cx={post.x} cy={y(post.y)} r={0.18} fill="#f4efe4" stroke="#102018" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      ))}
      {children}
      <text x={size.widthM / 2} y={size.lengthM + 0.95} textAnchor="middle" fill="#d5ddd6" fontSize={0.62}>
        Il tuo fondo
      </text>
      <text x={size.widthM / 2} y={-0.45} textAnchor="middle" fill="#d5ddd6" fontSize={0.62}>
        Avversari
      </text>
    </svg>
  );
}

function strokeFor(kind: "line" | "net" | "glass" | "mesh" | "door"): string {
  if (kind === "glass") return "#b7e6ff";
  if (kind === "mesh") return "#d5dde4";
  if (kind === "door") return "#ffe08a";
  return "#f7f4ee";
}

function widthFor(kind: "line" | "net" | "glass" | "mesh" | "door"): number {
  if (kind === "net") return 5;
  if (kind === "glass") return 6;
  if (kind === "door") return 6;
  if (kind === "mesh") return 3;
  return 2.4;
}
