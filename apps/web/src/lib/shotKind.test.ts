import { describe, expect, it } from "vitest";
import { classifyHeuristic } from "./analyze";
import { recognizeShot } from "./shotKind";

describe("shot names", () => {
  it("names the padel shots the phone can actually tell apart", () => {
    expect(recognizeShot({ sport: "padel", hand: "right", depth: 0.2, playerX: 0.4, ballX: 0.45, overhead: false, atGlass: false, indexInRally: 0 }).type).toBe("serve");
    expect(recognizeShot({ sport: "padel", hand: "right", depth: 0.2, playerX: 0.4, ballX: 0.55, overhead: false, atGlass: false, indexInRally: 3 }).type).toBe("forehand");
    expect(recognizeShot({ sport: "padel", hand: "right", depth: 0.2, playerX: 0.6, ballX: 0.4, overhead: false, atGlass: false, indexInRally: 3 }).type).toBe("backhand");
    expect(recognizeShot({ sport: "padel", hand: "right", depth: 0.75, playerX: 0.4, ballX: 0.5, overhead: false, atGlass: false, indexInRally: 4 }).type).toBe("forehand_volley");
    expect(recognizeShot({ sport: "padel", hand: "right", depth: 0.7, playerX: 0.5, ballX: 0.5, overhead: true, atGlass: false, indexInRally: 4 }).type).toBe("smash");
    const bandeja = recognizeShot({ sport: "padel", hand: "right", depth: 0.5, playerX: 0.5, ballX: 0.52, overhead: true, atGlass: false, indexInRally: 4 });
    expect(bandeja.type).toBe("bandeja");
    expect(bandeja.confidence).toBeLessThan(0.5);
    const vibora = recognizeShot({ sport: "padel", hand: "right", depth: 0.5, playerX: 0.35, ballX: 0.62, overhead: true, atGlass: false, indexInRally: 4 });
    expect(vibora.type).toBe("vibora");
    expect(recognizeShot({ sport: "padel", hand: "right", depth: 0.08, playerX: 0.4, ballX: 0.3, overhead: false, atGlass: true, indexInRally: 5 }).type).toBe("bajada");
  });

  it("keeps tennis on its own shot list", () => {
    expect(recognizeShot({ sport: "tennis", hand: "left", depth: 0.15, playerX: 0.3, ballX: 0.5, overhead: false, atGlass: true, indexInRally: 2 }).type).toBe("backhand");
    expect(recognizeShot({ sport: "tennis", hand: "right", depth: 0.8, playerX: 0.5, ballX: 0.4, overhead: true, atGlass: false, indexInRally: 3 }).type).toBe("smash");
    expect(recognizeShot({ sport: "tennis", hand: "right", depth: 0.2, playerX: 0.5, ballX: 0.5, overhead: false, atGlass: false, indexInRally: 0 }).type).toBe("serve");
    expect(recognizeShot({ sport: "tennis", hand: "right", depth: 0.7, playerX: 0.6, ballX: 0.45, overhead: false, atGlass: false, indexInRally: 2 }).type).toBe("backhand_volley");
  });

  it("does not call a far player a smash just because they are high in the frame", () => {
    const guess = classifyHeuristic({
      sport: "padel",
      hand: "right",
      indexInRally: 4,
      imageX: 0.5,
      imageY: 0.2,
      ballX: 0.5,
      ballY: 0.25,
      heightProxy: 0.9,
      courtVisible: true,
      overhead: false,
    });
    expect(guess.type).not.toBe("smash");
    expect(guess.outcome).toBe("unclassified");
  });
});
