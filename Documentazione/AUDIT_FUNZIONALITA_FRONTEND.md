# Audit funzionalità frontend — MVPiQ Hoops

**Baseline:** repository `robmir77/mvpiq-hoops-mobile`, branch `Validation-1.0`  
**Backend correlato:** `robmir77/mvpiq-hoops-backend`, branch `Validation-1.0`  
**Data ricognizione:** 21 dicembre 2026  
**Metodo:** lettura statica di navigator, schermate, API client, tipi e risorse backend; lettura read-only della configurazione di navigazione sul branch Neon di test `br-polished-resonance-aby7zmfa`. La matrice DB è uno snapshot di test e va riconfermata sul database effettivamente usato dal servizio prima del rilascio.

## 1. Regola di attivazione

Le sezioni mostrate nel menu dinamico dipendono da:
- `navigation_sections.active`;
- `role_permissions.can_access`;
- mappa `SCREEN_MAP` in `DynamicTabNavigator`.

Una schermata presente nel codice o registrata nello stack non è automaticamente visibile. Analogamente, un tab visibile non dimostra che tutte le sue azioni siano collegate o che i contratti API siano corretti.

## 2. Sezioni abilitate nello snapshot Neon di test

| Ruolo | Sezioni attive nello snapshot | Mappatura FE |
|---|---|---|
| PLAYER | `player_journal`, `player_events`, `profile`, `player_cv`, `player_workouts` | JournalNavigator, EventsNavigator, ProfileScreen, CvScreen, WorkoutNavigator |
| TRAINER | `profile`, `trainer_programs`, `trainer_clients`, `trainer_exercises` | ProfileScreen, TrainingScreen, TrainerClientsScreen, ExercisesScreen |
| SCOUT | `profile`, `scout_search`, `scout_rankings`, `scout_reports` | ProfileScreen, ScoutingScreen, RankingScreen, ComingSoonScreen |
| CREATOR | `profile`, `creator_content`, `creator_templates`, `creator_analytics` | ProfileScreen, tre schermate ComingSoon |
| ADMIN | `profile`, `player_journal`, `scout_search`, `scout_rankings`, `scout_reports`, `trainer_programs`, `trainer_clients`, `trainer_exercises`, `creator_content`, `creator_templates`, `creator_analytics`, `admin_users`, `admin_subscriptions`, `admin_gamification`, `admin_notifications`, `admin_checklist` | Schermate corrispondenti; scout_reports e creator_* sono ComingSoon |
| GUEST | `profile` | ProfileScreen |

Lo snapshot contiene inoltre sezioni inattive o senza permesso per ruoli applicativi, tra cui `video_analysis`, `player_stats`, `live_shot_tracking`, `player_goals`, `messages`, `player_training` e `trainer_ai`. La chiave `ai_training_tools` è registrata nello stack, ma non risulta abilitata nella matrice role_permissions letta.

## 3. Funzionalità e correzioni eseguite

### Profilo atleta e CV

- Il percorso effettivamente montato usa `getPlayerByUserId` → `GET /athlet/user/{userId}`; corrisponde a `AtletaResource` e restituisce un DTO diretto.
- Modifica profilo usa `PUT /athlet/{id}`; upload immagine usa `POST /athlet/{id}/profile-image`; entrambi corrispondono alle route BE.
- Posizioni usa `GET /positions`, presente in `PositionMetadataResource`.
- CV usa `/players/{playerId}/cv` e `PlayerCvResource`, con DTO diretti.
- Corretti anche i vecchi helper `getAllAthletes`, `getAthleteById` e `getAthleteByUserId`, che si aspettavano un envelope `data` non restituito da `AtletaResource`; aggiunti test unitari.
- Restano nel modulo helper legacy per create/delete/ricerca/filtri/statistiche profilo per cui non è stato trovato un endpoint corrispondente in `PlayerResource`/ `AtletaResource`. Non risultano nel percorso UI principale verificato; non vanno esposti finché non viene definito il relativo contratto.

### Workout live e statistiche

