import type { Sport } from "./types";

/** Playing surface in metres. y = 0 is the near baseline, y grows toward the far baseline. */
export interface CourtSize {
  sport: Sport;
  widthM: number;
  lengthM: number;
  /** Distance from each baseline to its service line. */
  serviceFromBaselineM: number;
  /** A shot past this distance from the near baseline is on the net side of the service line. */
  netSideM: number;
}

export interface CourtSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: "line" | "net" | "glass" | "mesh" | "door";
}

export interface CourtPost {
  x: number;
  y: number;
}

export const PADEL_SIZE: CourtSize = {
  sport: "padel",
  widthM: 10,
  lengthM: 20,
  serviceFromBaselineM: 10 - 6.95,
  netSideM: 10 - 6.95,
};

export const TENNIS_SIZE: CourtSize = {
  sport: "tennis",
  widthM: 10.97,
  lengthM: 23.77,
  serviceFromBaselineM: 23.77 / 2 - 6.4,
  netSideM: 23.77 / 2 - 6.4,
};

export function courtSize(sport: Sport): CourtSize {
  return sport === "tennis" ? TENNIS_SIZE : PADEL_SIZE;
}

/** Regulation lines, walls and net posts. Coordinates are metres on the playing surface. */
export function courtSegments(sport: Sport): { lines: CourtSegment[]; posts: CourtPost[] } {
  return sport === "tennis" ? tennisSegments() : padelSegments();
}

function padelSegments(): { lines: CourtSegment[]; posts: CourtPost[] } {
  const width = 10;
  const length = 20;
  const net = 10;
  const service = 10 - 6.95;
  const farService = length - service;
  const overhang = 0.2;
  const glass = 4;
  const wall = 0.42;
  const lines: CourtSegment[] = [
    { x1: 0, y1: 0, x2: width, y2: 0, kind: "line" },
    { x1: width, y1: 0, x2: width, y2: length, kind: "line" },
    { x1: width, y1: length, x2: 0, y2: length, kind: "line" },
    { x1: 0, y1: length, x2: 0, y2: 0, kind: "line" },
    { x1: 0, y1: service, x2: width, y2: service, kind: "line" },
    { x1: 0, y1: farService, x2: width, y2: farService, kind: "line" },
    { x1: width / 2, y1: service - overhang, x2: width / 2, y2: net, kind: "line" },
    { x1: width / 2, y1: net, x2: width / 2, y2: farService + overhang, kind: "line" },
    { x1: 0, y1: net, x2: width, y2: net, kind: "net" },
    { x1: 0, y1: -wall, x2: width, y2: -wall, kind: "glass" },
    { x1: 0, y1: length + wall, x2: width, y2: length + wall, kind: "glass" },
    { x1: -wall, y1: 0, x2: -wall, y2: glass, kind: "glass" },
    { x1: width + wall, y1: 0, x2: width + wall, y2: glass, kind: "glass" },
    { x1: -wall, y1: length - glass, x2: -wall, y2: length, kind: "glass" },
    { x1: width + wall, y1: length - glass, x2: width + wall, y2: length, kind: "glass" },
  ];
  for (const side of [-wall, width + wall]) {
    lines.push({ x1: side, y1: glass, x2: side, y2: 7.2, kind: "mesh" });
    lines.push({ x1: side, y1: 7.2, x2: side, y2: 8.2, kind: "door" });
    lines.push({ x1: side, y1: 8.2, x2: side, y2: 11.8, kind: "mesh" });
    lines.push({ x1: side, y1: 11.8, x2: side, y2: 12.8, kind: "door" });
    lines.push({ x1: side, y1: 12.8, x2: side, y2: length - glass, kind: "mesh" });
  }
  return {
    lines,
    posts: [
      { x: -0.28, y: net },
      { x: width + 0.28, y: net },
    ],
  };
}

function tennisSegments(): { lines: CourtSegment[]; posts: CourtPost[] } {
  const width = 10.97;
  const length = 23.77;
  const net = length / 2;
  const alley = (width - 8.23) / 2;
  const service = net - 6.4;
  const farService = net + 6.4;
  const center = width / 2;
  const mark = 0.1;
  const lines: CourtSegment[] = [
    { x1: 0, y1: 0, x2: width, y2: 0, kind: "line" },
    { x1: width, y1: 0, x2: width, y2: length, kind: "line" },
    { x1: width, y1: length, x2: 0, y2: length, kind: "line" },
    { x1: 0, y1: length, x2: 0, y2: 0, kind: "line" },
    { x1: alley, y1: 0, x2: alley, y2: length, kind: "line" },
    { x1: width - alley, y1: 0, x2: width - alley, y2: length, kind: "line" },
    { x1: alley, y1: service, x2: width - alley, y2: service, kind: "line" },
    { x1: alley, y1: farService, x2: width - alley, y2: farService, kind: "line" },
    { x1: center, y1: service, x2: center, y2: farService, kind: "line" },
    { x1: center, y1: 0, x2: center, y2: mark, kind: "line" },
    { x1: center, y1: length, x2: center, y2: length - mark, kind: "line" },
    { x1: 0, y1: net, x2: width, y2: net, kind: "net" },
  ];
  return {
    lines,
    posts: [
      { x: -0.28, y: net },
      { x: width + 0.28, y: net },
    ],
  };
}

export function normToMeters(sport: Sport, x: number, y: number): { x: number; y: number } {
  const size = courtSize(sport);
  return { x: x * size.widthM, y: y * size.lengthM };
}
