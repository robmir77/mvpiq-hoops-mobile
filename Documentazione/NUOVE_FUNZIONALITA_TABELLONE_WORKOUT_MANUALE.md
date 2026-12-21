# Tabellone partita e workout manuale

**Branch:** `Validation-1.0`  
**Stato:** implementazione FE presente; TypeScript strict check e suite Jest superati nella pipeline GitHub Actions sul commit `3ff9f394b2b08650428f6b676a7cfb661b378679` (run 50896061563). Build Android e collaudo device non ancora eseguiti.

## Tabellone partita
- Nuova schermata nello stack Allenamenti.
- Creazione partita con nomi squadre e durata dei periodi.
- Quattro periodi, punteggi manuali +2/+3 e correzione decrementale.
- Modifica diretta di nomi squadra, punteggi e tempo residuo; il tempo è modificabile quando il cronometro è fermo.
- Falli per squadra e per periodo.
- Cronometro start/stop e countdown locale basato su `clockStartedAt`, così recupera il tempo effettivamente trascorso anche dopo sospensione dell'app.
- Storico partite e riapertura di una partita; lo storico si aggiorna dopo le modifiche.

## Workout manuale
- Nuova sessione senza camera/calibrazione, marcata `MANUAL`.
- Registrazione di canestri/mancati separati per tiri da 2 e da 3.
- Percentuali per tipologia e complessive.
- Annullamento dell'ultimo tiro tramite DELETE backend.
- Ripresa della sessione manuale attiva dopo riapertura della schermata/app, recuperando gli eventi dal backend.
- Se è attiva una sessione CAMERA, la schermata avvisa e non crea una seconda sessione.
- Storico delle sessioni manuali con dettaglio dei tentativi, canestri e percentuali per tiri da 2 e da 3.

## Menu atleta
- Il menu dinamico espone `manual_workout` (Workout Manuale) e `game_scoreboard` (Tabellone) come due voci autonome, ciascuna collegata direttamente alla propria schermata.
- Entrambe compaiono nella barra inferiore o nella sezione "Altro" in base all'ordinamento e al limite delle schede visibili; anche quando aperte dal menu "Altro" mantengono la barra inferiore.
- La pagina Allenamenti non presenta pulsanti duplicati per queste due funzioni: l'accesso avviene dalle rispettive voci del menu principale.
- Le voci sono abilitate nel database di produzione per `PLAYER` e `ADMIN`; le altre sezioni mantengono i permessi specifici dei rispettivi ruoli.

## Contratti
- FE: `src/features/workouts/api/manualFeatures.api.ts`; schermate `ManualWorkoutScreen` e `ScoreboardScreen`.
- BE: `/api/game-matches`; sessioni workout esistenti estese con `session_type` e `shot_value`.
- Helper puro `calculateManualShotStats` con test per percentuali e sessione vuota.
- Test API per verificare che l'aggiornamento tabellone invii soltanto i campi previsti dal DTO backend, senza ID e stato cronometro server-owned.
- Schema Neon aggiornato sul branch `production` del progetto `WillPlayIQ`.

## Verifiche e limiti
- GitHub Actions mobile: TypeScript strict check e Jest superati (run 50896061563).
- La pipeline include ora `npx tsc --noEmit` oltre alla suite Jest.
- Modifica menu: commit `e017dcdc79f33e09594906f39235e7af9b87b356`; pipeline mobile TypeScript + Jest superata (run 50906129607).
- Nessuna build Android o prova sul Samsung eseguita.
- Da verificare nel collaudo: sincronizzazione timer sotto rete lenta, comportamento con app sospesa/offline, ripresa sessione e aggiornamento concorrente dei punteggi.
- Nessun deploy mobile o build Android avviati.
