import { shotLabel } from "./i18n";
import type { PointLine } from "./pointStats";
import type { ShotType } from "./types";

export interface CoachClip {
  t0: number;
  t1: number;
}

export interface CoachNote {
  title: string;
  t: number | null;
}

function stamp(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

/** A text sheet a coach can open. It lists times, not the video file. */
export function coachSheet(input: {
  player: string;
  sport: string;
  date: string;
  lines: PointLine[];
  clips: CoachClip[];
  notes: CoachNote[];
}): string {
  const known = input.lines.filter((line) => line.winner !== "unknown" && line.confidence >= 0.5);
  const open = input.lines.length - known.length;
  const rows = input.lines.map((line) => {
    const who = line.winner === "ours" ? "vostro" : line.winner === "theirs" ? "loro" : "da verificare";
    const how = line.how === "winner" ? "vincente" : line.how === "forced_error" ? "errore forzato" : line.how === "unforced_error" ? "errore gratuito" : "esito non visto";
    const shot = line.shot ? shotLabel[line.shot as ShotType] : "colpo non nominato";
    return `${line.number}. ${stamp(line.t)} ${who}, ${how}, ${shot}`;
  });
  const clips = input.clips.map((clip, index) => `${index + 1}. ${stamp(clip.t0)}–${stamp(clip.t1)}`);
  const notes = input.notes.map((note) => `- ${note.title}${note.t == null ? "" : ` (${stamp(note.t)})`}`);
  return [
    `Scheda ${input.player}`,
    `${input.sport} · ${input.date}`,
    "Il video resta sul telefono. Qui ci sono solo i tempi.",
    "",
    `Punti letti: ${known.length}. Da verificare: ${open}.`,
    ...rows,
    "",
    "Clip",
    ...(clips.length ? clips : ["Nessuna clip segnata."]),
    "",
    "Note",
    ...(notes.length ? notes : ["Nessuna nota automatica."]),
    "",
  ].join("\n");
}
