# Registro verifiche e interventi — MVPiQ Hoops

> Documento di lavoro condiviso tra mobile e backend. Non descrive il comportamento desiderato: registra verifiche sul branch `Validation-1.0` e anomalie da approfondire.  
> Regola: prima si verifica il codice e il contratto effettivo; solo dopo si aggiorna la documentazione o si pianifica una modifica software. Nessuna anomalia qui elencata autorizza automaticamente una modifica al codice.

## Baseline verificata

- Mobile: `robmir77/mvpiq-hoops-mobile`, branch `Validation-1.0`, commit esaminato `112ce0109b029fababc76fefe41e58a927ecc5b2`.
- Backend: `robmir77/mvpiq-hoops-backend`, branch `Validation-1.0`, commit esaminato `0e530c21`.
- Le verifiche sono state condotte sui file versionati in GitHub. Non attestano eventuali modifiche locali non pushate, né sostituiscono test d'integrazione o runtime.

## Stato e priorità

- **Confermato:** contraddizione o incompatibilità direttamente visibile nei sorgenti esaminati.
- **Da verificare:** evidenza parziale; occorre seguire chiamanti, configurazioni, test o runtime prima di classificare.
- **Documentazione:** correggere la descrizione senza modificare il comportamento software.
- **Software:** possibile intervento sul codice, da decidere separatamente.

## 1. Contratti API mobile ↔ backend

### API-WORKOUT-001 — Endpoint batch shot assente nel backend
- Stato: **Confermato — Software/contratto**
- Mobile: `src/features/workouts/api/workouts.api.ts` invia `POST /workouts/sessions/{sessionId}/shots/batch?userId=...` tramite `addShotEventsBatch()`.
- Backend: inventario completo delle classi `Resource` nel branch `Validation-1.0`: `WorkoutResource.java` espone `POST /sessions/{sessionId}/shots`, ma nessuna `Resource` espone `POST /sessions/{sessionId}/shots/batch`.
- Distinzione: il backend espone invece `POST /sessions/{sessionId}/frames/batch`; non è lo stesso endpoint e non deve essere confuso con il batch degli shot.
- Impatto: il contratto mobile per il batch shot non ha un handler REST corrispondente nel backend esaminato.
- Chiamanti: `workoutAsyncQueue.ts` importa `addShotEventsBatch`, ma nella porzione del file esaminata non compare una sua invocazione; la coda usa invece il percorso `addShotEvent` per gli shot. `useWorkoutSessions.ts`, `persistentOutbox.ts` e `WorkoutSessionRuntime.ts` non contengono riferimenti al metodo. La ricerca GitHub code non ha restituito risultati e non è considerata conclusiva perché l'indice può non riflettere il branch selezionato.
- Da completare: verificare l'intero repository locale o un search affidabile sul branch per escludere altri call site e testare l'endpoint contro backend avviato. Nessuna modifica applicativa autorizzata.

### API-WORKOUT-002 — Endpoint career stats: corrispondenza confermata
- Stato: **Verificato — nessuna anomalia di path**
- Mobile: `getCareerStatistics()` chiama `GET /workouts/player/analytics/career-stats?userId=...`.
- Backend: oltre all'endpoint distinto per sessione in `ShotAnalyticsResource.java` (`GET /api/workouts/{sessionId}/analytics/career-stats`), esiste `PlayerAnalyticsResource.java` con `GET /api/workouts/player/analytics/career-stats`.
- `apiClient` usa come base `${API_BASE_URL}/api`; quindi il path mobile risolve sul path esposto da `PlayerAnalyticsResource`.
- Esito: il precedente rilievo nasceva dal confronto con la Resource sbagliata. Non è una discrepanza di endpoint. Resta da verificare il contratto di query `userId`, autorizzazione e DTO/risposta, ma non il path.

### API-WORKOUT-003 — Endpoint sessione attiva documentato con path errato
- Stato: **Confermato — Documentazione**
- Documentazione backend elenca `GET /api/workouts/sessions/active`.
- Backend `WorkoutResource.java` e mobile `getActiveWorkoutSession()` usano `GET /api/workouts/sessions/active-session`.
- Azione: correggere il catalogo API nella documentazione canonica; non serve una modifica software sulla base delle evidenze attuali.

### API-WORKOUT-004 — Catalogo API workout incompleto
- Stato: **Confermato — Documentazione**
- Nel resource sono presenti `GET /sessions/{sessionId}/calibration` e `POST /sessions/{sessionId}/frames/batch`, non riportati correttamente nel catalogo analizzato.
- Azione: ricostruire il catalogo direttamente dalle Resource e aggiungere request/response DTO effettivi.

### API-WORKOUT-005 — Verifica payload calibrazione
- Stato: **Da verificare**
- Mobile converte `hoopCenter.x/y` in `hoopCenterX/Y` e invia `homographyMatrix` come array numerico (o `null`).
- Backend `CalibrationRequest` dichiara `hoopCenterX/Y` obbligatori e `homographyMatrix` come `List<Double>`.
- I tipi principali appaiono coerenti. Verificare però i campi dei court corners, le unità/coordinate, i valori opzionali e la risposta effettivamente consumata dal mobile.

### API-WORKOUT-006 — Contratto sessione e stati
- Stato: **Da verificare**
- Backend `WorkoutSessionResponse` espone sia `status` sia `sessionStatus`, oltre ai parametri camera/modelli/calibrazione.
- Backend `WorkoutService` crea la sessione in stato `ACTIVE`, consente pausa/ripresa e chiusura solo da `ACTIVE`.
- Prossimo controllo: confrontare tutti i campi di `WorkoutSession` mobile con DTO e serializzazione backend; verificare gestione di `PAUSED`, `COMPLETED` e sessioni attive.


### API-GENERAL-001 — Endpoint mobile senza Resource corrispondente individuata
- Stato: **Da verificare — possibile disallineamento multiplo**
- Nel confronto iniziale tra API mobile e inventario delle Resource backend, le API mobile in `badges.api.ts` chiamano `/users/{userId}/badges`, `/users/{userId}/badges/progress`, `/users/{userId}/badges/unlock` e `/badges`; non è stata individuata una Resource backend con questi path.
- `social.api.ts` chiama numerosi path sotto `/social/*`; nell'inventario delle Resource backend esaminato non compare una `SocialResource` né una Resource equivalente.
- `teams.api.ts` chiama path sotto `/teams/*`, `/users/{userId}/teams` e `/team-invitations/*`; nell'inventario non è stata individuata una Resource corrispondente.
- Prima di classificare come incompatibilità effettiva, verificare eventuali endpoint implementati fuori dalle classi `Resource` standard, eventuale proxy/gateway e l'uso effettivo delle API nell'app.

### API-GENERAL-002 — API trainer: doppia superficie e percorsi non uniformi
- Stato: **Da verificare**
- `trainerFollow.api.ts` usa path coerenti con `TrainerResource.java` (`/trainer/follow`, `/trainer/follows/*`, `/trainer/followers/*`, `/trainer/stats/*`, `/trainer/players/*`, `/trainer/feedback`).
- `trainer.api.ts` chiama anche `/trainer/{userId}`, `/trainer/search`, `/trainer/reviews` e `/training/programs` con metodi POST non tutti individuati nelle Resource corrispondenti.
- Verificare chiamanti e uso reale delle due API prima di decidere se siano obsolete, incomplete o contratti non implementati.

### API-GENERAL-003 — Risorse profilo atleta e API legacy
- Stato: **Da verificare**
- `profile.api.ts` usa endpoint `/athlet/*` e `/athletes/*`; `AtletaResource.java` e `PlayerResource.java` espongono solo una parte delle operazioni osservate. Ad esempio, le chiamate mobile a `/athletes/country/*`, `/athletes/level/*`, `/athletes/position/*`, `/athletes/age-range`, `/athletes/public`, `/athletes/search`, `/athlet/{id}/stats` e `/athlet/{id}/rankings` non sono state abbinate a metodi REST nei resource esaminati.
- Verificare se tali chiamate sono ancora raggiungibili nell'app e se esistono implementazioni alternative.

### API-GENERAL-004 — Autenticazione: refresh non individuato nel Resource
- Stato: **Da verificare**
- `auth.ts` mobile invoca `POST /auth/refresh`; `AuthResource.java` espone register, login e logout, ma nell'annotazione REST esaminata non compare `/auth/refresh`.
- Verificare eventuale gestione refresh tramite filtro/provider o altra Resource e il percorso effettivo di rinnovo token.

## 2. WebSocket workout

### WS-001 — Messaggi client ricevuti ma non interpretati
- Stato: **Confermato — Documentazione**
- Mobile apre `/api/workouts/live/{sessionId}?userId=...`, ascolta messaggi JSON e gestisce riconnessione (massimo 3 tentativi).
- Backend `WorkoutLiveSocket.onMessage()` registra il messaggio nei log; non esegue comandi applicativi.
- Azione: documentare il canale come push server→client per le statistiche, con ricezione client attualmente limitata al logging.

### WS-002 — Push periodico e push immediato
- Stato: **Da verificare**
- Backend ha `broadcastStats()` schedulato ogni secondo e un metodo `pushStats()` commentato come API usata dopo ogni shot.
- La presenza di `pushStats()` non dimostra che venga invocato: verificare i riferimenti e l'iniezione/chiamata nel servizio.
- Azione: descrivere il push immediato solo se il percorso di chiamata è dimostrato.

### WS-003 — Gestione connessioni per sessione
- Stato: **Da verificare — possibile difetto**
- Backend conserva una sola `Session` per `sessionId` in una mappa, non una collezione di client. Una nuova connessione per la stessa sessione può sostituire quella precedente; la chiusura di una connessione rimuove la voce della sessione.
- Verificare requisito multi-client (atleta + coach) e comportamento con connessioni concorrenti prima di pianificare una correzione.

## 3. Sicurezza e configurazione

### SEC-001 — Segreti in configurazione versionata
- Stato: **Critico — da gestire operativamente**
- Nel file `src/main/resources/application.properties` esaminato sono presenti credenziali/chiavi di servizi esterni in chiaro.
- Azione: trattare i segreti come esposti, ruotarli presso i rispettivi provider e spostarli in variabili d'ambiente/secret manager. La sola modifica del file non rimuove i valori dalla cronologia Git.
- Non copiare i valori dei segreti in questo registro o in altri documenti.

### SEC-002 — CORS e verifica TLS
- Stato: **Da verificare**
- Configurazioni permissive (tra cui origine CORS wildcard e trust-all TLS) richiedono confronto con profili dev/test/prod e con i servizi effettivamente usati.
- Azione: determinare i profili attivi e definire una configurazione di produzione restrittiva; non assumere che la configurazione osservata sia quella effettivamente usata in produzione.

## 4. Pipeline AI backend e descrizione architetturale

### AI-BE-001 — Pipeline documentata come un unico flusso non dimostrato
- Stato: **Confermato — Documentazione**
- `BallTrackingService` esegue tracking su una lista di file frame, usa un predictor DJL/ONNX e un `KalmanBallFilterDTO`.
- `TrajectoryService` contiene funzioni di smoothing, filtering e analisi della traiettoria.
- La documentazione attuale descrive YOLOv5, MoveNet, Kalman, shot detection, made/miss e omografia come una pipeline lineare unica.
- Azione: ricostruire i flussi dai chiamanti reali e distinguere componenti presenti, effettivamente invocati e non collegati.

### AI-BE-002 — MoveNet/landmark nel rilevamento del tiro
- Stato: **Da verificare**
- La descrizione documentale afferma che la fase di caricamento usa landmark MoveNet per verificare la vicinanza della palla alle mani.
- I frammenti di implementazione esaminati non bastano a dimostrare questa dipendenza nel percorso effettivo di `ShotDetectionService`.
- Azione: seguire il metodo completo e i suoi chiamanti; mantenere l'affermazione solo se provata dal codice.


