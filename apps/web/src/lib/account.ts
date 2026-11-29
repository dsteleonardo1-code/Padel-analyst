export const FOUNDER_LIMIT = 100;
export const FREE_ANALYSES_PER_MONTH = 2;
export const FREE_REELS_PER_MONTH = 1;
export const PRICE_MONTH_EUR = 4.99;
export const PRICE_YEAR_EUR = 39;
export const PRICE_MATCH_EUR = 2.99;

export const SUPABASE_URL_ENV = "NEXT_PUBLIC_SUPABASE_URL";
export const SUPABASE_ANON_ENV = "NEXT_PUBLIC_SUPABASE_ANON_KEY";
export const ACCOUNT_EVENT = "fondocampo-account";

const KEY = "fondocampo-account-v1";

export type Plan = "free" | "premium";
export type AuthMode = "device" | "magic";

export interface Account {
  email: string;
  name: string;
  createdAt: string;
  plan: Plan;
  founder: boolean;
  /** Ordine di iscrizione confermato. Resta vuoto finché il conteggio condiviso non risponde. */
  signupIndex: number | null;
  auth: AuthMode;
  analyses: { month: string; count: number };
  reels: { month: string; count: number };
}

export function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function priceLine(): string {
  const month = PRICE_MONTH_EUR.toFixed(2).replace(".", ",");
  const match = PRICE_MATCH_EUR.toFixed(2).replace(".", ",");
  return `Premium: €${month}/mese, €${PRICE_YEAR_EUR}/anno, oppure €${match} a partita. Nessun piano settimanale. Pagamento non attivo.`;
}

/** Local flag only. Nothing is charged. */
export function mockPremium(account: Account): Account {
  const next = { ...account, plan: "premium" as const };
  saveAccount(next);
  return next;
}

export function normalizeEmail(email: string): string {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error("Email non valida.");
  return clean;
}

function monthKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function emit(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ACCOUNT_EVENT));
}

function blank(email: string, name: string, auth: AuthMode): Account {
  const month = monthKey();
  return {
    email,
    name: name.trim() || email.split("@")[0] || "Giocatore",
    createdAt: new Date().toISOString(),
    plan: "free",
    founder: false,
    signupIndex: null,
    auth,
    analyses: { month, count: 0 },
    reels: { month, count: 0 },
  };
}

export function loadAccount(): Account | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const account = JSON.parse(raw) as Account;
    if (!account.email?.includes("@")) return null;
    const month = monthKey();
    let changed = false;
    if (account.analyses?.month !== month) {
      account.analyses = { month, count: 0 };
      changed = true;
    }
    if (account.reels?.month !== month) {
      account.reels = { month, count: 0 };
      changed = true;
    }
    if (changed) localStorage.setItem(KEY, JSON.stringify(account));
    return account;
  } catch {
    return null;
  }
}

export function saveAccount(account: Account): void {
  localStorage.setItem(KEY, JSON.stringify(account));
  emit();
}

export function signOut(): void {
  if (typeof localStorage === "undefined") return;
  localStorage.removeItem(KEY);
  emit();
}

/** Sessione solo su questo telefono. Non è un link email. */
export function continueOnDevice(email: string, name: string): Account {
  const clean = normalizeEmail(email);
  const existing = loadAccount();
  if (existing && existing.email === clean) {
    const next = { ...existing, name: name.trim() || existing.name };
    saveAccount(next);
    return next;
  }
  const account = blank(clean, name, "device");
  saveAccount(account);
  return account;
}

export function canAnalyse(account: Account | null): boolean {
  if (!account) return false;
  if (account.plan === "premium") return true;
  return account.analyses.count < FREE_ANALYSES_PER_MONTH;
}

export function canExportReel(account: Account | null): boolean {
  if (!account) return false;
  if (account.plan === "premium") return true;
  return account.reels.count < FREE_REELS_PER_MONTH;
}

export function recordAnalysis(account: Account): Account {
  const next = { ...account, analyses: { ...account.analyses, count: account.analyses.count + 1 } };
  saveAccount(next);
  return next;
}

export function recordReel(account: Account): Account {
  const next = { ...account, reels: { ...account.reels, count: account.reels.count + 1 } };
  saveAccount(next);
  return next;
}

export function applySignupIndex(account: Account, index: number | null): Account {
  if (index == null) return account;
  const founder = index > 0 && index <= FOUNDER_LIMIT;
  return { ...account, signupIndex: index, founder, plan: founder ? "premium" : "free", auth: "magic" };
}

/** Chiede il link email. Senza le variabili non finge di averlo inviato. */
export async function requestMagicLink(email: string): Promise<"sent" | "missing" | "failed"> {
  const clean = normalizeEmail(email);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return "missing";
  const redirect =
    typeof window === "undefined"
      ? ""
      : `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/profilo/`;
  const response = await fetch(`${url}/auth/v1/otp?redirect_to=${encodeURIComponent(redirect)}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: clean, create_user: true }),
  });
  return response.ok ? "sent" : "failed";
}

/** Se l'utente torna dal link, legge il token nell'URL e prova il conteggio Fondatore. */
export async function absorbMagicReturn(): Promise<Account | null> {
  if (typeof window === "undefined") return loadAccount();
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const access = hash.get("access_token");
  if (!access) return loadAccount();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return loadAccount();
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${access}` },
  });
  if (!response.ok) return loadAccount();
  const user = (await response.json()) as { email?: string };
  if (!user.email?.includes("@")) return loadAccount();
  const email = user.email.trim().toLowerCase();
  const index = await claimSignupIndex(access, email);
  const existing = loadAccount();
  const base = existing && existing.email === email ? { ...existing, auth: "magic" as const } : blank(email, email.split("@")[0] || "Giocatore", "magic");
  const next = applySignupIndex(base, index);
  saveAccount(next);
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  return next;
}

async function claimFromFounderFunction(accessToken: string): Promise<number | null> {
  if (!accessToken || typeof fetch !== "function") return null;
  const path = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/api/founder`;
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { index?: unknown };
    return typeof body.index === "number" && Number.isFinite(body.index) ? body.index : null;
  } catch {
    return null;
  }
}

async function claimSignupIndex(accessToken: string, email: string): Promise<number | null> {
  const fromFunction = await claimFromFounderFunction(accessToken);
  if (typeof fromFunction === "number") return fromFunction;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const headers = {
    apikey: key,
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
    Prefer: "return=representation,resolution=merge-duplicates",
  };
  await fetch(`${url}/rest/v1/fondocampo_signups?on_conflict=email`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email }),
  }).catch(() => undefined);
  const read = await fetch(`${url}/rest/v1/fondocampo_signups?email=eq.${encodeURIComponent(email)}&select=id`, {
    headers: { apikey: key, Authorization: `Bearer ${accessToken}` },
  }).catch(() => null);
  if (!read?.ok) return null;
  const rows = (await read.json()) as Array<{ id?: number }>;
  return typeof rows[0]?.id === "number" ? rows[0].id : null;
}
