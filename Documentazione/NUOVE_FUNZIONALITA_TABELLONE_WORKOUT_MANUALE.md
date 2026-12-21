# Tabellone partita e workout manuale

**Branch:** `Validation-1.0`  
**Stato:** prima implementazione FE presente; suite Jest precedente superata. Le ultime modifiche (ripresa sessione manuale, storico dettagliato e correzione diretta tabellone) sono in verifica CI. Typecheck, build Android e collaudo device non ancora confermati.

## Tabellone partita
- Nuova schermata nello stack Allenamenti.
- Creazione partita con nomi squadre e durata dei periodi.
- Quattro periodi, punteggi manuali +2/+3 e correzione decrementale.
- Modifica diretta di nomi squadra, punteggi e tempo residuo; il tempo è modificabile quando il cronometro è fermo.
- Falli per squadra e per periodo.
- Cronometro start/stop e countdown locale sincronizzato con le API.
- Storico partite e riapertura di una partita; lo storico si aggiorna dopo le modifiche.

## Workout manuale
- Nuova sessione senza camera/calibrazione, marcata `MANUAL`.
- Registrazione di canestri/mancati separati per tiri da 2 e da 3.
- Percentuali per tipologia e complessive.
- Annullamento dell'ultimo tiro tramite DELETE backend.
- Ripresa della sessione manuale attiva dopo riapertura della schermata/app, recuperando gli eventi dal backend.
- Se è attiva una sessione CAMERA, la schermata avvisa e non crea una seconda sessione.
- Storico delle sessioni manuali con dettaglio dei tentativi, canestri e percentuali per tiri da 2 e da 3.

## Contratti
- FE: `src/features/workouts/api/manualFeatures.api.ts`; schermate `ManualWorkoutScreen` e `ScoreboardScreen`.
- BE: `/api/game-matches`; sessioni workout esistenti estese con `session_type` e `shot_value`.
- Helper puro `calculateManualShotStats` con test per percentuali e sessione vuota.
- Schema Neon aggiornato sul branch `production` del progetto `WillPlayIQ`.

## Verifiche e limiti
- GitHub Actions mobile: suite Jest precedente conclusa con successo (run 50889606618).
- Le pipeline sulle modifiche FE più recenti sono in corso; verificare il commit più recente prima di considerare superata la CI.
- Typecheck e build Android non sono stati eseguiti/confermati.
- Nessuna prova sul Samsung eseguita.
- Da verificare nel collaudo: sincronizzazione timer sotto rete lenta, comportamento con app sospesa/offline, ripresa sessione e aggiornamento concorrente dei punteggi.
- Nessun deploy mobile o build Android avviati.
