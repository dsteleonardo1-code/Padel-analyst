import { afterEach, describe, expect, it } from "vitest";
import {
  applySignupIndex,
  canAnalyse,
  canExportReel,
  continueOnDevice,
  FOUNDER_LIMIT,
  loadAccount,
  priceLine,
  recordAnalysis,
  recordReel,
  requestMagicLink,
  signOut,
  supabaseConfigured,
} from "./account";

const mem = new Map<string, string>();

afterEach(() => {
  mem.clear();
  signOut();
});

function installStorage() {
  const store = {
    getItem: (key: string) => (mem.has(key) ? mem.get(key)! : null),
    setItem: (key: string, value: string) => {
      mem.set(key, value);
    },
    removeItem: (key: string) => {
      mem.delete(key);
    },
  };
  Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
}

describe("account", () => {
  it("keeps a device sign-in on the free plan", () => {
    installStorage();
    const account = continueOnDevice("  Pary@Esempio.it ", "Pary");
    expect(account.email).toBe("pary@esempio.it");
    expect(account.name).toBe("Pary");
    expect(account.plan).toBe("free");
    expect(account.founder).toBe(false);
    expect(account.auth).toBe("device");
    expect(loadAccount()?.email).toBe("pary@esempio.it");
  });

  it("rejects a broken email", () => {
    installStorage();
    expect(() => continueOnDevice("pary", "Pary")).toThrow(/non valida/);
  });

  it("stops the free plan after two analyses and one reel", () => {
    installStorage();
    let account = continueOnDevice("pary@esempio.it", "Pary");
    expect(canAnalyse(account)).toBe(true);
    account = recordAnalysis(account);
    account = recordAnalysis(account);
    expect(canAnalyse(account)).toBe(false);
    expect(canExportReel(account)).toBe(true);
    account = recordReel(account);
    expect(canExportReel(account)).toBe(false);
  });

  it("leaves premium uncapped and marks the first hundred as founders", () => {
    installStorage();
    const free = continueOnDevice("pary@esempio.it", "Pary");
    const founder = applySignupIndex(free, 1);
    expect(founder.founder).toBe(true);
    expect(founder.plan).toBe("premium");
    expect(canAnalyse(recordAnalysis(recordAnalysis(founder)))).toBe(true);
    const later = applySignupIndex(free, FOUNDER_LIMIT + 1);
    expect(later.founder).toBe(false);
    expect(later.plan).toBe("free");
    expect(applySignupIndex(free, null).plan).toBe("free");
  });

  it("does not pretend a magic link was sent without Supabase", async () => {
    expect(supabaseConfigured()).toBe(false);
    await expect(requestMagicLink("pary@esempio.it")).resolves.toBe("missing");
  });

  it("states the future price without a checkout", () => {
    expect(priceLine()).toContain("€4,99/mese");
    expect(priceLine()).toContain("€39/anno");
  });
});
