# Tabellone partita e workout manuale

**Branch:** `Validation-1.0`  
**Stato:** prima implementazione FE presente; suite Jest GitHub Actions superata. Typecheck, build Android e collaudo device non ancora confermati.

## Tabellone partita
- Nuova schermata nello stack Allenamenti.
- Creazione partita con nomi squadre e durata dei periodi.
- Quattro periodi, punteggi manuali +2/+3 e correzione decrementale.
- Falli per squadra e per periodo.
- Cronometro start/stop e countdown locale sincronizzato con le API.
- Storico partite e riapertura di una partita.
- La correzione diretta di nomi, punteggi e tempo deve essere verificata nel collaudo funzionale.

## Workout manuale
- Nuova sessione senza camera/calibrazione, marcata `MANUAL`.
- Registrazione di canestri/mancati separati per tiri da 2 e da 3.
- Percentuali per tipologia e complessive.
- Annullamento dell'ultimo tiro tramite DELETE backend.
- Storico delle sessioni manuali; il dettaglio storico separato delle percentuali da 2/3 va verificato/completato.

## Contratti
- FE: `manualFeatures.api.ts`; schermate `ManualWorkoutScreen` e `ScoreboardScreen`.
- BE: `/api/game-matches`; sessioni workout esistenti estese con `session_type` e `shot_value`.
- Helper puro `calculateManualShotStats` con test per percentuali e sessione vuota.
- Schema Neon aggiornato sul branch `production` del progetto `WillPlayIQ`.

## Verifiche e limiti
- GitHub Actions mobile: job Jest concluso con successo (run 50889606618).
- Typecheck e build Android non sono stati eseguiti/confermati.
- Nessuna prova sul Samsung eseguita.
- Da completare nel collaudo: correzione diretta di nomi/punteggi/tempo, sincronizzazione timer sotto rete lenta, storico dettagliato delle percentuali da 2/3 e recupero sessione interrotta.
- Nessun deploy mobile o build Android avviati.
