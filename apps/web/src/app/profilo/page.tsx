"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmailSignIn } from "@/components/EmailSignIn";
import { LevelCard } from "@/components/LevelCard";
import { TrendCharts } from "@/components/TrendCharts";
import { useAccount } from "@/components/useAccount";
import { useStore } from "@/components/Store";
import {
  FOUNDER_LIMIT,
  FREE_ANALYSES_PER_MONTH,
  FREE_REELS_PER_MONTH,
  mockPremium,
  priceLine,
  saveAccount,
  signOut,
} from "@/lib/account";
import { buildLevel } from "@/lib/level";
import { Banner, Button, Fold, TextField } from "@/components/ui";
import { formatDate, uid } from "@/lib/format";
import { it } from "@/lib/i18n";
import { previousSheet, sheetDelta, summarizeMatch } from "@/lib/analyst";
import { gifted, isOnProfile, playerShots, summarize } from "@/lib/stats";
import type { Match, Shot } from "@/lib/types";

export default function ProfilePage() {
  const { state, setProfile, setApiBaseUrl } = useStore();
  const { account, ready: accountReady } = useAccount();
  const [name, setName] = useState(state.profile?.name ?? "");
  const [email, setEmail] = useState(state.profile?.email ?? "");
  const [api, setApi] = useState(state.apiBaseUrl);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!account) return;
    setName(account.name);
    setEmail(account.email);
  }, [account]);
  const saved = state.matches.filter(isOnProfile).sort((a, b) => a.date.localeCompare(b.date));
  const level = buildLevel(saved, state.shots);
  const rows = saved.map((match) => {
    const summary = summarize(playerShots(state.shots, match.focusPlayerId, match.id));
    return { match, summary, label: formatDate(match.date).slice(0, 5) };
  });

  return (
    <div className="space-y-4 py-4">
      <header>
        <h1 className="font-display text-4xl font-extrabold leading-none">{account?.name || state.profile?.name || "Il mio profilo"}</h1>
        <p className="mt-1 text-sm text-mute">Storico delle schede salvate su questo telefono.</p>
        <p className="mt-2 text-sm text-sand">{priceLine()}</p>
      </header>

      {accountReady && !account && <EmailSignIn />}
      {account && (
        <section className="surface space-y-2 px-4 py-4">
          <p className="text-sm text-sand">{account.email}</p>
          <p className="text-sm text-mute">
            {account.auth === "magic"
              ? "Email confermata."
              : "Accesso su questo telefono. Il link email parte solo con Supabase collegato."}
          </p>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              signOut();
              setNote("Uscita eseguita.");
            }}
          >
            Esci
          </Button>
        </section>
      )}
      {account && (
        <section className="surface space-y-3 px-4 py-4" data-testid="piano">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-2xl font-extrabold">{account.plan === "premium" ? "Premium" : "Gratis"}</p>
            {account.founder && <span className="rounded-full bg-lime px-3 py-1 text-xs font-bold text-ink">Fondatore</span>}
          </div>
          <p className="text-sm text-sand">
            {account.plan === "premium"
              ? "Analisi e reel senza limite mensile."
              : `Analisi ${account.analyses.count} di ${FREE_ANALYSES_PER_MONTH} questo mese. Reel ${account.reels.count} di ${FREE_REELS_PER_MONTH} questo mese.`}
          </p>
          <p className="text-sm text-sand">{priceLine()}</p>
          {account.plan === "free" && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                mockPremium(account);
                setNote("Premium simulato su questo telefono. Nessun addebito.");
              }}
            >
              Simula Premium
            </Button>
          )}
          <p className="text-xs text-mute">
            {account.founder
              ? `Badge Fondatore: sei tra i primi ${FOUNDER_LIMIT}. Premium è gratis. Il prezzo è solo un'informazione.`
              : `Badge Fondatore per i primi ${FOUNDER_LIMIT} accessi con email confermata: per loro Premium è gratis. ${
                  account.auth === "magic" ? "Questa email è confermata." : "Su questo telefono l'email non è confermata, il piano resta Gratis."
                }`}
          </p>
        </section>
      )}

      <LevelCard view={level} premium={account?.plan === "premium"} name={account?.name || state.profile?.name || "Giocatore"} />

      {rows.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-pine px-4 py-8 text-center text-sm text-mute">Nessuna scheda salvata.</p>
      ) : (
        <>
          <h2 className="font-display text-2xl font-extrabold">Storico</h2>
          <TrendCharts
            rows={rows.map((row) => ({
              label: row.label,
              free: row.summary.unforced,
              errors: row.summary.forced,
              winners: row.summary.winners,
              games: gifted(row.summary.unforced, row.summary.forced).games,
            }))}
          />
          <ul className="space-y-2">
            {[...rows].reverse().map((row) => (
              <li key={row.match.id}>
                <Link href={`/partita/?id=${row.match.id}`} className="surface block p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-mute">
                      {state.players.find((player) => player.id === row.match.focusPlayerId)?.name ?? "Giocatore"} · {formatDate(row.match.date)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm">{row.match.score || row.match.place}</p>
                  <p className="mt-1 font-display text-2xl font-bold">
                    {row.summary.unforced} · {row.summary.forced} · {row.summary.winners}
                  </p>
                  <p className="text-xs text-mute">{gifted(row.summary.unforced, row.summary.forced).line}</p>
                  <CompareLine matches={saved} match={row.match} shots={state.shots} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <Fold title="Account">
        <div className="space-y-3">
          <TextField label="Nome" value={name} onChange={setName} />
          <TextField label="Email" value={email} onChange={setEmail} type="email" />
          <Button
            type="button"
            onClick={() => {
              if (name.trim().length < 2) return;
              setProfile({ id: state.profile?.id ?? uid("u"), name: name.trim(), email: email.trim() || account?.email || "io@telefono.local", role: state.profile?.role ?? "player" });
              if (account) {
                const nextEmail = email.trim().toLowerCase();
                saveAccount({ ...account, name: name.trim(), email: nextEmail.includes("@") ? nextEmail : account.email });
              }
              setNote("Nome aggiornato.");
            }}
          >
            Salva nome
          </Button>
          <TextField label="API locale" value={api} onChange={setApi} placeholder="http://192.168.0.10:8000" />
          <Button type="button" variant="ghost" onClick={() => { setApiBaseUrl(api.trim()); setNote("API salvata."); }}>Salva API</Button>
          <p className="text-xs text-mute">{it.installIos}</p>
        </div>
      </Fold>
      {note && <Banner>{note}</Banner>}
    </div>
  );
}

function CompareLine({ matches, match, shots }: { matches: Match[]; match: Match; shots: Shot[] }) {
  const prior = previousSheet(matches, match);
  if (!prior) return null;
  const delta = sheetDelta(summarizeMatch(shots, match.focusPlayerId, match.id), summarizeMatch(shots, prior.focusPlayerId, prior.id));
  const sign = (value: number) => `${value > 0 ? "+" : ""}${value}`;
  return (
    <p className="mt-1 text-xs text-mute">
      vs prima · errori {sign(delta.errors)} · vincenti {sign(delta.winners)}
    </p>
  );
}