### BE-LEGACY-001 — Eliminazione completa dell'analisi del tiro offline
- Stato: **Intervento richiesto — da pianificare**
- Decisione funzionale: l'analisi del tiro offline è obsoleta e deve essere eliminata integralmente dal backend. Non va mantenuta come percorso alternativo né semplicemente disattivata.
- Superficie già individuata nel branch backend `Validation-1.0`:
  - REST `VideoAnalysisResource` con base path `/api/analysis` e operazioni `/types`, `/sessions`, `/analyze`, `/sessions/{id}/result`.
  - Flusso di elaborazione: `VideoAnalysisService`, `VideoAnalysisProcessor`, `VideoAnalysisAIService`, `VideoAnalysisFrameService`.
  - Analisi offline del tiro: `service/ia/ShotAnalysisService`, che riceve una lista di frame/file e orchestra tracking palla, traiettoria, pose, rilevamento canestro, metriche e overlay.
  - Modelli/DTO/repository individuati: `VideoAnalysisRequestDTO`, `ShotFrameAnalysisDTO`, `VideoAnalysisFrame`, `VideoAnalysisResult`, `VideoAnalysisSession`, `VideoAnalysisType` e relativi repository.
- Ambito della rimozione: endpoint REST, servizi, pipeline di estrazione/elaborazione file, DTO, entity, repository, configurazioni, dipendenze, test, documentazione e codice non più utilizzato esclusivamente appartenente a questo flusso.
- Vincolo: prima di cancellare classi condivise (ad esempio tracking, trajectory, pose, hoop detection, metrics, overlay o modelli AI), mappare tutti i riferimenti e distinguere ciò che è esclusivo dell'analisi offline da ciò che è usato dal workout/live. Eliminare solo componenti esclusivi o migrare/decouplare eventuali dipendenze condivise, senza interrompere il flusso workout in tempo reale.
- Verifiche necessarie: cercare chiamanti e riferimenti nell'intero backend e nel mobile; identificare upload/storage e job asincroni associati; controllare test, schema DB/migrazioni e configurazioni; verificare che nessuna API mobile ancora attiva dipenda da `/api/analysis/*` o dagli endpoint collegati.
- Criterio di completamento: nessun endpoint, job, servizio o dato residuo dedicato all'analisi offline del tiro; build e test backend superati; API workout/live e tracking in tempo reale invariati e verificati.
- Nessuna cancellazione è stata eseguita in questa fase: questa voce registra l'intervento richiesto e il relativo perimetro di analisi.


#### BE-LEGACY-001 — Risultati del recupero algoritmi (prima ricognizione)
- Stato: **Ricognizione iniziale completata — confronto/migrazione da approfondire**
- Branch esaminati: backend e mobile Validation-1.0. Le conclusioni descrivono i file versionati in GitHub, non eventuali modifiche locali non pushate.
- **Filtro backend attuale:** KalmanBallFilterDTO espone stato x/y/vx/vy; predict() esegue x += vx, y += vy; update() applica un guadagno fisso k = 0.6 alla misura e ricava la velocità dalla differenza tra posizione aggiornata e precedente. Non si vedono matrice di covarianza, modello di rumore o aggiornamento probabilistico: è un filtro posizione/velocità molto semplificato, non un Kalman classico completo.
- **Filtro già presente nel frontend:** BallTrackingEngine.ts usa il tempo effettivo dt, predizione a velocità costante, guadagno adattivo (0.95/0.85/0.6), gating degli outlier in funzione della velocità, recupero da stato/predizione fuori immagine e TTL di predizione. Anche questo è un filtro leggero a guadagno adattivo con stato posizione/velocità, non un Kalman matriciale completo. Ha già una suite di test dedicata in BallTrackingEngine.test.ts.
- **Conclusione sul filtro:** non trasferire il KalmanBallFilterDTO backend nel workout. Il frontend ha già una soluzione più evoluta e sensibile al tempo reale; si potrà confrontare il comportamento desiderato, ma ogni modifica al filtro FE dovrà essere motivata da test e non da una copia del codice BE.
- **Analisi traiettoria già presente nel frontend:** BallTrajectoryAnalyzer.ts mantiene una finestra temporale di 500 ms e classifica IDLE/DRIBBLE/SHOT_CANDIDATE/SHOT_ASCENDING/SHOT_APEX/SHOT_DESCENDING; individua candidati release e apice. Non esegue però un fit parabolico né calcola angoli/qualità della parabola. Ha test unitari dedicati.
- **Implementazioni parabola nel backend da recuperare e valutare:**
  - TrajectoryService.fitTrajectory(): fit polinomiale di secondo grado sui punti dell'arco tramite PolynomialCurveFitter.
  - TrajectoryService.extractFlightArc(): estrae l'arco dal frame di rilascio fino alla discesa oltre il livello del ferro, individuando l'apice.
  - TrajectoryService.buildRealPhysicsArc(): cerca angolo iniziale e velocità iniziale su intervalli discreti, usa la gravità e converte la traiettoria fisica in coordinate normalizzate tramite la scala del contesto.
  - ShotMetricsService: calcola angoli di rilascio/ingresso, altezza dell'arco, errore del fit, velocità, lunghezza della traiettoria, difficoltà e deviazione dalla traiettoria ideale; contiene anche buildIdealArc().
  - ShotAnalysisService.buildTrajectories() collega arco osservato, fit reale, arco ideale e arco fisico; ShotAnalysisService.analyzeShot() orchestra l'intera analisi offline.
- **Pipeline offline confermata nei sorgenti esaminati:** VideoAnalysisResource → VideoAnalysisService → VideoAnalysisProcessor → estrazione/persistenza frame e VideoAnalysisAIService → ShotAnalysisService. Il servizio video esegue download da storage, estrazione frame FFmpeg, tracking/pose/metriche e overlay.
- **Dipendenza mobile ancora presente:** la feature src/features/videoAnalysis contiene ancora schermate raggiungibili nel flusso di navigazione; il recorder permette selezione video da galleria e upload, la schermata di processing chiama useCreateSession(), che invoca POST /analysis/sessions. Le API FE chiamano anche /analysis/types, /analysis/analyze e /analysis/sessions/{id}/result. Il pulsante di registrazione camera risulta invece non migrato alla API VisionCamera v5 e mostra un avviso. Prima della rimozione BE va quindi pianificata la rimozione/disattivazione coordinata della feature mobile e dei suoi riferimenti, senza toccare la feature workout.
- **Condivisione dei servizi BE:** ShotAnalysisService inietta HoopDetectionService, BallTrackingService, TrajectoryService, ShotMetricsService, OverlayDrawerService, PoseTrackingService e VideoStabilizationService. BallTrackingService usa VideoStabilizationService; ShotMetricsService usa PoseTrackingService e TrajectoryService; OverlayDrawerService usa PoseTrackingService; VideoAnalysisFrameService usa OverlayDrawerService. Questo dimostra la rete di dipendenze interna, ma non basta a dimostrare l'assenza di altri chiamanti nel backend. La ricerca GitHub code non ha restituito risultati e non è considerata una ricerca globale affidabile.
- **Qualità da verificare prima del porting:** le unità e le soglie in ShotMetricsService.evaluateShotQuality() vanno confrontate con i commenti del DTO (ad esempio valori normalizzati 0–1 e soglie numeriche maggiori di 1); non assumere che tutte le metriche siano già coerenti o validate. Il codice non è accompagnato, in questa ricognizione, da test numerici che dimostrino accuratezza fisica del fit o dell'arco ideale.
- **Prossime attività:** (1) inventario completo dei call site backend e dei componenti AI; (2) analisi puntuale di ShotContext, Hoop, PoseTrackingService e tutte le formule di ShotMetricsService; (3) definizione delle metriche della parabola realmente utili nel workout e delle unità/coordinate FE; (4) test unitari FE prima di ogni trasferimento; (5) rimozione coordinata feature offline FE/BE, DB/storage/config e dipendenze solo dopo approvazione del piano.
- Nessun codice applicativo è stato modificato o cancellato. Questo aggiornamento documenta soltanto le evidenze iniziali.

## 5. Documentazione da riallineare — stato aggiornato

1. Il catalogo delle route backend è stato avviato in `mvpiq-hoops-backend/Documentazione/API_REST.md`; il confronto completo con tutti i call-site mobile è ancora aperto.
2. I contratti workout sono stati separati in `DTO_E_CONTRATTI_WORKOUT.md`; restano da documentare gli altri DTO e da verificare i payload mobile.
3. Sicurezza/configurazione, WebSocket, modello dati e pipeline AI hanno documenti tematici iniziali nel backend.
4. `README.md` backend è stato ridotto a README operativo con link all'indice. `ANALISI_BACKEND.md` è marcato come documento storico non canonico e viene mantenuto temporaneamente perché contiene materiale non ancora migrato.
5. Nel mobile sono stati creati indice, panoramica, architettura workout/vision, prestazioni vision, specifica Game Analysis e riferimento UI CV. I precedenti file duplicati sono stati sostituiti da rimandi canonici; i README locali di modelli e test restano vicini ai rispettivi asset.
6. La documentazione distingue ora il workout live dall'analisi video offline legacy e la specifica futura Game Analysis dal codice implementato.

## 6. Prossimi controlli da completare

- Verificare con ricerca locale completa tutti i riferimenti a `addShotEventsBatch()`; il metodo è definito e importato in `workoutAsyncQueue.ts`, ma non è stata trovata un'invocazione nei file di coda/sessione controllati.
- Completare il confronto dei payload/DTO per tutti gli endpoint mobile, inclusi quelli non-workout.
- Verificare i chiamanti di `WorkoutLiveSocket.pushStats()`; il call-site non è dimostrato nella ricognizione.
- Verificare i campi e gli enum tra tipi mobile, API, DTO backend e modelli.
- Completare l'inventario delle API mobile e il confronto con tutte le Resource backend.
- Completare i DTO degli altri domini, modello dati/ER, deployment e operatività.
- Verificare link, percorsi relativi e riferimenti incrociati di tutti i documenti migrati.
- Completare l'audit dei profili di configurazione e la rotazione dei segreti già versionati.
- Completare la mappatura delle dipendenze dell'analisi offline prima di qualsiasi rimozione applicativa.

## Regola di aggiornamento

Ogni voce deve essere aggiornata con: stato, evidenza (file/metodo), impatto, decisione presa, eventuale test di verifica e commit che risolve il problema. Quando un punto è risolto, non cancellarlo: spostarlo nella sezione delle verifiche completate mantenendo la traccia.


## 7. DOC-REFAC-001 — Refactoring documentale in corso

**Stato:** IN CORSO  
**Ambito:** sola documentazione dei repository mobile e backend, branch `Validation-1.0`.  
**Codice applicativo:** non modificato.

### Evidenze e interventi

- Inventariati gli alberi Git dei due repository sul branch `Validation-1.0`; gli alberi consultati non risultavano troncati.
- Mobile: creati `Documentazione/INDICE.md`, `PIANO_REFACTORING_DOCUMENTALE.md`, `PANORAMICA_MOBILE.md`, `ARCHITETTURA_WORKOUT_E_VISION.md`, `PRESTAZIONI_VISION.md`, `SPECIFICA_REAL_TIME_GAME_ANALYSIS.md` e `UI_E_CV_CONDIVISIONE.md`; creato README root.
- Mobile: i vecchi `src/ARCHITECTURE.md`, `src/VISION_PERFORMANCE.md`, `ANALISI_UI.md`, `REAL_TIME_GAME_ANALYSIS.md` e `UI_DOCUMENTO_CV_CONDIVISIONE.md` sono ora rimandi ai documenti canonici. README locali di modelli e test sono mantenuti.
- Backend: creati `Documentazione/INDICE.md`, `ARCHITETTURA_BACKEND.md`, `API_REST.md`, `DTO_E_CONTRATTI_WORKOUT.md`, `MODELLO_DATI_E_MIGRAZIONI.md`, `WEBSOCKET_WORKOUT.md`, `SICUREZZA_E_CONFIGURAZIONE.md`, `AI_E_COMPUTER_VISION.md` e `DEPLOYMENT_E_OPERATIVITA.md`.
- Backend: README root riscritto come documento operativo breve; `ANALISI_BACKEND.md` marcato come storico/non canonico, non eliminato.
- Il catalogo REST è stato ricostruito dalle annotazioni delle 31 Resource. Il DTO workout documenta i contratti principali e segnala, fra l'altro, la differenza fra `/frames/batch` e la route non presente `/shots/batch`, e fra i due tipi di matrice di calibrazione.
- Il documento AI descrive l'analisi offline legacy e segnala le conversioni coordinate/unità che richiedono test prima di un eventuale porting nel workout.
- Il documento sicurezza segnala configurazioni CORS/TLS permissive e credenziali/chiavi versionate senza riportarne i valori.
- Verificati i link Markdown relativi dei documenti canonici nei due repository e i link di README/rimandi legacy controllati: nessun percorso relativo rotto rilevato.