- `WorkoutNavigator` è il punto di ingresso del workout.
- La schermata statistiche viene raggiunta nel contesto di una sessione; non va trattata come tab autonomo senza `sessionId`.
- Il backend restituiva `zoneStats` come oggetto (`paint`, `midRange`, `threePoint`, `corner`), mentre il FE lo consumava come array. Il FE ora normalizza l'oggetto in lista e non mostra una distanza media inventata quando il backend non la fornisce.
- Hot/cold zones ignoravano `sessionId` nel backend e restituivano tiri recenti dell'intero atleta. Il backend ora verifica la sessione rispetto al player e limita i risultati ai tiri della sessione richiesta.
- Gli endpoint hot/cold restituiscono ShotPoint, non ShotEvent: il FE ora converte i campi `x/y/made/distance/zone` nel modello usato dalla schermata.
- Test BE unitari aggiunti per sessione, ordinamento/limite, filtro MADE/non-MADE e sessione non posseduta/non trovata. CI backend osservata verde sul commit `3333adb`; il commit include i test analytics.
- Idempotenza del `shotId` client non è ancora garantita dal database BE: serve una migrazione colonna/indice e una verifica del database effettivamente collegato prima di attivarla.

### Training e programmi trainer

- `TrainingResource` restituisce direttamente il DTO statistiche; il FE in precedenza cercava un envelope `data.data`. Il parser è stato allineato.
- La lista programmi è consultabile, ma il backend espone solo GET programmi/sessioni/statistiche: non esiste ancora un'operazione BE di avvio sessione.
- Rimosso il pulsante senza handler "Inizia Sessione"; la UI ora dichiara che l'avvio non è disponibile.
- Rimossa la card che tentava di aprire il vecchio percorso Video Analysis, non montato nel navigator attivo.

### Moduli con envelope ApiResponse

Il backend restituisce `ApiResponse<T>` per alcune risorse; il FE trattava il wrapper come DTO diretto. È stato aggiunto `unwrapApiResponse` e applicato ai moduli:
- exercises;
- scouting;
- ranking;
- trainer follow / clients;
- subscriptions;
- notifications.

Il helper preserva gli endpoint che restituiscono DTO diretti, evitando una trasformazione globale Axios che romperebbe altri moduli.

### Gamification / badge

- Il FE usava URL `/users/{id}/badges` e `/badges`, non corrispondenti alla risorsa BE.
- Il FE ora chiama `/players/{id}/gamification/badges` e converte l'entità `AthleteBadge` (badge annidato + data ottenimento) nel modello UI.
- Il precedente endpoint FE di progress non esisteva nel backend e la schermata non utilizzava quel dato: il fetch fittizio è stato rimosso. La schermata mostra i badge effettivamente assegnati.

### Notifiche push

Le destinazioni sono state allineate ai nomi di route registrati:
- programma AI → `ai_training_tools`;
- reminder allenamento → `player_workouts`;
- obiettivo raggiunto → `player_goals`;
- profilo aggiornato → `profile`;
- destinazione generica → `notifications`.

Il percorso AI Training è registrato nello stack ma non risulta abilitato nella matrice menu dello snapshot DB: la route è raggiungibile da deep link, non da tab visibile.

### Dismissione Video Analysis offline

Rimossi dal FE:
- cartella `src/features/videoAnalysis` e i relativi 13 file;
- route `video_analysis`, `VideoRecorder`, `VideoProcessing` e relativi tipi;
- `TrainingNavigator` legacy, che non era montato nel grafo di navigazione;
- voce `video_analysis` dalla `SCREEN_MAP`;
- handler push `VIDEO_ANALYSIS_COMPLETED`;
- helper subscription `getVideoAnalysisLimits` e relativi campi FE.

Preservati:
- `src/features/workouts/hooks/useVideoRecording.ts`;
- registrazione video del workout live;
- API/media generici e storage condiviso;
- CV, highlights e asset multimediali non specifici dell'analisi offline.

## 4. Funzionalità attive ma non complete

| Sezione | Stato reale rilevato | Prossimo intervento |
|---|---|---|
| `scout_reports` | Schermata ComingSoon | Definire requisiti e API report oppure disattivare la sezione finché non pronta |
| `creator_content` | ComingSoon | Definire dominio Creator e relativi endpoint |
| `creator_templates` | ComingSoon | Definire modello template e CRUD |
| `creator_analytics` | ComingSoon | Definire metriche e API |
| `trainer_programs` | Lista e statistiche; avvio non implementato | Definire ciclo sessione programma e relativi endpoint |
| `admin_gamification` | Elenco badge assegnati; niente progress per-badge | Valutare endpoint dedicato per progresso, solo se richiesto dalla UI |
| `ai_training_tools` | Route stack presente, sezione non attiva nella matrice DB | Decidere ruoli e attivazione menu |

