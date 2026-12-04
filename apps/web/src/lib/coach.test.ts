import { describe, expect, it } from "vitest";
import { coachSheet } from "./coach";
import type { PointLine } from "./pointStats";

const line = (partial: Partial<PointLine>): PointLine => ({
  rallyId: "r",
  number: 1,
  t: 65,
  winner: "ours",
  how: "winner",
  shot: "smash",
  by: "self",
  confidence: 0.8,
  note: "",
  ...partial,
});

describe("coach sheet", () => {
  it("lists the point, the clip times and leaves the video out", () => {
    const text = coachSheet({
      player: "Giulia",
      sport: "Padel",
      date: "2026-03-01",
      lines: [line({}), line({ number: 2, t: 90, winner: "unknown", how: "unknown", shot: null, confidence: 0.3 })],
      clips: [{ t0: 60, t1: 72 }],
      notes: [{ title: "50% rovesci sbagliati sotto pressione", t: 40 }],
    });
    expect(text).toContain("Giulia");
    expect(text).toContain("1:05 vostro, vincente, Smash");
    expect(text).toContain("Da verificare: 1");
    expect(text).toContain("1:00–1:12");
    expect(text).toContain("rovesci sbagliati");
    expect(text).toContain("Il video resta sul telefono");
  });
});
