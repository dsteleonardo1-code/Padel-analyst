import { describe, expect, it } from "vitest";
import { callRally, PREMIER_CASES } from "./rallyOutcome";

describe("Premier Padel point", () => {
  it("does not invent a winner when nobody was seen touching the ball", () => {
    const shot = PREMIER_CASES.find((example) => example.name === "Smash por tres");
    const call = callRally([{ ...shot!.input, opponentTouched: null }], "court")[0];
    expect(call.outcome).toBe("unclassified");
    expect(call.note).toContain("Da verificare");
    const unknown = callRally([{ ...shot!.input, opponentTouched: true, ball: "unknown" }], "court")[0];
    expect(unknown.outcome).toBe("unclassified");
    expect(unknown.errorReason).not.toBe("long");
    const hidden = callRally([shot!.input], "image")[0];
    expect(hidden.outcome).toBe("unclassified");
    expect(hidden.note).toContain("quattro angoli");
    expect(call.confidence).toBeLessThan(0.5);
  });

  it("matches every official example", () => {
    for (const example of PREMIER_CASES) {
      const call = callRally([example.input], "court")[0];
      expect(call.outcome, example.name).toBe(example.truth);
    }
  });

  it("keeps a direct glass out and a glass after the bounce in play", () => {
    const direct = PREMIER_CASES.find((example) => example.name === "Volée sul vetro di fondo");
    const after = PREMIER_CASES.find((example) => example.name === "Vetro dopo il rimbalzo");
    expect(callRally([direct!.input])[0].note).toContain("gratuito");
    expect(callRally([after!.input])[0].note).toContain("ancora in gioco");
    expect(callRally([PREMIER_CASES.find((example) => example.name === "Doppio fallo")!.input])[0].errorReason).toBe("double_fault");
  });
});