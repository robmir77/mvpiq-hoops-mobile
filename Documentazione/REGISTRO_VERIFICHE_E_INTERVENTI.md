# Registro verifiche e interventi — MVPiQ Hoops

> Documento di lavoro condiviso tra mobile e backend. Non descrive il comportamento desiderato: registra verifiche sul branch `Validation-1.0` e anomalie da approfondire.  
> Regola: prima si verifica il codice e il contratto effettivo; solo dopo si aggiorna la documentazione o si pianifica una modifica software. Nessuna anomalia qui elencata autorizza automaticamente una modifica al codice.

## Baseline verificata

- Mobile: `robmir77/mvpiq-hoops-mobile`, branch `Validation-1.0`, commit esaminato `6aa58d93`.
- Backend: `robmir77/mvpiq-hoops-backend`, branch `Validation-1.0`, commit esaminato `0e530c21`.
- Le verifiche sono state condotte sui file versionati in GitHub. Non attestano eventuali modifiche locali non pushate, né sostituiscono test d'integrazione o runtime.

## Stato e priorità

- **Confermato:** contraddizione o incompatibilità direttamente visibile nei sorgenti esaminati.
- **Da verificare:** evidenza parziale; occorre seguire chiamanti, configurazioni, test o runtime prima di classificare.
- **Documentazione:** correggere la descrizione senza modificare il comportamento software.
- **Software:** possibile intervento sul codice, da decidere separatamente.

## 1. Contratti API mobile ↔ backend

### API-WORKOUT-001 — Endpoint batch shot assente nel resource esaminato
- Stato: **Confermato — Software/contratto**
- Mobile: `src/features/workouts/api/workouts.api.ts` invia `POST /workouts/sessions/{sessionId}/shots/batch?userId=...` tramite `addShotEventsBatch()`.
- Backend: `WorkoutResource.java` espone `POST /sessions/{sessionId}/shots`, ma nel resource esaminato non è presente `/shots/batch`.
- Impatto: la chiamata batch mobile non ha un handler corrispondente in `WorkoutResource`; verificare se esista un'altra Resource prima di concludere che l'endpoint sia globalmente assente.
- Prossimo controllo: ricerca globale backend per `shots/batch`; verificare se `addShotEventsBatch()` è effettivamente chiamata nell'app.
- Non modificare prima di completare questi controlli.

### API-WORKOUT-002 — Endpoint career stats non coerente
- Stato: **Confermato — Software/contratto**
- Mobile: `getCareerStatistics()` chiama `GET /workouts/player/analytics/career-stats?userId=...`.
- Backend: `ShotAnalyticsResource.java` espone `GET /api/workouts/{sessionId}/analytics/career-stats`, con `sessionId` nel path.
- Impatto: i due percorsi non coincidono. Occorre stabilire il contratto voluto e verificare eventuali ulteriori Resource.
- Prossimo controllo: ricerca globale backend e mobile per `career-stats`; verificare chiamanti UI e test.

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

## 5. Documentazione da riallineare

1. Sostituire il catalogo API duplicato in `README.md` e `ANALISI_BACKEND.md` con una sola fonte canonica.
2. Separare API REST, DTO, sicurezza e WebSocket.
3. Separare pipeline di elaborazione effettivamente eseguite da servizi/algoritmi presenti ma non necessariamente collegati.
4. Distinguere comportamento implementato, comportamento testato, comportamento osservato su dispositivo e funzionalità pianificate.
5. Conservare `REAL_TIME_GAME_ANALYSIS.md` come specifica progettuale, non come descrizione di una feature già implementata.

## 6. Prossimi controlli da completare

- Ricerca globale backend per `shots/batch` e `career-stats`.
- Ricerca globale dei chiamanti di `WorkoutLiveSocket.pushStats()`.
- Verifica end-to-end di tutti i campi e gli enum tra `workouts.types.ts`, API mobile, DTO backend e modelli.
- Inventario completo di tutte le API mobile con confronto automatico/manuale delle Resource backend.
- Verifica dei test d'integrazione e, dove necessario, prova su backend avviato.
- Verifica della configurazione effettiva per profilo e della rotazione dei segreti.

## Regola di aggiornamento

Ogni voce deve essere aggiornata con: stato, evidenza (file/metodo), impatto, decisione presa, eventuale test di verifica e commit che risolve il problema. Quando un punto è risolto, non cancellarlo: spostarlo nella sezione delle verifiche completate mantenendo la traccia.
