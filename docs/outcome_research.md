# Esiti dal video: cosa dicono le fonti

Nota del 29 novembre 2026. Non è un video etichettato. Le definizioni sotto sono di statistica, non del punteggio: il regolamento FIP non usa le parole «errore forzato» e «errore gratuito».

## Come si chiude un punto

Il regolamento FIP (testo in vigore dal 1 gennaio 2026) dice quando il punto è perso o la risposta è buona. Non classifica il colpo.

- Dopo un rimbalzo corretto, la palla può toccare vetro o rete metallica e resta in gioco. [FIP, regola 14, lettera c](https://www.padelfip.com/wp-content/uploads/2024/11/FIP-Rules-of-Padel.pdf).
- Se dopo il rimbalzo esce dal campo, il punto può chiudersi (regola 14, lettera d). È il caso dello smash che esce di lato o dal fondo.
- Il secondo rimbalzo a terra prima della risposta fa perdere il punto (regola 13, lettera c).
- La palla che, senza rimbalzo, colpisce il vetro avversario è fuori (regola 13, lettere g e h).

I lavori sulle statistiche del World Padel Tour usano tre etichette, riprese da Sánchez-Alcaraz e colleghi:

- Vincente: colpo diretto. La palla rimbalza bene nell'altro campo e l'avversario non la rimette (secondo rimbalzo, o palla sul corpo prima che esca).
- Errore forzato: errore su un colpo difficile, con una brutta posizione creata dal colpo precedente.
- Errore gratuito: errore con poco difficoltà e con tempo e spazio per giocare.

Fonti: [Performance dynamics in professional padel (PDF)](https://diegomun.es/wp-content/uploads/2024/08/Performance-dynamics-in-professional-padel-winners-forced-errors-and-unforced-IJPAS.pdf), [Analysis and prediction of unforced errors](https://pmc.ncbi.nlm.nih.gov/articles/PMC11474998/). Il secondo cita la definizione WPT: errore gratuito quando la coppia perde il punto senza pressione, in una situazione che doveva controllare.

[Pelota](https://pelota.app/learn/winner-forced-unforced-error/) (5 novembre 2026) riassume la stessa cosa e avvisa che due persone possono non essere d'accordo. Tre domande: c'era tempo, c'era equilibrio, la palla era normale. Tre sì: gratuito. Altrimenti forzato. [Padeli](https://padeli.com/get-started/glossary/forced-error/) dice la stessa cosa e ricorda che un errore forzato non è un vincente: chi sbaglia ha toccato la palla.

[The Padel School](https://thepadelschool.com/resources/padel-tips/how-to-win-a-padel-point) aggiunge che in amatore la maggior parte dei punti nasce da un gratuito, e che si forza l'errore ai piedi, negli angoli o cambiando ritmo.

## Por tres, por cuatro, vetro

[PadelAnywhere](https://padelanywhere.com/learn/padel-smash-por-tres-por-cuatro) descrive i due smash:

- Por tres: rimbalzo vicino al vetro laterale, la palla sale ed esce sopra la rete metallica di lato. Se è troppo centrale resta in gioco sul vetro di fondo.
- Por cuatro: da molto vicino alla rete, palla altissima, esce sopra il fondo (circa 4 metri). Se si è costretti a indietreggiare, l'angolo sparisce e la palla torna dal vetro.

Il corso su YouTube [Remate x3, 6 chiavi](https://www.youtube.com/watch?v=032VPQREE44) insiste sul tempo e sullo spin, non sulla forza: una palla troppo piatta colpisce il vetro e rientra. Non è un video in Creative Commons; è citato solo come spiegazione.

[Coaching the smash](https://padelcoachfundamentals.com/blog/how-to-coach-the-smash-progressions-errors-and-when-to-use-it): lo smash si gioca sulla lob corta, in equilibrio, davanti al palo. Più indietro si usa la bandeja. Contatto tardi o in corsa manda la palla in rete o fuori: è il caso in cui la pressione (o la fretta) rende l'errore forzato, non un vincente.

Una bajada giocata male da una palla comoda è un gratuito; una bajada difficile può essere un vincente anche se si sbaglia il bersaglio di poco. Video di coaching, licenza standard YouTube, non riusabile: [Fix your bajada](https://www.youtube.com/watch?v=pcKE02IhQ7Q).

## Come si filma col telefono

[Padelapu, 23 ottobre 2026](https://padelapu.com/guides/how-to-film-padel/): telefono dietro il vetro di fondo, in alto, al centro, in orizzontale, campo intero e vetro lontano dentro l'inquadratura, camera ferma. Da basso si filmano le schiene e i riflessi. Di lato si perde metà campo. È l'inquadratura che usa anche l'app.

[PadelVic](https://doi.org/10.17398/2952-2218.2.89) ha misurato un match amatore anche con due telefoni a 1,45 m, a 3,88 m dal campo. La camera «standard» di quel dataset è però a 6 m di altezza e 10 m dal fondo, non un telefono in mano. Licenza: solo ricerca, non un riuso libero. [Repository](https://github.com/UPC-ViRVIG/PadelVic).

## Dataset

[PadelTracker100](https://doi.org/10.5281/zenodo.17020011), licenza CC BY 4.0, descritto su [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12926558/). Circa 100.000 fotogrammi delle finali WPT 2022, camera unica. Annota traiettoria della palla, posizione, posa e tipo di colpo (dritto, rovescio, smash, servizio, drop, altro). Non annota vincente, forzato o gratuito. I video di origine sono su YouTube del World Padel Tour e non sono nel dataset: non li ho scaricati.

[TennisAnalytics](https://www.kaggle.com/datasets/benediktvoss/tennisanalytics) è tennis, licenza Apache 2.0, annotazioni di campo, palla e rimbalzo, non esiti di padel.

TrackNet V4 non è aperto: solo ricerca, niente ridistribuzione. [Pagina](https://tracknetv4.github.io/).

## Cosa ne ricava il classificatore

- Senza i quattro angoli del campo la confidenza resta sotto il 50%: l'inquadratura non è il rettangolo 20×10.
- Con i quattro angoli, un finale netto (palla chiaramente dentro o fuori di almeno 40 cm, por tres, por cuatro, rete, doppio rimbalzo, vetro) può superare il 50%. Vicino alla linea resta «da verificare»: è il caso in cui anche i sistemi commerciali sbagliano.
- Un secondo contatto vicino alla palla, dopo il rimbalzo, non è un vincente: è un errore, forzato se mancano tempo o equilibrio.
- Il vetro dopo il rimbalzo non chiude il punto. Il vetro senza rimbalzo sì.

## Benchmark su video vero

Non è stato fatto. I match amatoriali trovati su YouTube (per esempio [SkM6De1sCvk](https://www.youtube.com/watch?v=SkM6De1sCvk) e [HXmrGhIuK6A](https://www.youtube.com/watch?v=HXmrGhIuK6A)) non risultano in Creative Commons. PadelVic non ha una licenza libera già pubblicata. PadelTracker100 non etichetta l'esito del punto e i video non si possono ripubblicare. Senza un filmato con licenza permissiva e senza i conti fatti a mano, un numero di accuratezza sul video vero sarebbe inventato.