## 5. Funzioni presenti nel codice ma non esposte dalla navigazione

La ricognizione statica individua ulteriori route/schermate registrate o moduli presenti ma non abilitati nello snapshot DB: goals, messaging, AI training e alcune sezioni statistiche. Non vengono attivati automaticamente: prima occorre una decisione funzionale e una verifica completa dei contratti e delle dipendenze.

## 6. Test e limiti della verifica

- Aggiunti test Jest per analytics API, training stats, profilo atleta e `unwrapApiResponse`.
- Aggiunto workflow GitHub Actions per `npm ci` e `npm test -- --runInBand` su push/PR del branch `Validation-1.0`.
- Esecuzione CI sul commit `c4a9a188cc43d99bf96b93ae89bfcbe119d03751`: **20 suite, 292 test, tutti passati**. La prima esecuzione aveva evidenziato il mock mancante di `expo-file-system/legacy`; corretto nel test.
- Nessun test su dispositivo è stato eseguito in questa passata.
- Nessuna verifica runtime di ogni pulsante o percorso su device è stata eseguita.
- Lo snapshot navigation DB è sul branch Neon di test e deve essere riconfermato sul database effettivo usato dal servizio.
- La sicurezza resta nel backlog pre-produzione, come deciso dal progetto.

## 7. Stato sintetico

Il FE non è ancora un prodotto con tutte le sezioni attive complete. I moduli principali del player e del workout hanno percorsi concreti; diversi moduli amministrativi e professionali sono solo parziali o segnaposto. I contratti API principali individuati in questa passata sono stati riallineati, ma l'esito finale dipende dai test mobile e dagli smoke test end-to-end.


## Nuove funzionalità manuali — 21 dicembre 2026

- Tabellone partita: schermata raggiungibile da Allenamenti, creazione/storico, punteggi manuali, falli per quarto, cambio periodo e cronometro start/stop.
- Workout manuale: sessione `MANUAL`, tiri da 2/3, percentuali per tipologia e complessive, annullamento ultimo tiro e storico.
- Helper di calcolo percentuali e test unitari aggiunti.
- Stato: implementazione iniziale presente su `Validation-1.0`; typecheck, Jest completo, build e device test ancora da eseguire. Il dettaglio storico delle percentuali per valore tiro e la correzione diretta di ogni campo del tabellone restano da completare/validare.

## Tabellone partita e workout manuale — aggiornamento 21 dicembre 2026

### Tabellone partita
- Nuova schermata registrata nel navigator workout e collegata al menu di ingresso Allenamenti.
- Creazione, storico e riapertura delle partite.
- Gestione punteggi +2/+3 e correzione decrementale; modifica diretta dei nomi squadra e dei punteggi.
- Gestione dei falli per squadra e per ciascuno dei quattro periodi.
- Cronometro start/stop; il countdown FE usa il timestamp di avvio persistito, così recupera il tempo trascorso anche dopo sospensione dell'app.
- La modifica del tempo residuo è disponibile a cronometro fermo.

### Workout manuale
- Creazione di sessioni `MANUAL` senza camera o calibrazione.
- Registrazione di tiri realizzati/mancati separati per valore 2/3 e calcolo delle percentuali per categoria e complessive.
- Annullamento ultimo tiro via API DELETE, consentito dal BE solo su sessioni manuali.
- Recupero della sessione manuale ancora attiva alla riapertura, con caricamento degli eventi già persistiti.
- Se risulta attiva una sessione CAMERA, il FE avvisa e non tenta di aprire una seconda sessione.
- Storico con dettaglio tentativi, canestri e percentuali per tiri da 2 e da 3.

### Test e verifica
- Aggiunti test per l'helper `calculateManualShotStats` (sessione vuota e percentuali distinte) e per il payload di update tabellone (solo campi ammessi dal DTO backend).
- Aggiornato workflow GitHub Actions: esegue `npx tsc --noEmit` e Jest.
- Commit FE `3ff9f394b2b08650428f6b676a7cfb661b378679`: TypeScript strict check e suite Jest superati, run `50896061563`.
- Build Android e test su Samsung non ancora eseguiti; i contratti REST non sono ancora collaudati end-to-end con backend live e database aggiornato.