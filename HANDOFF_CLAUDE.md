# Handoff Fondocampo

App italiana, mobile, per schede di padel e tennis. I video dell'utente restano sul telefono. La home parte vuota: si carica un video proprio. Dove non c'è un modello, gli esiti non si inventano.

Branch di lavoro: `cursor/fondocampo-padel-tennis-7196`.

## Stato

- Barra: Home, Analizza, Profilo. Giocatori e Confronta restano i link sotto le schede.
- Home: illustrazione del campo, il pulsante Analizza un video e, se non ci sono schede tue, la riga «Carica la tua partita per iniziare». Nessuna scheda di esempio in elenco.
- Analizza, dopo l'email, è tre tocchi: Carica video, tocca te stesso nel fotogramma, Analizza. Padel è già selezionato. Non c'è «Prova con l'esempio».
- Accesso email: con `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase, piano gratuito) parte il link. Senza quelle variabili il pulsante lo dice e non finge l'invio. «Continua su questo telefono» salva nome e email solo su quel dispositivo, piano Gratis, senza badge Fondatore.
- Profilo: storico, piano Gratis (2 partite al mese, tre tocchi) o Premium. Prezzi scritti: €4,99/mese, €39/anno, €2,99 a partita. Nessun piano settimanale. «Simula Premium» accende solo il flag su questo telefono: niente pagamento.
- Sei tu?: sotto i numeri c'è la confidenza. Sotto il 50% si corregge con un tocco (colpo mio o suo, dentro o fuori, punto mio o suo) e i totali si ricalcolano.
- Regola Premier Padel: vince chi manda una palla che l'avversario non tocca con la racchetta (por tres, por quattro, volée irraggiungibile, drop a due rimbalzi). Se la tocca e la sbaglia, è errore forzato sotto pressione, altrimenti gratuito (anche il doppio fallo). Il vetro dopo un rimbalzo valido è ancora in gioco; il vetro diretto, senza rimbalzo, è fuori.
- In caricamento si sceglie Partita o Allenamento. L'allenamento usa la stessa analisi, senza punteggio: colpi, % dentro, errori per tipo, serie. Si può cambiare tipo dalla scheda.
- Niente livello né classifica. Premium è: partite senza limite, esiti letti dal video con la confidenza in vista, clip, reel senza segno, PDF. Gratis: 2 partite al mese e il reel con il segno. Gli esiti sotto il 50% restano «da verificare».
- Esito automatico: dopo l'ultimo colpo si guarda la palla (esce, rete, rimbalzo dentro, nessuno risponde). Sul telefono, senza le linee del campo, la confidenza resta sotto il 50%. Il confronto con altre app è in `docs/competitor_analysis.md`.
- Inquadratura: prima di analizzare, se il fondo del campo non entra nel fotogramma, un avviso dice che si perdono i giocatori in fondo.
- Playback: «Senza pause» sul video e «Partita senza pause» nelle clip fanno correre la partita senza fermarla a ogni clip.
- Fondatore: `functions/api/founder.js` (Cloudflare Pages, POST) usa `SUPABASE_URL` e `SUPABASE_SECRET_KEY`, mai nel client. Il client chiama `/api/founder` e, se non risponde, torna alla tabella `fondocampo_signups`.
- Accuratezza: `npm run eval:accuracy` in `apps/web` è sintetica. Con i quattro angoli del campo un finale netto (almeno 40 cm dalla linea, o un vetro chiaro) può superare il 50% di confidenza; vicino alla linea no. Le fonti sono in `docs/outcome_research.md`. La prova sul video GPADEL (14:34–16:06, maglia verde, 5 punti) aveva contato 8 punti e un vincente a ogni scambio. Ora un vincente senza contatto visto resta «da verificare», la palla si legge a 640 px e 10 fps solo intorno ai colpi, i due compagni si separano, e i rimbalzi prima del servizio non sono colpi. Il filmato YouTube iu3VNoef-nA non è stato scaricato: da questa macchina YouTube chiede il login. L'anteprima pubblica è un fondo campo, non un laterale. Le prove della versione avanzata sono sintetiche. Il colpo si nomina da posizione e braccio alto (bandeja e víbora restano sotto il 50%). Ogni punto dice chi chiude e con cosa, oppure resta da verificare. La vista dall'alto muove i quattro pallini sui colpi già letti, con il fantasma della posizione di base. L'intensità confronta le due metà e il finale. L'allenamento confronta la sessione precedente. Il consiglio sul rovescio sotto pressione apre il tempo del colpo. La scheda maestro è un testo con i tempi, senza il video.
- Host stabile non attivo: questo ambiente non ha un account Cloudflare né il permesso di accendere GitHub Pages. Servono `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` (Cloudflare Pages, piano gratuito). L'analisi e il reel girano nel browser; l'host serve solo i file statici. L'anteprima pubblica resta il tunnel temporaneo.
- Segna un colpo parte già su dritto, errore e fondo: un tocco basta, si cambia solo se serve.
- Intensità: colonne alte 48 px sulla barra del video. Il valore è lo scambio, non il movimento generico: un punto è una serie di colpi sentiti nell'audio mentre il campo largo è inquadrato. Contano durata, numero di colpi e movimento dentro il campo. Pause, stacchi e sigla sono colonne basse grigie. Scheda `m-navarro-match`, diretta Lisboa 62 min (`lisboa-full.mp4`, fuori dal git, Dailymotion x273mqn). La palla non è tracciata e la corsa non è in metri. Controllo a occhio: 5 picchi su 5 sono punti in gioco, 5 tratti bassi su 5 sono campo vuoto o un'altra inquadratura.
- Fisica: l'utente tocca i 4 angoli (campo 20×10 m, rete 0,88 m di riferimento) e il giocatore. Distanza, velocità, scatti, passi e salti sono STIME calcolate sul video; se il tracking non regge restano vuote. Sotto il video c'è la barra di intensità del movimento. Prova sul set Navarro, primi 20 secondi: 10,3 m, 10,1 km/h, 0 scatti, affidabilità 38%; i salti non sono stati mostrati. Sulla clip Galán (camera che cambia) il giocatore si perde e i numeri restano vuoti. Il calcolo salta nel video: il server statico deve rispondere ai Range, altrimenti il browser non può spostare il playhead.
- Clip: inizio/fine, rivedi, elimina, e il calcolo fisico può usare solo le clip segnate «In analisi».
- Un errore apre il punto intero (rally), non solo i secondi intorno all'impatto.
- Export: PDF dalla stampa del telefono, immagine condivisibile con i numeri tattici e, se ci sono, quelli fisici.
- Reel 9:16: dal tratto di scambi più intenso, con la barra che si riempie. Piano Gratis: segno «Fondocampo». Premium: il nome, senza segno. Il file esce dal telefono (webm). Un reel al mese sul piano Gratis.
- Scheda: video, timeline dei colpi, segno manuale (tipo, esito, zona, pressione, inizio/fine), totali, indice 0–100 solo con almeno 4 colpi classificati, grafici per tipo, mini-campo per zona, tre priorità con esercizio, clip.
- Le schede dimostrative di Galán e gli altri esempi non compaiono in home né tra i giocatori. Non c'è il pulsante «Prova con l'esempio» e non ci sono etichette ESEMPIO.
- `m-navarro-match` resta apribile solo con il link diretto `/partita/?id=m-navarro-match` (diretta Lisboa 62 min, video fuori dal git). Non è in elenco.
- L'indice e le percentuali restano vuoti se i colpi non bastano.
- Condivisione: link della scheda, oppure immagine PNG (share del telefono, altrimenti download).
- Anteprima pubblica: server statico sulla porta 8765 e tunnel Cloudflare temporaneo. Non ha garanzia di durata.

## Avvio in locale

Solo l'interfaccia, senza API:

```bash
cd apps/web
npm install
npm test
npm run dev
```

Apri http://localhost:3000. La scheda Galán in dev cerca `/demo/galan-prova.mp4`: se il file non c'è in `apps/web/public/demo/`, il video non parte. Gli altri esempi usano i clip Mixkit già nel repository.

Export statico:

```bash
cd apps/web
NEXT_PUBLIC_BASE_PATH= npm run build
python3 -m http.server 8765 --directory out
```

`NEXT_PUBLIC_BASE_PATH` vuoto serve l'app sulla radice. Per GitHub Pages il path è `/Padel-analyst`.

La pipeline Python (`apps/api`, `docker compose`) è opzionale. Non serve per la scheda nel browser.

## Struttura

- `apps/web/src/app` — pagine: home, partita, profilo, giocatori, confronto, analisi, condividi.
- `apps/web/src/components/UploadFlow.tsx` — carica / esempio / scelta giocatore.
- `apps/web/src/components/report` — video, timeline, tag, grafici, clip, mappa.
- `apps/web/src/lib/analyst.ts` — zona, tipo, indice, priorità, confronto tra schede.
- `apps/web/src/lib/examples.ts` — schede ESEMPIO.
- `apps/web/src/lib/galan-errori.ts` — il colpo segnato a mano.
- `apps/web/src/lib/stats.ts` — totali e game regalati.
- `apps/web/public/hero-padel.jpg` — illustrazione della home.
- `apps/web/public/demo` — video di prova. `galan-prova.mp4` non è nel git.

## Per sbloccare host e email

Servono account di Pary, piano gratuito. Senza questi valori l'app resta sul tunnel temporaneo e l'email non viene confermata.

- Cloudflare Pages: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. In alternativa, GitHub Pages sul repository pubblico (serve il permesso di amministrazione: questo token non ce l'ha).
- Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Tabella `fondocampo_signups` con `id` identity e `email` univoca, insert e select per l'utente autenticato sulla propria email. L'`id` è l'ordine: i primi 100 diventano Fondatore.

## Prossimi passi

- Modello vero per rete, fuori e tipo di colpo. Fino ad allora il segno resta manuale.
- Tunnel con nome, se l'anteprima deve restare accesa.
- Accendere GitHub Pages (Build: GitHub Actions) se si vuole l'URL del repository.
- Non committare il video di terzi né segreti.