### Commit documentali principali

- Mobile: `71a2da2` piano; `d325ce3` architettura workout/vision; `2395363` prestazioni vision; `dee7983` panoramica; `97ead59` specifica Game Analysis; `fc2c3cf` indice aggiornato.
- Backend: `fd71411` architettura; `5278e5b` catalogo REST (successiva correzione `8c7ad8c`); `6cb8722` contratti workout; `fa63160` modello dati; `9684b4e` WebSocket; `9cfc5a2` AI; `bc36e90` sicurezza; `8fdb7d0` README operativo.

### Limiti e prossimi passi

Questa fase non completa il refactoring: restano da verificare e documentare DTO degli altri domini, tutte le chiamate mobile, contratti API end-to-end, schema remoto, deployment, link e contenuti ancora presenti in `ANALISI_BACKEND.md`. Nessun file legacy viene cancellato finché la migrazione non è completa.


## 8. Audit incrociato API — prima estensione per domini

**Baseline di questa estensione**
- Mobile: `Validation-1.0`, commit `b6fc5456facbd7add400734ee68ba2c4aee9a062`.
- Backend: `Validation-1.0`, commit `382acdc1c46f1ca38ace8930bb8fcdc11d11a51c`.
- Verificati: `src/shared/api/apiClient.ts`, i client API dei domini indicati e le Resource backend corrispondenti. Il client mobile usa `${API_BASE_URL}/api` come base URL.
- La presenza di una funzione nel client non dimostra che venga invocata dall'interfaccia: i call-site FE restano da verificare prima di classificare una rotta come effettivamente usata.

### API-PROFILE-001 — Contratti profilo atleta: corrispondenze parziali e payload incoerenti
- Stato: **Confermato — mismatch di contratto in alcune operazioni; call-site da verificare**
- Corrispondenze verificate con `AtletaResource`: `GET /athlet/{id}`, `GET /athlet/user/{userId}`, `PUT /athlet/{id}`, `GET /athletes` e `POST /athlet/{id}/profile-image`.
- Operazioni mobile senza handler corrispondente in `AtletaResource`/altre Resource esaminate: `POST /athlet?userId=...` (creazione), `DELETE /athlet/{id}`, `GET /athletes/country/{country}`, `GET /athletes/level/{level}`, `GET /athletes/position/{position}`, `GET /athletes/age-range`, `GET /athletes/public`, `POST /athletes/search`, `GET /athlet/{id}/stats` e `GET /athlet/{id}/rankings`.
- Mismatch di forma risposta: il backend `GET /athletes` restituisce una lista direttamente, mentre `getAllAthletes()` legge `response.data.data`; analogamente `AtletaResource` restituisce direttamente `PlayerDTO` per `/athlet/{id}` e `/athlet/user/{userId}`, mentre gli helper `getAthleteById()` e `getAthleteByUserId()` leggono `response.data.data`. Gli helper `getPlayer()` e `getPlayerByUserId()` invece leggono la risposta diretta.
- L'upload mobile invia multipart con parte `file`; il DTO form backend espone `file` e `fileName`. Il codice mobile non aggiunge esplicitamente `fileName`: il backend prevede un nome predefinito.
- Impatto: alcuni helper sono incompatibili con la risposta effettiva o con route non individuate. Non è ancora dimostrato che siano percorsi attivi nell'app.

### API-BADGES-001 — API badge mobile non allineate a GamificationResource
- Stato: **Confermato — mismatch di path; uso FE da verificare**
- Mobile: `GET /users/{userId}/badges`, `GET /users/{userId}/badges/progress`, `POST /users/{userId}/badges/unlock`, `GET /badges`.
- Backend: `GamificationResource` espone `GET /players/{playerId}/gamification/badges` e `POST /players/{playerId}/gamification/badges/{badgeId}/award`, oltre a route di progressione con path differenti. Non è stata individuata una Resource per i quattro path mobile.
- Da verificare anche la forma della risposta: il backend usa `ApiResponse` per le route gamification; il client mobile legge direttamente `response.data` come lista/oggetto. Non assumere che il wrapper venga estratto automaticamente.

### API-SOCIAL-001 — Superficie social mobile senza Resource corrispondente individuata
- Stato: **Da verificare — possibile funzionalità non implementata o route alternativa**
- Il client `social.api.ts` dichiara endpoint per follow, feed, attività, post, like, commenti, profili social e ricerca utenti sotto `/social/*`.
- Nell'albero completo della directory backend `src/main/java/com/mvpiq/resource` non compare una `SocialResource` o una Resource social equivalente tra quelle inventariate.
- Prima di dichiarare le chiamate non servite: cercare eventuali route registrate fuori dalle Resource JAX-RS, gateway/proxy e call-site FE; poi verificare il runtime.

### API-TEAMS-001 — Superficie teams mobile senza Resource corrispondente individuata
- Stato: **Da verificare — possibile funzionalità non implementata o route alternativa**
- Il client `teams.api.ts` dichiara CRUD team, membri, partite, inviti, ricerca e upload logo sotto `/teams/*`, `/users/{userId}/teams` e `/team-invitations/*`.
- Nell'albero completo della directory backend `src/main/java/com/mvpiq/resource` non compare una `TeamResource` o una Resource equivalente.
- Prima di dichiarare le chiamate non servite: cercare route alternative, proxy/gateway e call-site FE; verificare poi il runtime.

### API-TRAINER-001 — Doppia superficie trainer: una coerente, una parzialmente incompatibile
- Stato: **Confermato — mismatch nella superficie `trainer.api.ts`; `trainerFollow.api.ts` in gran parte coerente**
- `trainerFollow.api.ts` usa le route implementate da `TrainerResource`: follow/unfollow, follows/followers, check, stats, progress, details, feedback e conteggi. Il metodo POST follow invia la coppia trainer/player; il backend richiede entrambi gli identificativi. La corrispondenza è di path e payload a livello sorgente, non ancora testata a runtime.
- Nota di disponibilità: `FEATURE_FLAGS.TRAINER_FOLLOW = false` e `UNSUPPORTED_FEATURES` include TrainerFollow. La corrispondenza tecnica delle route non significa che la feature sia abilitata nell'app.
- `trainer.api.ts` invoca anche `GET/POST/PUT /trainer/{id}`, `POST /trainer`, `GET /trainer/{id}/programs`, `GET /trainer/{id}/reviews`, `POST /trainer/reviews`, `GET /trainer/search`, `POST /training/programs` e `POST /training/programs/{id}/enroll`. Queste operazioni non risultano esposte da `TrainerResource`/ `TrainingResource` esaminate. In particolare `TrainingResource` espone `GET /training/programs`, ma non POST o enroll.
- Nota payload: l'altra funzione mobile `followTrainer()` invia solo `trainerId` a `POST /trainer/follow`, mentre il backend richiede sia `trainerId` sia `playerId`. Se invocata così, la richiesta non soddisfa il contratto del backend.

