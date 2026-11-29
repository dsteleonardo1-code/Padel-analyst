"use client";

import { useState } from "react";
import {
  continueOnDevice,
  requestMagicLink,
  supabaseConfigured,
  SUPABASE_ANON_ENV,
  SUPABASE_URL_ENV,
} from "@/lib/account";
import { Button } from "./ui";

export function EmailSignIn() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const configured = supabaseConfigured();

  async function send() {
    setPending(true);
    setNote("");
    try {
      const result = await requestMagicLink(email);
      if (result === "missing") {
        setNote(`Per il link nell'email serve Supabase, piano gratuito. Variabili: ${SUPABASE_URL_ENV} e ${SUPABASE_ANON_ENV}.`);
      } else if (result === "sent") {
        setNote("Controlla l'email e apri il link. L'accesso si completa quando torni qui.");
      } else {
        setNote("Il servizio non ha accettato l'email. Puoi continuare su questo telefono.");
      }
    } catch (caught) {
      setNote(caught instanceof Error ? caught.message : "Email non valida.");
    } finally {
      setPending(false);
    }
  }

  function local() {
    setNote("");
    try {
      continueOnDevice(email, name);
    } catch (caught) {
      setNote(caught instanceof Error ? caught.message : "Email non valida.");
    }
  }

  return (
    <section className="rise space-y-4">
      <h1 className="font-display text-4xl font-extrabold leading-none">Email</h1>
      <p className="text-sm text-mute">L'accesso serve per le quote e il reel. Nessun pagamento.</p>
      <label className="block text-sm">
        <span className="mb-1 block text-mute">Nome</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Il tuo nome"
          className="min-h-12 w-full rounded-2xl border border-white/10 bg-ink/60 px-3 text-base text-sand"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-mute">Email</span>
        <input
          data-testid="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="nome@email.it"
          className="min-h-12 w-full rounded-2xl border border-white/10 bg-ink/60 px-3 text-base text-sand"
        />
      </label>
      <Button type="button" className="min-h-14 w-full text-base" disabled={pending} onClick={send}>
        {configured ? "Invia il link" : "Invia il link"}
      </Button>
      <button type="button" data-testid="continua-telefono" className="min-h-12 w-full text-sm font-semibold text-lime" onClick={local}>
        Continua su questo telefono
      </button>
      <p className="text-xs text-mute">
        {configured
          ? "Il link arriva nell'email. «Continua su questo telefono» non conferma l'indirizzo."
          : `Senza ${SUPABASE_URL_ENV} e ${SUPABASE_ANON_ENV} il link non parte. «Continua su questo telefono» resta solo su questo dispositivo.`}
      </p>
      {note && <p className="text-sm text-sand">{note}</p>}
    </section>
  );
}
