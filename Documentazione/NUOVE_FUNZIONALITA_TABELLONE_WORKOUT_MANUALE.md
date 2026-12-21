# Tabellone partita e workout manuale

**Branch:** `Validation-1.0`  
**Stato:** prima implementazione FE presente; typecheck, Jest completo, build Android e collaudo device non ancora confermati.

## Tabellone partita
- Nuova schermata nello stack Allenamenti.
- Creazione partita con nomi squadre e durata dei periodi.
- Quattro periodi, punteggi manuali +2/+3 e correzione decrementale.
- Falli per squadra e per periodo.
- Cronometro start/stop e countdown locale sincronizzato con le API.
- Storico partite e riapertura di una partita.

## Workout manuale
- Nuova sessione senza camera/calibrazione, marcata `MANUAL`.
- Registrazione di canestri/mancati separati per tiri da 2 e da 3.
- Percentuali per tipologia e complessive.
- Annullamento dell'ultimo tiro tramite DELETE backend.
- Storico delle sessioni manuali.

## Contratti
- FE: `manualFeatures.api.ts`; schermate `ManualWorkoutScreen` e `ScoreboardScreen`.
- BE: `/api/game-matches`; sessioni workout esistenti estese con `session_type` e `shot_value`.
- Helper puro `calculateManualShotStats` con test per percentuali e sessione vuota.

## Verifiche e limiti
- Il test unitario del calcolo percentuali è stato aggiunto, ma non è ancora dichiarato eseguito.
- Typecheck e suite Jest completa non ancora verificati.
- Nessuna build Android o prova sul Samsung eseguita.
- Migrazione backend non applicata a Neon/Render.
- Da completare nel collaudo: correzione diretta di nomi/punteggi/tempo, sincronizzazione timer sotto rete lenta, storico dettagliato delle percentuali da 2/3 e recupero sessione interrotta.