### API-TRAINING-001 — Training e AI training: path da completare con verifica DTO
- Stato: **Corrispondenza preliminare dei path; DTO e call-site da verificare**
- `training.api.ts` usa `GET /training/sessions/{userId}`, `GET /training/stats/{userId}` e `GET /training/programs`, corrispondenti ai path dichiarati da `TrainingResource`.
- `ai-training.api.ts` usa i path `/ai/training-programs/*) elencati nell'inventario backend. Occorre confrontare firme, query/body, wrapper `ApiResponse` e modelli FE/BE prima di considerare concluso il contratto.

### API-AUTH-001 — Refresh token mobile non esposto da AuthResource
- Stato: **Da verificare — handler alternativo non escluso**
- `auth.ts` mobile invoca `POST /auth/refresh`; `AuthResource` espone register, login e logout, ma non refresh.
- `apiClient` non esegue un refresh automatico nell'interceptor: in caso di 401 rimuove token e utente da AsyncStorage. Verificare eventuali route/provider alternativi e i call-site di `refreshAccessToken()`.

### Limiti della tranche
- Le verifiche sono statiche sui sorgenti GitHub del branch indicato.
- I call-site delle funzioni API, i flussi di navigazione, le route non JAX-RS, i payload completi e i test contro backend avviato non sono ancora stati verificati.
- Nessuna modifica applicativa è stata eseguita.


## 9. Audit incrociato API — domini applicativi rimanenti

**Baseline:** mobile `Validation-1.0` commit `d6d295578ad715f208c54a0cc403c71e10fd9c48`; backend `Validation-1.0` commit `382acdc1c46f1ca38ace8930bb8fcdc11d11a51c`. L'analisi è statica sui client API e sulle Resource backend. `apiClient` usa `API_BASE_URL + /api`; le route backend riportate sotto sono i path effettivi composti dalle annotazioni JAX-RS.

### API-CV-001 — CV atleta: corrispondenza dei path e risposte dirette
- Stato: **Corrispondenza statica verificata**
- Le operazioni mobile GET/PUT CV, POST/DELETE share, GET/POST highlights e DELETE highlight corrispondono a `PlayerCvResource` per metodo e path.
- Le Resource restituiscono DTO/lista direttamente (non `ApiResponse`); il client legge `response.data`, quindi la forma generale è coerente.
- L'endpoint PDF backend esiste ma non è invocato da `cv.api.ts` esaminato.
- Da verificare: struttura dei DTO, multipart/media, autorizzazioni e call-site UI.

### API-EVENTS-001 — Eventi: path, metodi e parametri corrispondenti
- Stato: **Corrispondenza statica verificata**
- Le chiamate mobile per elenco, dettaglio, eventi per creatore/partecipante, create/update/delete, join/leave, RSVP, partecipanti e location corrispondono alle route di `EventResource`.
- Anche i parametri query esaminati corrispondono: `type`, `creatorId`, `userId`, `status`, `rsvpStatus`, `city`.
- `EventResource` restituisce DTO e liste direttamente; il client legge `response.data`, quindi non emerge un mismatch di envelope.
- Da verificare: contenuto dei DTO, status code (inclusi 201/204), autorizzazioni e call-site. Non è stato eseguito un test runtime.

### API-EXERCISES-001 — Esercizi: path corrispondenti, envelope incompatibile
- Stato: **Mismatch statico confermato; feature disabilitata**
- Le route CRUD, owner, public, category, difficulty, search e media-type del client corrispondono a `ExerciseResource`.
- La Resource restituisce `ApiResponse` (wrapper con payload `data`), mentre `exercises.api.ts` usa direttamente `response.data` come `Exercise` o `Exercise[]`. Senza un unwrap esplicito, la forma attesa dal client non coincide con quella backend.
- `FEATURE_FLAGS.EXERCISES = false` e `UNSUPPORTED_FEATURES` include Exercises: la feature risulta esplicitamente disabilitata nella configurazione mobile.
- Da verificare: call-site residui e comportamento runtime; non abilitare la feature sulla sola base della corrispondenza dei path.

### API-GOALS-001 — Goals: contratti REST coerenti
- Stato: **Corrispondenza statica verificata**
- GET/POST `/goals/{athleteId}`, PUT/DELETE `/goals/{goalId}` corrispondono a `GoalResource`.
- Le risposte GET/POST/PUT contengono direttamente DTO/lista; DELETE restituisce 204. Il client usa `response.data` per le prime operazioni e controlla `response.ok` per DELETE.
- `FEATURE_FLAGS.GOALS = true`.
- Da verificare: payload `AthleteGoalDTO` rispetto a `CreateGoalRequest`, call-site e autorizzazioni.

### API-JOURNAL-001 — Journal: route corrispondenti, feature disabilitata
- Stato: **Corrispondenza statica dei path; feature disabilitata**
- GET/POST/GET dettaglio/DELETE journal corrispondono a `JournalResource`; la query `entryType` è presente su entrambi i lati.
- Le route checklist template e dynamic-options usate dal client corrispondono a `ChecklistTemplateResource`; le risposte rilevanti sono liste/DTO diretti, non `ApiResponse`.
- `FEATURE_FLAGS.JOURNAL = false` e `UNSUPPORTED_FEATURES` include Journal.
- Da verificare: payload entry e template, permessi, call-site e flussi effettivi. La corrispondenza di path non significa che la feature sia supportata in produzione.

### API-MESSAGING-001 — Messaggistica: wrapper e due endpoint non corrispondenti
- Stato: **Mismatch statico confermato; feature disabilitata**
- La maggior parte dei path conversazioni (create, send, get, messages, participants, user, add/remove participant, mark read) corrisponde a `ConversationResource`.
- `ConversationResource` restituisce `ApiResponse`; il client legge `response.data` direttamente come Conversation/Message/lista. Il client non effettua l'estrazione del campo `data` interno al wrapper.
- `DELETE /messages/{messageId}` non è esposto da `MessageResource` (che espone GET `/messages/{userId}` e POST `/message`).
- `POST /messages/upload` non è stato trovato nelle Resource esaminate.
- `GET /users/search?q=...` corrisponde a `UserResource`, che restituisce direttamente la lista.
- `FEATURE_FLAGS.MESSAGING = false` e `UNSUPPORTED_FEATURES` include Messaging.
- Da verificare: call-site, eventuali upload gestiti da altra route, payload messaggi e comportamento runtime.

### API-NAVIGATION-001 — Navigazione: wrapper di risposta non estratto
- Stato: **Mismatch statico confermato**
- Entrambe le route mobile `GET /navigation/sections` e `GET /navigation/sections/{sectionId}/access` corrispondono a `NavigationResource`.
- La Resource costruisce `ApiResponse`; il client restituisce `response.data` direttamente come `NavigationResponse`/ `AccessResponse`. Occorre verificare se i tipi mobile si aspettano il wrapper o il contenuto interno; il client non lo estrae esplicitamente.

### API-NOTIFICATIONS-001 — Notifiche e device token: path corrispondenti, wrapper incompatibile
- Stato: **Mismatch statico confermato**
- I path mobile per lista/count/read/read-all/delete-all/test e per register/list/deactivate/deactivate-all/deactivate-by-device/cleanup corrispondono alle rispettive Resource.
- `NotificationResource` e `DeviceTokenResource` restituiscono `ApiResponse`; i client leggono `response.data` come oggetti/lista con campi diretti. Verificare e correggere il contratto envelope prima di considerare i client compatibili.
- Da verificare: payload device token, parametri, status code, permessi e call-site.

### API-RANKING-001 — Ranking: path corrispondenti, wrapper incompatibile
- Stato: **Mismatch statico confermato; feature disabilitata**
- `GET /ranking/global` e `GET /ranking/{role}` corrispondono a `RankingResource`.
- La Resource restituisce `ApiResponse`; il client legge `response.data` come array diretto. Il wrapper non viene estratto dal client.
- `FEATURE_FLAGS.RANKING = false` e `UNSUPPORTED_FEATURES` include Ranking.

### API-SCOUTING-001 — Scouting: path corrispondenti, wrapper incompatibile
- Stato: **Mismatch statico confermato; feature disabilitata**
- CRUD filtri, ricerca giocatori, ranking scout e profilo scout corrispondono ai path di `ScoutResource`.
- Le risposte della Resource sono `ApiResponse`; il client legge `response.data` come filtro/lista/profilo diretto. Il wrapper non viene estratto.
- `FEATURE_FLAGS.SCOUTING = false` e `UNSUPPORTED_FEATURES` include Scouting.

### API-SUBSCRIPTION-001 — Subscription: path corrispondenti, wrapper incompatibile
- Stato: **Mismatch statico confermato**
- Tutte le route mobile sotto `/users/{userId}/subscription` corrispondono a `SubscriptionResource`.
- Le risposte della Resource sono avvolte in `ApiResponse`, mentre il client si aspetta oggetti diretti come `Subscription`, `{isPremium}`, `{hasAccess}` e limiti. In particolare il backend può avvolgere un booleano o un DTO nel campo `data`; il client non effettua l'estrazione.
- Da verificare: DTO subscription, eventuali wrapper gestiti a livello di interceptor (non rilevati nel file `apiClient.ts` esaminato), call-site e runtime.

### API-POSITIONS-001 — Posizioni: corrispondenza statica
- Stato: **Corrispondenza statica verificata**
- Entrambi i client mobile `positions.api.ts` e `profile/api/position.api.ts` invocano `GET /positions`; `PositionMetadataResource` espone la stessa route e restituisce una lista diretta.
- Da verificare: compatibilità dei campi DTO, perché i due client dichiarano interfacce mobile non identiche (`name` vs `label` e campi accessori).

### API-TRAINING-002 — AI training: path corrispondenti, wrapper da estrarre
- Stato: **Mismatch statico di envelope confermato; feature training programs disabilitata**
- I path di `ai-training.api.ts` per generate, list per atleta, get programma, regenerate e status corrispondono a `AiTrainingResource`.
- `AiTrainingResource` restituisce `ApiResponse`; il client dichiara alcuni tipi con `{ data: ... }`, ma restituisce comunque `response.data`. Occorre verificare la forma completa: in alcuni casi il tipo mobile può rappresentare il wrapper e in altri il payload; non assumere un contratto uniforme.
- `FEATURE_FLAGS.TRAINING_PROGRAMS = false` e `UNSUPPORTED_FEATURES` include Training Programs.
- Da verificare: body generate, risposta asincrona/status e call-site.

### Osservazione trasversale — wrapper ApiResponse
- Più Resource backend (esercizi, conversazioni, notifiche, device token, ranking, scouting, subscription, navigation e AI training) restituiscono `ApiResponse`, mentre i client in genere restituiscono `axiosResponse.data` senza estrarre `axiosResponse.data.data`.
- `apiClient.ts` imposta la base URL e gli interceptor di richiesta/errore, ma non è stato individuato un response interceptor che normalizzi globalmente `ApiResponse`.
- Non applicare una correzione globale senza prima censire i consumer: alcuni tipi FE possono intenzionalmente modellare il wrapper. Serve una matrice DTO per endpoint.

### Limiti e prossime verifiche
- Le feature con flag `false` sono disabilitate nella configurazione mobile: la presenza di client API non prova che siano disponibili nell'app.
- Non sono stati verificati tutti i call-site UI/hook, i permessi, i DTO completi o i test contro un backend avviato.
- La presenza di route statiche non dimostra che siano raggiungibili nel deployment.
- Nessun codice applicativo è stato modificato.


## 10. Audit call-site effettivi — tranche 3 (autenticazione, profilo, workout, video analysis)

Perimetro: ricognizione statica del branch `Validation-1.0` nei navigator, schermate, hook, API client e Resource backend. Le conclusioni indicano collegamenti presenti nel codice, non provano il comportamento del deployment o una chiamata realmente riuscita a runtime.

### CALL-AUTH-001 — Login e registrazione sono raggiungibili; refresh non integrato
- Stato: **Flusso statico ricostruito; incoerenza storage da verificare a runtime**
- `AppNavigator` mostra `AuthNavigator` quando `AuthContext.user` è nullo; `LoginScreen` e `RegisterScreen` invocano rispettivamente `login()` e `register()`, poi `saveAuth()` e aggiornano il contesto.
- `login()` e `register()` scrivono la chiave AsyncStorage `token`; `saveAuth()/loadAuth()` usano invece `auth_token`. `apiClient` legge `token`, mentre `AuthProvider` ripristina l'utente da `auth_user` (non valida il token con una chiamata backend).
- `logout()` rimuove `token` e `auth_user`, ma non `auth_token`; `clearAuth()` rimuove `auth_token` e `auth_user`, ma non è stato trovato un suo call-site nel flusso esaminato.
- `refreshAccessToken()` è definita ma non risulta invocata dai flussi esaminati. Il backend `AuthResource` espone register/login/logout, non `POST /auth/refresh`; l'interceptor 401 elimina `token` e `auth_user`, senza tentare il refresh.
- Impatto: gestione token non uniforme e refresh dichiarato ma non operativo nel percorso verificato. Non uniformare le chiavi prima di censire tutti i consumer di AsyncStorage e i flussi legacy.

### CALL-PROFILE-001 — Profilo personale raggiungibile; API dichiarate non equivalgono a funzioni usate
- Stato: **Call-site principale verificato staticamente**
- `DynamicTabNavigator` mappa `profile` e `player_profile` su `ProfileScreen`; la schermata usa `useProfile(user.id)`, che invoca `getPlayerByUserId()`, e carica anche `GET /positions` tramite `getAllPositions()`.
- Il pulsante modifica profilo naviga a `EditProfile`; il pulsante CV naviga a `EditCv`. Il hook `useUpdateProfile` usa `updateAthleteProfile()`.
- Il client `profile.api.ts` contiene anche create/delete, filtri, ricerca, ranking e statistiche, ma la loro presenza nel file non dimostra che siano raggiunti dalla UI principale. In questa tranche non è stata completata la ricerca di tutti i consumer indiretti/secondari.
- Il fallback `GET /users/me/{userId}` in `getPlayerByUserId()` è un ramo condizionale su errore 500; non è il percorso primario. Da confrontare con `UserResource` e con il contratto reale.
- Backend `AtletaResource` espone GET per id/user, PUT per id, elenco atleti e upload immagine; non espone nel Resource esaminato POST creazione profilo, DELETE profilo o i filtri/ricerche dichiarati nel client.

### CALL-WORKOUT-001 — Workout live collegato alla navigazione e al backend
- Stato: **Flusso statico ricostruito; contratti runtime ancora da testare**
- `DynamicTabNavigator` associa `player_workouts` a `WorkoutNavigator`; `WorkoutHomeScreen` carica le sessioni con `useWorkoutSessions()`, che invoca `GET /workouts/sessions?userId=...`.
- Il percorso di nuova sessione è: `WorkoutHomeScreen` → `WorkoutSetupScreen` → `CalibrationScreen` → `POST /workouts/sessions` → `WorkoutSessionScreen`. La calibrazione può essere saltata, ma anche quel ramo crea la sessione prima di entrare nel workout.
- Durante la sessione il codice carica sessione e calibrazione, salva calibrazione, invia telemetria frame tramite `frames/batch`, persiste gli eventi tiro tramite la coda persistente e usa end/pause/resume. Il WebSocket è collegato a `/workouts/live/{sessionId}`.
- `workoutAsyncQueue.ts` importa `addShotEventsBatch`, ma nella sua implementazione il processamento del singolo elemento usa `addShotEvent()`; non è stato trovato un call-site di `addShotEventsBatch()` nella coda/runtime esaminata. Il path mobile `POST /shots/batch` resta quindi un client helper non dimostrato come usato nel flusso attivo.
- Le route backend viste in `WorkoutResource` includono sessioni, shots singoli, calibrazione, active-session, frames, frames/batch e pose-analysis; non è presente la route `shots/batch` nella Resource esaminata.
- Nota: il file `WorkoutSessionScreen` contiene anche chiamate dirette con `apiClient` per leggere la calibrazione; l'inventario non deve limitarsi alle funzioni esportate da `workouts.api.ts`.

### CALL-VIDEO-001 — Video Analysis raggiungibile ma flusso FE incompleto
- Stato: **Collegamento statico verificato; percorso end-to-end non coerente**
- `DynamicTabNavigator` mappa `video_analysis` su `VideoAnalysisHomeScreen`; la schermata carica `GET /analysis/types` e porta a `VideoRecorder`, registrata nello stack root.
- Nella schermata recorder il percorso camera è esplicitamente non migrato alla VisionCamera v5: le funzioni record/stop mostrano un avviso e non registrano. Il percorso effettivamente implementato è la selezione video dalla galleria e upload con `POST /videos/upload`.
- `MediaResource` espone `POST /videos/upload` e restituisce `MediaAssetDTO`, che contiene `storageUrl`; il client legge `response.data.storageUrl`, quindi il campo atteso è presente nel DTO backend esaminato.
- Dopo l'upload, `VideoProcessingScreen` invoca `POST /analysis/sessions` tramite `createAnalysisSession()`. Il backend `VideoAnalysisService.createSession()` avvia il processor interno; la route `POST /analysis/analyze` esiste ma non è invocata dal client FE esaminato. Non va quindi considerata parte del percorso FE corrente.
- Problema di navigazione: `VideoProcessingScreen` esegue `navigation.replace("VideoResult", ...)`, ma `AppNavigator` non registra una schermata con nome `VideoResult`; inoltre `VideoAnalysisResultScreen` non è importata/registrata nello stack root. La schermata risultato usa anche il tipo `TrainingStackParamList`, non il tipo RootStack.
- Il hook risultato chiama `GET /analysis/sessions/{id}/result`, ma il call-site di navigazione verso quella schermata non è valido nel navigator verificato. La route backend e il client helper esistono, ma il risultato non è dimostrato come raggiungibile end-to-end.
- La chiamata `POST /analysis/analyze` è un helper FE definito ma non usato nel percorso verificato; la sua eventuale necessità va decisa insieme alla semantica del processing avviato da `createSession()`, senza duplicare l'elaborazione.
- La feature è inoltre elencata in `UNSUPPORTED_FEATURES` dentro `supportedEndpoints.ts`, nonostante la sezione sia mappata nel navigatore: questo è un segnale di stato documentale/configurativo contraddittorio, non una prova che la tab sia sempre visibile (la visibilità dipende dalle sezioni accessibili restituite dal backend).

### Decisioni e prossime verifiche
- Non modificare ancora codice applicativo: le anomalie qui registrate richiedono prima una decisione sul comportamento atteso e una verifica runtime.
- Priorità alta: chiarire la gestione delle chiavi token e il flusso 401; correggere/decidere la navigazione VideoResult e il ciclo di elaborazione video; completare la matrice di call-site del profilo.
- Per workout, preservare il flusso live: la route `shots/batch` può essere classificata come helper non usato nel percorso esaminato, ma non cancellarla finché non è completata la ricerca globale dei riferimenti.
- Nessun codice applicativo è stato modificato in questa tranche.


## 11. Audit call-site effettivi — tranche 4 (Social, Teams, Badges, Trainer, Training)

Perimetro: collegamenti UI/hook/API mobile e confronto con le Resource backend presenti su `Validation-1.0`. La raggiungibilità indicata è quella ricostruita staticamente dai navigator e dalla `SCREEN_MAP`; non equivale a visibilità per ogni ruolo, che dipende dalle sezioni restituite dal backend.

### CALL-SOCIAL-001 — Social Feed: schermata e API non collegate alla navigazione corrente
- Stato: **Schermata non mappata; backend REST corrispondente non individuato**
- Esistono `SocialFeedScreen`, `useSocial` e `social.api.ts`; la schermata usa il hook per caricare il feed e gestire like/unlike di attività e post.
- `SocialFeedScreen` non è importata né presente nella `SCREEN_MAP` di `DynamicTabNavigator`, e non risulta registrata nello stack root esaminato. Una sezione dinamica con chiave sconosciuta ricade su `ComingSoonScreen`, non sulla schermata Social.
- La creazione post nella schermata è esplicitamente mock: mostra successo e aggiorna la UI, ma non chiama `createCommunityPost()`. Le funzioni API per post/commenti/follow sono quindi solo parzialmente collegate al codice UI.
- Nel backend non è stata individuata una `SocialResource` nell'albero Resource esaminato. I path `/social/*` del client non risultano supportati dalle Resource trovate.
- Decisione: classificare Social come **feature non raggiungibile/non integrata nel percorso UI corrente**, non come funzionalità operativa. Prima di rimuovere i file, verificare eventuali entry point esterni/deep link e riferimenti globali.

### CALL-TEAMS-001 — Teams: schermata non mappata e route backend assenti
- Stato: **Schermata non mappata; backend REST corrispondente non individuato**
- Esistono `TeamsHomeScreen`, `useTeams` e `teams.api.ts`. Il hook, se montato, caricherebbe team e inviti; la schermata gestisce risposte agli inviti e selezione team.
- `TeamsHomeScreen` non è importata né inclusa nella `SCREEN_MAP` del navigatore dinamico e non è stata trovata nello stack root esaminato. Non è quindi dimostrata una via di accesso UI corrente.
- La schermata naviga a `TeamDetail`, ma non è stata individuata una registrazione di tale route nei navigator esaminati.
- Non è stata individuata una `TeamResource` nell'albero backend esaminato. Le chiamate mobile `/teams/*`, `/users/{id}/teams` e `/team-invitations/*` non hanno un handler REST corrispondente identificato.
- `Teams` è anche in `UNSUPPORTED_FEATURES`.
- Decisione: feature da considerare **non integrata e non supportata dal backend corrente** sulla base delle evidenze statiche; prima di cancellare, cercare eventuali gateway/proxy o servizi esterni e completare la ricerca globale dei riferimenti.

### CALL-BADGES-001 — Badges: schermata mappata per amministrazione, API mobile incompatibili
- Stato: **Schermata presente nella mappa; contratto API incompatibile**
- `admin_gamification` nella `SCREEN_MAP` punta a `BadgesScreen`; la schermata usa `useBadges`, che invoca `GET /users/{userId}/badges` e `GET /users/{userId}/badges/progress`.
- Queste route non corrispondono alla `GamificationResource`, che espone sotto `/players/{playerId}/gamification` la route `/badges` e altre route gamification (achievements, streak, progress, points). Il backend non espone le due route mobile invocate dal hook.
- `unlockBadge()` e `getAvailableBadges()` sono definite nel client ma non sono usate da `BadgesScreen/useBadges` nel percorso esaminato. La schermata visualizza soltanto le medaglie restituite dal caricamento.
- `Badges` è in `UNSUPPORTED_FEATURES`; la mappatura amministrativa non dimostra che la sezione sia abilitata per un utente normale.
- Decisione: non considerare il modulo operativo solo perché la schermata è mappata; verificare ruolo, route effettivamente autorizzate e contratto prima di intervenire.

### CALL-TRAINER-001 — Trainer Follow: percorso Trainer Clients effettivamente collegato
- Stato: **Call-site e principali endpoint corrispondenti staticamente**
- `trainer_clients` è presente nella `SCREEN_MAP` e punta a `TrainerClientsScreen`.
- La schermata usa `getTrainerPlayersProgress()`, `getPlayerDetailsForTrainer()` e `addTrainerFeedback()` da `trainerFollow.api.ts`. I path corrispondono alle route presenti in `TrainerResource`: `/trainer/players/{trainerId}/progress`, `/trainer/players/{playerId}/details?trainerId=...` e `POST /trainer/feedback`.
- La stessa Resource espone follow/unfollow, follows/followers, check e statistiche; i path corrispondono ai metodi equivalenti in `trainerFollow.api.ts`. Il metodo `followPlayer()` invia sia `trainerId` sia `playerId`, come richiesto dal backend.
- `TrainerClientsScreen` è quindi il call-site concreto che prova l'uso del modulo Trainer Follow; non tutte le funzioni esportate sono necessariamente invocate da questa schermata.
- La voce `TrainerFollow` resta in `UNSUPPORTED_FEATURES`, in contraddizione con la schermata trainer_clients mappata e con il flusso collegato. Occorre chiarire se il flag è obsoleto o se l'accesso è limitato a determinati ruoli/sezioni.
- Nessun test runtime o verifica autorizzazioni effettuato.

### CALL-TRAINER-002 — Profilo Trainer legacy: schermata e API non collegate alla mappa corrente
- Stato: **Schermata non mappata; gran parte delle route non trovate nel backend**
- `TrainerProfileScreen` usa `useTrainer()`, che chiama `GET/POST/PUT /trainer...` e `GET /trainer/{id}/programs`. La schermata non compare nella `SCREEN_MAP` e non è stata trovata registrata nello stack root esaminato.
- `TrainerResource` espone il sottoinsieme Trainer Follow descritto sopra, ma non le route profilo trainer, programmi trainer, reviews, search e altre route definite in `trainer.api.ts`.
- Alcuni metodi in `trainer.api.ts` chiamano route già gestite da altri moduli (ad esempio `/training/programs`), ma ciò non rende esistenti le route profilo `/trainer/{id}`.
- Decisione: separare chiaramente il modulo Trainer Follow, usato dalla schermata clienti, dal vecchio modulo profilo Trainer non collegato. Non rimuovere ancora i file senza ricerca globale dei call-site e verifica dei ruoli.

### CALL-TRAINING-001 — Training classico: schermata mappata, API di lettura collegate
- Stato: **Call-site statico verificato; un'azione di navigazione da verificare**
- La chiave `trainer_programs` nella `SCREEN_MAP` punta a `TrainingScreen`.
- La schermata usa `useTrainingStats(user.id)` e `useTrainingPrograms()`, che chiamano `GET /training/stats/{userId}` e `GET /training/programs`. Entrambi i path sono esposti da `TrainingResource`; le risposte backend sono DTO/lista diretti, coerenti con il client che legge `response.data` per programmi e `response.data.data` per stats? **Correzione necessaria:** il codice `training.api.ts` per stats estrae `response.data.data`, mentre `TrainingResource` restituisce direttamente `trainingService.getUserStats(userId)`. Questo è un mismatch statico da verificare sul tipo concreto restituito dal service.
- `TrainingScreen` contiene una navigazione a `VideoAnalysisHome`, ma è montata direttamente come tab screen, non dentro `TrainingNavigator`; la route `VideoAnalysisHome` appartiene al navigator annidato `TrainingNavigator`. Il collegamento non è dimostrato valido nel contesto attuale.
- La schermata mostra programmi e statistiche; il pulsante di avvio programma non ha nel codice esaminato un'azione collegata a un flusso di esecuzione.
- Nessuna verifica runtime eseguita.

### CALL-AI-TRAINING-001 — AI Training: navigazione e flussi generator/dettaglio collegati, con mismatch
- Stato: **Flusso UI staticamente raggiungibile; contratti parzialmente incompatibili**
- Le chiavi `player_training`, `ai_training_tools` e `trainer_ai` nella `SCREEN_MAP` puntano ad `AiTrainingNavigator`, che registra generator e dettaglio programma. La schermata generator invoca `POST /ai/training-programs/generate`; il dettaglio invoca get e regenerate.
- `AiTrainingResource` espone i path corrispondenti. Le risposte sono avvolte in `ApiResponse`: generate e get singolo estraggono `response.data.data`, coerentemente; la lista atleta invece restituisce `response.data` direttamente, mentre il backend restituisce `ApiResponse.success(programs)`. Il client rischia quindi di passare il wrapper come array.
- Il client `regenerateTrainingProgram()` invia un body `TrainingGenerationRequest`, ma il metodo backend `regenerateTrainingProgram(programId)` non dichiara né legge un body: la richiesta FE contiene dati che il backend ignora.
- Il hook `useGenerationStatus()` esiste ma non è stato trovato un call-site nelle due schermate esaminate; il polling dello stato non è quindi dimostrato come parte del flusso UI corrente.
- `Training Programs` è in `UNSUPPORTED_FEATURES`, nonostante le chiavi AI Training siano mappate. Va chiarito il significato effettivo della lista unsupported e l'accesso per ruolo; non concludere che la feature sia disabilitata per ogni utente.
- Nessun test runtime eseguito.

### Decisioni e prossime verifiche
- Le schermate Social e Teams e il profilo Trainer legacy non risultano collegate alla navigazione corrente; non eliminarle prima di una ricerca globale di import, deep link e route alternative.
- Trainer Follow e AI Training sono invece percorsi concretamente collegati, ma occorre chiarire la contraddizione con `UNSUPPORTED_FEATURES` e verificare accessi/ruoli.
- Badges è mappata ma il suo hook chiama path diversi da quelli esposti da `GamificationResource`.
- Verificare i DTO restituiti da `TrainingService.getUserStats()` prima di concludere definitivamente il mismatch dell'envelope; il Resource restituisce il risultato del service direttamente.
- Nessun codice applicativo è stato modificato in questa tranche.


## 12. Audit globale dei riferimenti e della navigazione — tranche 5

Perimetro: branch `Validation-1.0`, HEAD esaminato `9d604b6965069f5d0b112e89160096caaf0543e3`. Verificati l'albero Git completo del repository mobile (1.449 file), i navigator principali, la mappa dinamica, le schermate/hook/API delle feature oggetto delle tranche precedenti, la configurazione di navigazione e l'albero backend (310 file), incluse tutte le classi sotto `com.mvpiq.resource`. Analisi statica: non sono stati eseguiti test runtime; alla data di quella tranche il database remoto non era ancora stato interrogato. I servizi esterni non versionati nei repository restano non verificati.

### CALL-GLOBAL-001 — Social e Teams: nessun collegamento UI nel grafo di navigazione verificato
- Stato: **Non raggiungibili tramite la navigazione applicativa configurata nel codice esaminato**
- `SocialFeedScreen` non è importata né registrata in `AppNavigator` o `DynamicTabNavigator`; `TeamsHomeScreen` ha lo stesso stato. Le chiavi non riconosciute nella `SCREEN_MAP` dinamica usano `ComingSoonScreen`, quindi la presenza di una sezione remota chiamata `social` o `teams` non attiverebbe queste schermate.
- `TeamsHomeScreen` contiene navigazioni verso `TeamDetail`, `CreateTeam` e `SearchTeams`; nel grafo di navigator esaminato non sono state trovate le corrispondenti schermate/registrazioni. L'albero mobile non contiene schermate dedicate TeamDetail/CreateTeam/SearchTeams.
- La configurazione `app.json` esaminata non dichiara una configurazione `linking`; `App.tsx` monta `NavigationContainer` senza passargli una configurazione di deep link. Non emerge quindi un entry point deep-link configurato nei file controllati.
- Sul backend, l'albero completo del branch contiene 31 classi Resource (incluse quelle annidate); non risultano classi `SocialResource` o `TeamResource`, né route social/team in una Resource dedicata. Non è stato individuato un gateway/proxy applicativo nei file esaminati. Restano fuori dal perimetro eventuali proxy infrastrutturali esterni o servizi non presenti nel repository.
- Decisione: Social e Teams possono essere classificate come **moduli legacy/non integrati nel percorso applicativo corrente**. La rimozione resta subordinata a una ricerca nei repository/servizi esterni effettivamente usati in produzione e alla decisione funzionale; questa verifica statica non dimostra l'assenza di consumer esterni.

### CALL-GLOBAL-002 — Badges: schermata raggiungibile solo tramite chiave amministrativa, contratto API da riallineare
- Stato: **Registrata in due navigator; visibilità dipendente dalle sezioni/permessi backend**
- `BadgesScreen` è importata e registrata sia in `AppNavigator` sia nella `SCREEN_MAP` come `admin_gamification`. Non esiste una chiave generica `badges` nella mappa controllata.
- La navigazione dinamica costruisce le tab dalle sezioni restituite da `GET /navigation/sections`, filtrate su `accessible`; la schermata è quindi effettivamente raggiungibile soltanto se il backend restituisce la chiave amministrativa e l'utente ha accesso. Il contenuto di produzione del database e i permessi reali non sono stati verificati.
- Il hook `useBadges` chiama ancora i path mobile `/users/{userId}/badges` e `/users/{userId}/badges/progress`, non esposti da `GamificationResource`, che usa `/players/{playerId}/gamification/...`. Il mismatch registrato in `CALL-BADGES-001` resta aperto.

### CALL-GLOBAL-003 — Trainer Follow distinto dal profilo Trainer legacy
- Stato: **Trainer Clients collegato; TrainerProfile non collegato**
- `trainer_clients` è presente nella `SCREEN_MAP` e porta a `TrainerClientsScreen`, che importa direttamente `trainerFollow.api.ts`. I relativi endpoint sono esposti da `TrainerResource`; la corrispondenza path principale era già stata registrata in `CALL-TRAINER-001`.
- `TrainerProfileScreen` e `useTrainer` non sono importati dai navigator esaminati. La schermata non è inclusa nella `SCREEN_MAP`; le route profilo/reviews/search definite in `trainer.api.ts` non sono esposte da `TrainerResource`. Non confondere la loro possibile rimozione con il modulo `trainerFollow`, che è usato da Trainer Clients.
- Decisione: preservare `trainerFollow` e il flusso Trainer Clients; classificare il profilo Trainer classico come modulo legacy non collegato, da rimuovere solo dopo la verifica di consumer esterni.

### CALL-GLOBAL-004 — Training classico e AI Training sono due percorsi distinti
- Stato: **AI Training mappato; Training classico mappato; TrainingNavigator non montato**
- `DynamicTabNavigator` associa `trainer_programs` a `TrainingScreen`; associa `player_training`, `ai_training_tools` e `trainer_ai` ad `AiTrainingNavigator`. La loro disponibilità concreta dipende dalle sezioni accessibili restituite dal backend.
- `TrainingNavigator` registra `VideoAnalysisHome`, `VideoRecorder`, `VideoProcessing` e `VideoResult`, ma non è importato/montato da `MainNavigator`, `AppNavigator` o `DynamicTabNavigator` nel percorso controllato. La schermata `TrainingScreen` è montata direttamente come tab e la sua navigazione a `VideoAnalysisHome` non può quindi fare affidamento sulle route annidate del `TrainingNavigator`.
- Il flusso video usa invece la registrazione root: `video_analysis` → `VideoAnalysisHomeScreen`, oltre alle route root `VideoRecorder` e `VideoProcessing`. La route root `VideoResult` continua a non essere registrata, come già annotato in `CALL-VIDEO-001`.
- Decisione: non considerare `TrainingNavigator` un percorso attivo solo perché il file registra schermate; prima di modificarlo, decidere se deve essere ripristinato oppure se la navigazione video root è l'unico percorso da mantenere.

### CALL-GLOBAL-005 — FEATURE_FLAGS e UNSUPPORTED_FEATURES non governano la mappa dinamica
- Stato: **Ruolo della configurazione chiarito per la navigazione esaminata**
- `apiConfig.ts` definisce `FEATURE_FLAGS`, `isFeatureSupported()` e `useFeatureFlag()`; `supportedEndpoints.ts` definisce `UNSUPPORTED_FEATURES`. La `SCREEN_MAP` di `DynamicTabNavigator` non consulta questi flag: seleziona il componente in base alla chiave di sezione ricevuta dal backend e usa il placeholder soltanto per chiavi sconosciute.
- Di conseguenza, l'inclusione di una feature in `UNSUPPORTED_FEATURES` o il valore `false` nel relativo flag non prova da solo che la sezione sia nascosta o irraggiungibile. Le contraddizioni per Trainer Follow, Badges, Video Analysis e Training Programs sono configurazioni/documentazione da riallineare; la visibilità reale dipende dalle sezioni e dai permessi restituiti dal backend.
- Non è stata fatta una prova runtime per verificare quali sezioni siano effettivamente restituite per ciascun ruolo.

### Esito complessivo e limiti
- **Da preservare:** Workout live; Trainer Clients/Trainer Follow; AI Training e le schermate effettivamente mappate, previa risoluzione dei mismatch API già registrati.
- **Legacy/non integrati nel percorso UI verificato:** Social Feed, Teams, TrainerProfile classico. La classificazione non autorizza da sola la cancellazione: resta necessario controllare consumer esterni, eventuali link non gestiti da React Navigation e servizi infrastrutturali.
- **Mappati ma con problemi contrattuali o di configurazione:** Badges; Training classico; Video Analysis; AI Training.
- **Non montato:** `TrainingNavigator`; la sua presenza nel repository non prova che il relativo stack sia operativo.
- La ricerca statica non sostituisce test su build installata, navigazione per ruolo, database remoto, API gateway/deployment e telemetria di produzione. Non sono stati modificati file applicativi né rimossi endpoint o schermate.


## 13. Mappatura dipendenze pipeline analisi tiro offline FE/BE — Fase 0, prima tranche

Perimetro: backend `robmir77/mvpiq-hoops-backend` branch `Validation-1.0`, commit esaminato `978dfa2e76d3c9c9a8e18a8d33f7c5b4eda9bfbd`; mobile `robmir77/mvpiq-hoops-mobile` branch `Validation-1.0`, commit esaminato `16220a66da243639d60031d87f7d1c3c8770f33d`. La mappa tecnica dettagliata è nel documento backend [MAPPATURA_DIPENDENZE_ANALISI_OFFLINE.md](https://github.com/robmir77/mvpiq-hoops-backend/blob/Validation-1.0/Documentazione/MAPPATURA_DIPENDENZE_ANALISI_OFFLINE.md).

### DEP-OFFLINE-001 — Pipeline offline distinta dal workout live
- Stato: **Distinzione verificata staticamente**
- Il flusso offline parte da `VideoAnalysisResource` → `VideoAnalysisService` → `VideoAnalysisProcessor` → `VideoAnalysisFrameService` → `VideoAnalysisAIService` → `ShotAnalysisService`.
- Il workout live usa invece `WorkoutResource`/`WorkoutService`, `ShotEvent`, `WorkoutFrameData`, `PoseAnalysis` e `ShotAnalyticsResource`/`ShotAnalyticsService`.
- Decisione: preservare tutto il percorso workout live e le entità/route collegate. Non confondere `PoseAnalysis` con `PoseTrackingService` né `ShotAnalyticsService` con `ShotAnalysisService`.

### DEP-OFFLINE-002 — Algoritmi legacy da recuperare, ma non pronti per il porting
- Stato: **Sorgenti e call graph principale verificati; validazione matematica non eseguita**
- `ShotAnalysisService` orchestra `BallTrackingService`, `PoseTrackingService`, `HoopDetectionService`, `VideoStabilizationService`, `TrajectoryService`, `ShotMetricsService` e `OverlayDrawerService`.
- `TrajectoryService` contiene smoothing, filtro anti-salto/duplicati, stabilizzazione release-frame, estrazione arco, fit polinomiale quadratico e costruzione di traiettoria fisica.
- `ShotMetricsService` contiene rilevamento inizio tiro/release, angoli, arco ideale, velocità, lunghezza, deviazione, difficoltà e valutazione make/miss/qualità.
- `ShotContext` contiene trasformazioni normalizzato/pixel/world e scala basata sul diametro del ferro.
- Evidenze critiche: `normToPixel`/`pixelToNorm` applicano una correzione aspect ratio che `normToWorld` non applica; velocità e lunghezza sono calcolate in coordinate normalizzate; le soglie `arcHeight < 80` e deviazione `> 40`/`< 15` non sono coerenti con metriche dichiarate normalizzate. Queste formule richiedono test numerici prima di essere portate.
- Decisione: recuperare le formule come riferimento; non copiare il codice in FE e non sostituire `BallTrackingEngine` con `KalmanBallFilterDTO`.

### DEP-OFFLINE-003 — Processor dichiarato async ma invocato sincronicamente
- Stato: **Verificato nel codice**
- `VideoAnalysisService.createSession()` chiama direttamente `VideoAnalysisProcessor.processSessionAsync()`. Il metodo ha `@Transactional`, ma nel codice esaminato non ha `@Asynchronous`, executor, job queue o dispatch asincrono.
- Esiste anche il percorso duplicato `POST /analysis/analyze` → `VideoAnalysisService.analyzeVideo()`, non usato dal flusso UI mobile esaminato.
- Decisione: annotare il comportamento reale; nessuna correzione applicativa in questa fase.

### DEP-OFFLINE-004 — Persistenza risultato non allineata al JSON prodotto
- Stato: **Mismatch statico verificato**
- `ShotAnalysisService.buildJson()` produce `errors` e `suggestions`; `VideoAnalysisAIService.saveResult()` legge `positions` per `detectedErrors` e non valorizza `suggestions`. Il DTO risultato non espone inoltre le metriche dettagliate annidate nel JSON AI.
- Decisione: considerare il risultato offline non affidabile come contratto FE senza una riconciliazione dedicata; non intervenire ora.

### DEP-OFFLINE-005 — MediaAsset e storage generico sono condivisi
- Stato: **Dipendenza condivisa verificata**
- `PlayerCvService.addHighlight()` crea o recupera `MediaAsset` tramite `MediaAssetRepository`; un highlight può riferirsi a un mediaId esistente. `MediaService` crea MediaAsset per upload video. `com.mvpiq.service.SupabaseStorageService` è usato sia da `MediaService` sia da `PlayerResource` per immagini profilo.
- Esistono due classi con lo stesso nome semplice `SupabaseStorageService`: `com.mvpiq.service.SupabaseStorageService` (storage generico condiviso) e `com.mvpiq.service.storage.SupabaseStorageService` (download/delete usato dal processing offline esaminato).
- Decisione: preservare `MediaAsset`, repository, `MediaService`, `MediaResource` e storage generico. Non rimuovere upload o media per effetto collaterale della dismissione dell'analisi offline. Il processor offline elimina l'oggetto video da Supabase ma non la riga MediaAsset, lasciando possibile un URL non più valido.

### DEP-OFFLINE-006 — Mobile: upload e processing collegati, route risultato non registrata
- Stato: **Verificato staticamente**
- `DynamicTabNavigator` mappa `video_analysis` a `VideoAnalysisHomeScreen`; `AppNavigator` registra `video_analysis`, `VideoRecorder` e `VideoProcessing`, ma non `VideoResult`.
- `TrainingNavigator` registra `VideoResult`, ma non risulta montato nel grafo root verificato.
- Il recorder implementa selezione video da galleria e upload `POST /videos/upload`; la registrazione camera mostra un warning che segnala la migrazione VisionCamera v5 non completata.
- `VideoAnalysisProcessingScreen` crea la sessione e poi naviga con `replace("VideoResult")`: il target non è registrato nello stack root attivo.
- `analyzeVideo()` FE invia anche `videoUrl` e `analysisType`, mentre il DTO backend dichiara solo `sessionId`; la funzione non è stata trovata nel flusso UI esaminato.
- Decisione: il flusso offline è candidato alla disconnessione, ma upload/media generico va mantenuto.

### DEP-OFFLINE-007 — Tabelle offline e dati remoti
- Stato: **Database Neon verificato; dati presenti — blocco alla rimozione**
- Le entità e le tabelle `video_analysis_*` esistono nel database Neon WillPlayIQ / production: 31 sessioni, 1.345 frame, 26 risultati e 5 tipi. Esiste anche `analysis_job` (0 righe).
- Tutte le sessioni sono UPLOADED e senza processed_at, error_message o retry, pur avendo 26 risultati associati a 26 sessioni distinte. La discrepanza richiede approfondimento.
- Le migration workout per `workout_frame_data` e `pose_analysis` sono distinte e vanno preservate.
- Supabase Storage resta non verificato: il progetto MVPIQ risulta INACTIVE e non è stato riattivato.
- Decisione: nessun DROP, delete o migrazione distruttiva; i dati offline non sono vuoti e non sono scartabili.

### DEP-OFFLINE-008 — Classi e asset con call-site ancora da chiudere
- Stato: **Non classificati per rimozione**
- `ShotDetectionService` è un servizio DJL distinto; non è emerso un collegamento nel flusso offline ricostruito né nel percorso WorkoutResource esaminato, ma la ricerca globale dei call-site non è conclusa.
- `ShotFrameAnalysisDTO`, `ParabolaDTO`, alcuni modelli ONNX e dipendenze Maven richiedono una scansione globale completa. `yolov5s.onnx` e `model.onnx` sono caricati esplicitamente dai servizi tracking/pose offline; altri asset presenti non hanno ancora un caller diretto dimostrato.
- Decisione: nessuna rimozione fino al completamento della ricerca globale.

### Limiti e prossime verifiche
- L'audit è statico. Il code search GitHub non ha restituito risultati utili per una ricerca globale affidabile; perciò la mappa dei call-site è quella ricostruita dai file e dalle injection esplicite esaminate, non una certificazione dell'assenza di riferimenti in tutto il codice.
- Da completare: scansione locale globale di entrambi i repository, riferimenti indiretti/configurazioni/test/script, consumer esterni, schema e dati DB remoti, storage bucket e smoke test runtime.
- Nessun codice applicativo, endpoint, asset, migration o dato è stato modificato o cancellato in questa tranche.


## 14. Chiusura parziale delle quattro verifiche della Fase 0 — 21 dicembre 2026

Riferimenti:
- Backend: `Validation-1.0`, sorgenti esaminati al commit `978dfa2e76d3c9c9a8e18a8d33f7c5b4eda9bfbd`; documentazione aggiornata successivamente.
- Mobile: `Validation-1.0`, sorgenti esaminati al commit `16220a66da243639d60031d87f7d1c3c8770f33d`; documentazione aggiornata successivamente.
- Mappa canonica: [MAPPATURA_DIPENDENZE_ANALISI_OFFLINE.md](https://github.com/robmir77/mvpiq-hoops-backend/blob/Validation-1.0/Documentazione/MAPPATURA_DIPENDENZE_ANALISI_OFFLINE.md).

### F0-01 — Ricerca globale dei riferimenti

- Stato: **Parziale — non certificata**
- Gli alberi Git completi dei due repository sono stati letti: backend 311 file; mobile 1.450 file. Sono stati ispezionati i percorsi principali di VideoAnalysis, servizi AI/trajectory, MediaAsset, CV, Workout, navigazione, upload e registrazione.
- Non è disponibile un clone locale dei repository in questa sessione, quindi non è stato possibile eseguire una scansione ricorsiva completa con `rg`/grep sul checkout.
- GitHub Code Search REST considera soltanto il branch predefinito e non può certificare l'assenza di riferimenti nel branch `Validation-1.0`. La limitazione è confermata dalla documentazione GitHub: https://docs.github.com/en/rest/search/search?apiVersion=2022-11-28.
- Decisione: non dichiarare orfani o rimovibili i simboli non verificati. La chiusura richiede una scansione locale dei due checkout sul branch esatto.

### F0-02 — Consumer di MediaAsset, MediaResource, MediaService e storage

- Stato: **Mappatura principale verificata; scansione globale residua aperta**
- Backend: `MediaService.uploadVideo()` crea un record `MediaAsset`; `MediaResource` espone `GET /api/videos/{athleteId}` e `POST /api/videos/upload`; `PlayerCvService.addHighlight()` crea un asset per URL esterni oppure collega un `mediaId`; `PlayerCvHighlight` mantiene la relazione con `MediaAsset`; `PlayerResource` usa il servizio storage generico per le immagini profilo.
- Sono distinti `com.mvpiq.service.SupabaseStorageService` (storage generico condiviso) e `com.mvpiq.service.storage.SupabaseStorageService` (download/delete del processing offline).
- Mobile: `videoUpload.api.ts` è nel modulo `videoAnalysis`; `useVideoRecording.ts` nel workout è uno stub separato e non invoca upload o API offline.
- Le proprietà backend dichiarano bucket `videos`, `analysis-frames`, `profile-images`; l'estrazione frame salva path locali in `VideoAnalysisFrame.frameUrl`, senza upload al bucket frames nel percorso esaminato.
- Decisione: preservare MediaAsset, repository, MediaService, MediaResource, CV/highlights e storage generico. Non rimuovere upload/media con la pipeline offline.

### F0-03 — Database remoto, FK, dati e storage

- Stato: **Neon verificato in sola lettura; Supabase Storage ancora bloccato**
- Il progetto Neon WillPlayIQ, branch production, database neondb, contiene le tabelle video_analysis_types (5 righe), video_analysis_sessions (31), video_analysis_frames (1.345), video_analysis_results (26) e analysis_job (0). Sono state verificate colonne, indici, vincoli, FK e trigger nel perimetro esaminato.
- Tutte le 31 sessioni risultano UPLOADED, senza processed_at, errori o retry, pur avendo 26 risultati collegati a 26 sessioni e 1.345 frame distribuiti su tutte le sessioni. È una discrepanza da spiegare prima di qualsiasi pulizia.
- media_assets contiene 23 record (3 exercise_demo, 4 highlight, 16 user_upload); tutti hanno storage_provider=SUPABASE, storage_bucket e storage_path NULL. La tabella è referenziata da esercizi, messaggi, feed ufficiale e CV highlights: va preservata.
- Il progetto Supabase robmir77's Project MVPIQ (gnjwgcronnnzxokmuqlw) risulta INACTIVE. Non è stato riattivato; bucket, oggetti, policy e retention restano non verificati.
- L'ispezione Neon ha risvegliato il branch che risultava archiviato; il compute è ora ready e può generare consumo. Nessuna query DDL/DML o modifica ai dati è stata eseguita.
- Decisione: nessun DROP, DELETE, UPDATE, alter, migrazione o cancellazione storage. Per completare F0-03 serve autorizzazione esplicita a riattivare Supabase e poi verifica dei bucket/oggetti; inoltre serve un piano backup/rollback.

### F0-04 — Consumer esterni e deployment

- Stato: **Parziale — codice esterno non disponibile**
- La ricerca dei repository dell'owner ha restituito quattro repository MVPiQ: mobile, backend, web e infra.
- `robmir77/mvpiq-hoops-web` e `robmir77/mvpiq-hoops-infra` risultano vuoti (`size=0`) e non espongono un branch Git leggibile; non forniscono codice per verificare consumer web, gateway o infrastruttura.
- Non sono stati verificati ambienti deployati, client mobile già distribuiti, dashboard, job, API gateway, script esterni o integrazioni di terze parti.
- Decisione: l'assenza di codice nei repository web/infra non equivale all'assenza di consumer esterni. Prima di dismettere le route offline occorre identificare gli endpoint base URL e i consumer attivi negli ambienti di deploy.

### Esito complessivo

| Verifica | Stato |
|---|---|
| F0-01 Riferimenti globali | Parziale — serve scansione locale |
| F0-02 MediaAsset/storage | Mappatura principale verificata — residua scansione globale/esterna |
| F0-03 Database e bucket | Neon verificato; Supabase Storage bloccato perché progetto MVPIQ INACTIVE |
| F0-04 Consumer esterni | Parziale — web/infra repository vuoti, deploy e client non verificati |

La Fase 0 resta **aperta**: Neon è stato verificato in sola lettura, ma Supabase Storage richiede riattivazione autorizzata; F0-01 e F0-04 restano parziali. Non sono stati modificati codice applicativo, API, schema, dati, asset o storage.


### F0-03 — Database remoto, FK, dati e storage

- Stato: **Neon verificato in sola lettura; Supabase Storage ancora bloccato**
- Il progetto Neon WillPlayIQ, branch production, database neondb, contiene le tabelle video_analysis_types (5 righe), video_analysis_sessions (31), video_analysis_frames (1.345), video_analysis_results (26) e analysis_job (0). Sono state verificate colonne, indici, vincoli, FK e trigger nel perimetro esaminato.
- Tutte le 31 sessioni risultano UPLOADED, senza processed_at, errori o retry, pur avendo 26 risultati collegati a 26 sessioni e 1.345 frame distribuiti su tutte le sessioni. È una discrepanza da spiegare prima di qualsiasi pulizia.
- media_assets contiene 23 record (3 exercise_demo, 4 highlight, 16 user_upload); tutti hanno storage_provider=SUPABASE, storage_bucket e storage_path NULL. La tabella è referenziata da esercizi, messaggi, feed ufficiale e CV highlights: va preservata.
- Il progetto Supabase robmir77's Project MVPIQ (gnjwgcronnnzxokmuqlw) risulta INACTIVE. Non è stato riattivato; bucket, oggetti, policy e retention restano non verificati.
- L'ispezione Neon ha risvegliato il branch che risultava archiviato; il compute è ora ready e può generare consumo. Nessuna query DDL/DML o modifica ai dati è stata eseguita.
- Decisione: nessun DROP, DELETE, UPDATE, alter, migrazione o cancellazione storage. Per completare F0-03 serve autorizzazione esplicita a riattivare Supabase e poi verifica dei bucket/oggetti; inoltre serve un piano backup/rollback.


### DEP-OFFLINE-009 — Dati offline presenti nel database remoto

- Stato: **Verificato — blocco alla rimozione**
- Neon WillPlayIQ / branch production contiene 31 sessioni, 1.345 frame e 26 risultati nella pipeline video_analysis_*; esiste inoltre analysis_job, attualmente senza righe.
- Le 31 sessioni sono tutte UPLOADED, senza processed_at, error_message o retry, nonostante 26 risultati siano collegati a 26 sessioni distinte. I dati non possono essere considerati vuoti o scartabili.
- media_assets contiene 23 record ed è referenziata da esercizi, messaggi, feed ufficiale e CV highlights. Non rimuovere la tabella o gli oggetti storage come parte della pulizia offline.
- Il progetto Supabase MVPIQ è INACTIVE; bucket, oggetti e policy non sono stati ispezionati e non è stata eseguita alcuna riattivazione.
- Decisione: nessuna cancellazione o migrazione dei dati finché non è chiarita la discrepanza degli stati, non sono verificati i path reali in Supabase e non è predisposto backup/rollback.
- Evidenza completa: [mappatura dipendenze e audit Neon](https://github.com/robmir77/mvpiq-hoops-backend/blob/Validation-1.0/Documentazione/MAPPATURA_DIPENDENZE_ANALISI_OFFLINE.md), sezione 13.


### F0-04 — Deployment Render — aggiornamento 21 dicembre 2026

- Servizio: `mvpiq-hoops-backend-1`; URL: https://mvpiq-hoops-backend-1.onrender.com/.
- L'utente ha cambiato il branch di build da `main` a `Validation-1.0`.
- La dashboard mostra l'ultimo deployment completato (indicatore verde), trigger `Branch updated`, durata 3m 39s e commit `1ccac670d4bc3eed6c48cb12883d132c8f44cfcd`, messaggio `docs: record Render deployment for external consumer audit`.
- Lo SHA completo fornito dall'utente coincide con il commit del repository backend su `Validation-1.0`. Il deployment è quindi associato al branch di lavoro e al commit atteso.
- Il precedente errore DNS/accessibilità del runtime web non dimostrava un disservizio Render; la dashboard costituisce ora evidenza diretta del deployment completato.
- Restano da verificare: salute runtime e log di accesso, uso di `/api/analysis/*), distinzione delle route condivise `/api/videos/*), worker/cron, DB effettivamente collegato e base URL nelle build mobile distribuite/negli altri client.
- Non copiare segreti o valori sensibili delle variabili d'ambiente nel registro.
- Stato: **F0-04 parziale**. Branch e commit del deployment verificati tramite dashboard e SHA; consumer esterni e dipendenze operative runtime ancora da verificare. Nessuna modifica applicativa, DB o variabili d'ambiente è stata eseguita.


### F0-01 — Inventario ricorsivo dell'albero Git — prima tranche

- Branch verificato: `Validation-1.0`; head consultato: `04525b5338aa4e38f072d2e34b69cfec8710eeae`.
- L'albero Git ricorsivo restituisce 1.450 file tracciati (risposta non troncata).
- Rilievo: 1.136 percorsi risultano sotto `local/AppData/Local`, prevalentemente cache Metro e dati temporanei dell'emulatore Android. Sono candidati a igiene repository, ma non vengono rimossi in questa fase: occorre controllare origine, eventuali script/benchmark e regole `.gitignore`.
- Sono inoltre presenti `google-services.json` e vari asset/modelli: non sono classificati come obsoleti dal solo nome. La configurazione Firebase va trattata con attenzione e non copiata nei report.
- Questa è una ricognizione dell'albero dei nomi Git, non una scansione completa del contenuto dei 1.450 file né una ricerca locale di tutti i riferimenti. F0-01 resta **parziale**.
- Nessun file applicativo o asset è stato modificato o eliminato.

### BACKLOG — Verifica e gestione della chiave JWT privata

- Elemento: `src/main/resources/privateKey.pem`.
- Decisione dell'utente: **non cancellare né spostare il file in questa fase**; mantenerlo dov'è e inserirlo nel backlog.
- Motivazione tecnica già rilevata: `application.properties` contiene il riferimento `smallrye.jwt.sign.key.location=privateKey.pem`; una rimozione isolata potrebbe interrompere la firma JWT.
- Attività futura: verificare se la chiave è reale/attiva o solo di test, quali ambienti la utilizzano, se è stata esposta nella cronologia Git e se la configurazione Render usa lo stesso materiale. Definire poi un piano controllato di rotazione/revoca e migrazione verso secret/env, con test di login e verifica dei token prima di qualsiasi rimozione.
- Stato: **BACKLOG — DEFERRED**. Nessuna modifica al file, alla configurazione JWT o ai segreti è stata eseguita.




### 16. Aggiornamento — migrazione workout, call-site video e Trainer (21 dicembre 2026)

**BE — migrazione locale camera workout**
- File locale non tracciato: `src/main/resources/db/migration/V20261111__add_camera_position_to_workout_sessions.sql`.
- Contenuto: aggiunge `camera_position VARCHAR(10)` nullable, `camera_device_id VARCHAR(255)` nullable e CHECK `chk_workout_sessions_camera_position` (NULL, `back`, `front`).
- Query read-only su Neon WillPlayIQ / branch `production` / database `neondb`: colonne e CHECK risultano già presenti con definizioni corrispondenti.
- Esito: non rieseguire la migration; preservarla perché riguarda il workout. Il file non è ancora tracciato da Git. Non è stata stabilita la provenienza dell'applicazione né verificato che il DB Render sia lo stesso. Nessuna modifica DB/file eseguita.

**FE — feature videoAnalysis**
- `AppNavigator` registra home, recorder e processing; `DynamicTabNavigator` associa `video_analysis` alla home.
- `SubscriptionsScreen` usa `getVideoAnalysisLimits`; `useFirebaseNotifications` contiene una destinazione `VideoAnalysis`.
- Processing naviga a `VideoResult`, route non registrata nello stack root; `TrainingNavigator` la registra ma non risulta montato nel grafo root verificato.
- Il flusso FE legacy è ancora collegato e non può essere eliminato senza rimuovere/disconnettere i consumer di navigazione, tab dinamica, subscription, notifiche e API. Upload/media generico va trattato separatamente.
- `VideoAnalysisRecorderScreen` mostra warning di migrazione camera VisionCamera v5 non completata. L'hook workout `useVideoRecording.ts` è distinto e non chiama le API `/analysis/*` o `/videos/upload`.

**FE — Trainer/Scouting**
- `ScoutingScreen` importa da `trainer.api.ts` `searchTrainers` e i tipi `TrainerProfile`/`TrainerSpecialization`.
- `useTrainer` e `TrainerProfileScreen` usano le API CRUD del profilo; la raggiungibilità della schermata non è dimostrata dalla ricerca eseguita.
- Non eliminare l'intero `trainer.api.ts` o i tipi condivisi: prima separare ricerca usata dallo scouting e CRUD del profilo. Verificare navigation e consumer esterni prima di rimuovere screen/hook.

**FE — file temporanei tracciati**
- `git ls-files` mostra percorsi tracciati in `local/AppData/Local/Temp`, inclusi cache Metro e file crash Android Emulator.
- Il `.gitignore` non contiene regole per `local/`. La directory è candidata a pulizia repository, ma nessun file va rimosso finché non sono distinti artefatti temporanei, dati intenzionali, script e riferimenti. Nessuna modifica a `.gitignore` eseguita.

**BE — call-site indiretti**
- `AchievementService` usa `VideoAnalysisSessionRepository.countByUserId` per dati/achievement video.
- `RankingCalculationService` usa `VideoAnalysisSessionRepository.findByUserId`.
- `SubscriptionResource`/`SubscriptionService` contengono limiti video.
- `NotificationService` contiene `sendVideoAnalysisCompletedNotification`; la ricerca fornita non ha trovato un call-site.
- Prima della rimozione del repository/entità occorre decidere e disaccoppiare achievement, ranking, quote e notifiche. Nessun codice applicativo modificato.

**Stato:** audit statico incrementato; Fase 0 non chiusa. Evidenze da output PowerShell dell'utente e query Neon read-only. Nessun test runtime, nessuna cancellazione, nessuna modifica DDL/DML, nessuna riattivazione Supabase.


## 21 dicembre 2026 — audit FE e riallineamento API

- Mobile `Validation-1.0`: normalizzazione envelope `ApiResponse` nei moduli exercises, scouting, ranking, trainerFollow, subscriptions e notifications.
- Workout analytics: risposta zone BE object → array FE; shot point analytics → modello consumato da StatsScreen.
- Backend workout analytics: hot/cold ora filtrate per sessione e ownership; test unitari aggiunti.
- Training: `getTrainingStats` allineato alla risposta diretta; azione di avvio sessione resa esplicitamente non disponibile; card offline video rimossa.
- Gamification: endpoint badge allineato al backend e payload `AthleteBadge` normalizzato.
- Push notifications: destinazioni aggiornate ai route names registrati.
- Rimossa la feature FE `videoAnalysis` legacy; preservati workout live e media condivisi.
- Test mobile aggiunti, non ancora eseguiti localmente; CI mobile appena introdotta.


- Profilo atleta: verificato il percorso GET/PUT profilo, upload immagine, posizioni e CV; corretti gli helper atleta che assumevano un envelope non restituito dal backend; aggiunti test.


- CI mobile sul commit `c4a9a188cc43d99bf96b93ae89bfcbe119d03751`: `Mobile Tests` conclusa con successo — 20 suite, 292 test passati. Il mock Expo mancante nel test profilo è stato aggiunto.


## 21 dicembre 2026 — Allineamento safe area Android con Tender Intelligence

- Repository di riferimento: `robmir77/tender-frontend-mobile`, branch `main`; stack Expo 58 / React Native 0.88.
- Il pattern effettivo Tender usa `SafeAreaProvider` root e `useSafeAreaInsets()` per dimensionare la tab bar. Non è stata trovata una gestione esplicita del colore/contrasto della navigation bar Android.
- MVPiQ, branch `Validation-1.0`, usava un `SafeAreaView` root con padding Android fisso 20 dp e una tab bar con altezza 95/padding inferiore 35 fissi.
- Intervento: provider safe-area a livello root; rimossi padding e wrapper root fissi; tab bar resa inset-aware con altezza 66 + inset inferiore e padding inferiore adattivo.
- File: `src/app/App.tsx`, `src/features/navigation/components/DynamicTabNavigator.tsx`.
- Nessuna modifica a route, schermate o codice nativo generato. Nessuna dipendenza aggiunta.
- Stato: **modifica sorgente da validare**. Typecheck, test, build Android e prove su Samsung Android 15 (3 tasti e gesture) non ancora eseguiti.
- Dettagli e limiti: [Gestione safe area e barra Android](GESTIONE_SAFE_AREA_ANDROID.md).


## 21 dicembre 2026 — feedback tiro manuale e riallineamento VisionCamera v5

- Workout: i pulsanti manuali continuano a inviare esplicitamente `MADE` per **Canestro** e `MISS` per **Mancato**. Dopo il completamento della registrazione tramite Runtime, la schermata riafferma il risultato selezionato per il feedback visivo, evitando che un callback concorrente del tracking automatico lasci visualizzato l'esito opposto.
- Non è stata modificata la classificazione automatica dei tiri né la semantica dei risultati salvati dal Runtime.
- Subscription screen: eliminato il riferimento residuo a `getVideoAnalysisLimits` e il contatore della vecchia analisi video offline, non più disponibile.
- Camera API: allineati i call-site workout alla VisionCamera 5.2.3. Rimossa la Formats API non più presente in v5 (`device.formats` e prop `format`); le risoluzioni sono lette da `getSupportedResolutions('video')`, gli intervalli FPS da `supportedFPSRanges` e il vincolo FPS resta espresso tramite `constraints`.
- File FE: `WorkoutSessionScreen.tsx`, `WorkoutControls.tsx` (nessuna modifica ai pulsanti), `WorkoutSessionRuntime.ts` (nessuna modifica alla logica di persistenza), `ShotFeedback.tsx` (nessuna modifica alla mappatura), `CalibrationScreen.tsx`, `useCameraPipeline.ts`, `useWorkoutVisionPipeline.ts`, `SubscriptionsScreen.tsx`.
- Commit sorgente: `d054196` (feedback manuale); `9cee452` (pulizia residui e migrazione camera).
- Stato verifiche al momento dell'aggiornamento: controllo Jest GitHub Actions sul commit `9cee452` avviato ma ancora in coda; typecheck locale e build/device test non ancora eseguiti. Non considerare la correzione validata sul dispositivo fino al collaudo.


## 21 dicembre 2026 — completamento fix TypeScript VisionCamera

- Dopo il typecheck locale, corretti gli ultimi quattro errori residui:
  - `CalibrationScreen.tsx`: uso dei campi effettivi `min` e `max` degli intervalli FPS VisionCamera, senza proprietà non presenti nel tipo `Range`.
  - `useWorkoutVisionPipeline.ts`: rimosso l'ultimo riferimento alla variabile `format`, già eliminata dall'interfaccia e dall'hook camera.
- Commit: `de973d0` e `e3174f9` su `Validation-1.0`.
- Verifica successiva richiesta: rieseguire `npx tsc --noEmit` dalla root mobile e poi `npm test -- --runInBand`.
- I workflow Jest avviati sui commit di correzione risultano ancora in coda al momento della registrazione. Nessuna build Android né prova su dispositivo è stata eseguita.


## 21 dicembre 2026 — selezione modalità camera nella calibrazione workout

- La schermata di calibrazione ora consente di cambiare modalità di inquadratura direttamente prima della conferma: Angolo 45°, Laterale e Frontale.
- La scelta aggiorna dinamicamente overlay, titolo e istruzioni; la modalità effettiva viene usata anche nel payload di creazione sessione e nella navigazione al workout.
- Quando si cambia modalità, vengono invalidati i punti e l'eventuale calibrazione/rilevamento rim precedenti: una calibrazione eseguita per un'altra angolazione non viene riutilizzata.
- File: `src/features/workouts/screens/CalibrationScreen.tsx`.
- Stato: modifica sorgente non ancora sottoposta a typecheck, Jest, build Android o prova su dispositivo. La verifica manuale dovrà coprire tutte e tre le modalità e HALF/FULL court.
