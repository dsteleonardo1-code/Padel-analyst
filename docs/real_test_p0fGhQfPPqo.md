# Prova sul video di Pary

URL: https://www.youtube.com/watch?v=p0fGhQfPPqo

Titolo pubblico: «Open GPADEL Bruino/Rivalta by Banca D’Asti - Tab 3a - Vieni/Prestia vs Distefano/Cepparano». Canale GPADEL. Diretta di circa un mese fa, 379 visualizzazioni al momento del controllo. Descrizione: video con tabellone creato con SportCam.

Il video e i fotogrammi non sono nel repository.

## Cosa non è stato possibile fare

Da questa macchina YouTube risponde «Sign in to confirm you're not a bot» sia a yt-dlp (anche con impersonazione del browser e runtime Deno) sia a Chrome. Il player non parte: durata assente, nessuna sorgente video. Le API pubbliche Invidious e Piped provate non hanno restituito il file.

Senza i fotogrammi non ho potuto:

- scegliere un tratto di 10–15 minuti di gioco
- indicare la maglia verde nel flusso «Sei tu?»
- mettere i quattro angoli del campo
- far girare la pipeline
- etichettare a mano chi ha toccato per ultimo e come è finito il punto

Non invento conteggi né percentuali di errore.

## Cosa si vede solo dalla copertina

La copertina non è il gioco. È un cartello del torneo (18–25 ottobre, doppio maschile, 3ª fascia, primo turno, Campo 1, ore 18:30) con una foto dei quattro e un risultato scritto:

| Coppia | Maglie nella foto | 1° set | 2° set |
| --- | --- | --- | --- |
| Vieni/Prestia | due maglie verdi | 6 | 6 |
| Cepparano/Distefano | arancione e nera | 1 | 1 |

La maglia verde, in quella foto, è la coppia Vieni/Prestia. Non so chi dei due sia il giocatore da seguire durante gli scambi, né se in campo indossino ancora il verde. Il 6-6 e 1-1 è il tabellone del cartello, non un conteggio di colpi, vincenti o errori.

## App contro verità

| Metrica | App | Verità a mano | Errore |
| --- | --- | --- | --- |
| Colpi | non misurato | non misurato | — |
| Tipi di colpo | non misurato | non misurato | — |
| Dentro / fuori | non misurato | non misurato | — |
| Vincenti | non misurato | non misurato | — |
| Errori gratuiti | non misurato | non misurato | — |
| Errori forzati | non misurato | non misurato | — |
| Doppi falli | non misurato | non misurato | — |
| Punti chiusi | non misurato | non misurato | — |
| Zone | non misurato | non misurato | — |
| Da verificare | non misurato | non misurato | — |

Prima e dopo una correzione del classificatore: nessun giro sul video, quindi nessuna differenza da riportare.

## Correzioni dopo i numeri dell'altra macchina

Sul tratto 14:34–16:06 la prova esterna ha visto 8 punti contro 5 veri, 29 colpi verdi contro circa 26, e un vincente inventato a ogni scambio. I due compagni non erano separati. Il filmato non è stato rieseguito qui.

Nel codice, da quella prova:

- Senza un contatto visto, il vincente non viene assegnato: resta «da verificare».
- La finestra dopo il colpo è 3,6 s, così i quattro angoli hanno abbastanza palla. Il risultato del campo sostituisce la stima solo se il finale è netto.
- Un campo blu conta come campo.
- La palla non è più ogni macchia a 96×54. Si legge a 640 px, a 10 fotogrammi al secondo intorno al colpo, gialla, rotonda, e solo se la traiettoria continua.
- Il compagno è l'altro giocatore sullo stesso fondo. Il colpo va a chi è più vicino alla palla.
- I rimbalzi prima del servizio non aprono uno scambio.

## Cosa resta debole

Il blocco è l’accesso al filmato, non una soglia del classificatore. Per rifare la prova serve il file (o un tratto) visibile da questa macchina, senza mettere il video nel git. A quel punto si sceglie la maglia verde, si segnano i quattro angoli e si confronta scambio per scambio.
