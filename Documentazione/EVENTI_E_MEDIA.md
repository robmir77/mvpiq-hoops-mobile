# Eventi e Media — Mobile

**Branch:** `Validation-1.0`  
**Stato:** implementazione frontend completata a livello sorgente; workflow GitHub Actions run 48 completato con successo (TypeScript e Jest). Build Android e test su dispositivo non ancora eseguiti.

## Eventi

La sezione `player_events` apre `EventsNavigator`, con schermate lista, creazione/modifica e dettaglio.

- Creazione evento con titolo, tipo, descrizione, data/ora, capienza, visibilità, quota informativa e premi.
- Selezione di una location esistente o creazione di un nuovo campetto/struttura.
- Ricerca utenti attivi per username o nome e invio invito dall'area organizzatore. La ricerca non è ancora limitata al grafo degli amici/seguiti.
- La chiamata di invito crea un messaggio nella chat di gruppo dell'evento e una notifica push/in-app.
- Gli inviti e le promozioni dalla lista d'attesa aprono il dettaglio evento quando l'utente tocca la notifica.
- Iscrizione diretta quando ci sono posti; quando l'evento è pieno, l'utente può accodarsi.
- La schermata mostra partecipanti confermati, lista d'attesa, quota e premi.
- La chat evento è visibile nella sezione Messaggi con il titolo dell'evento.

La quota è informativa: non è presente un checkout né un pagamento in-app.

## Media

La voce `player_media` apre `MediaScreen`.

- Tab **I miei contenuti**: selezione video dalla libreria, titolo, descrizione, visibilità privata/pubblica e cancellazione.
- Tab **Community**: elenco dei video pubblici degli atleti.
- Apertura dei video nel visualizzatore di sistema tramite URL.
- Prima versione solo video; nessuna gestione immagini o player incorporato.
- Limite upload backend: 10 MB. Il picker imposta una durata massima di selezione di 60 secondi.

I nuovi contenuti privati usano il bucket Supabase privato e URL firmati generati dal backend; i contenuti pubblici usano il bucket pubblico.

## Verifiche

- TypeScript e Jest: workflow precedenti superati; workflow più recente dopo navigazione notifiche e chat evento in corso.
- Non è stata generata una build Android.
- Non è stato eseguito il test su Samsung S21 Ultra.
- Le verifiche end-to-end con utenti reali, push sul dispositivo e upload video restano da eseguire dopo il deploy backend.
