# Piano di pulizia coordinata FE/BE — MVPiQ Hoops

**Branch di lavoro:** `Validation-1.0` in entrambi i repository  
**Documento canonico condiviso:** repository mobile, `Documentazione/PIANO_PULIZIA_COORDINATA_FE_BE.md`  
**Stato:** esecuzione coordinata in corso; modifiche applicative FE e riallineamenti contrattuali già registrati  
**Baseline Git verificata:** mobile `bb587c2348a772c08ede8c8fb9f6025bcc8c13ec`; backend `382acdc1c46f1ca38ace8930bb8fcdc11d11a51c`.

## 1. Obiettivo e vincoli

Ridurre il codice legacy e riallineare frontend e backend senza compromettere il workout live, senza perdere algoritmi riutilizzabili e senza rimuovere API o dati prima di averne verificato tutti i consumer.

Vincoli non negoziabili:
- Il workout live FE resta il percorso di riferimento e non deve subire regressioni.
- L'analisi del tiro offline nel backend è stata dichiarata obsoleta: la sua rimozione è l'obiettivo, ma deve essere preceduta dal recupero e dalla valutazione degli algoritmi utili.
- L'analisi del tiro attuale è nel frontend. Non ricostruire nel backend una seconda pipeline di analisi.
- Il filtro tracking FE attuale va preservato. Il vecchio `KalmanBallFilterDTO` backend, con guadagno fisso, non va portato nel FE come sostituto.
- Nessuna modifica applicativa, cancellazione di file, endpoint, tabelle o dati finché la relativa fase non è stata verificata e autorizzata.
- Non rimuovere componenti condivisi sulla sola base del nome o della cartella: ogni dipendenza deve avere una mappa di chiamanti.
- Tutte le modifiche Git di questo lavoro devono restare su `Validation-1.0`.

## 2. Classificazione iniziale dei moduli

| Area | Stato rilevato | Trattamento pianificato | Vincolo |
|---|---|---|---|
| Workout live FE e API workout BE | Percorso principale collegato | **Preservare**; intervenire solo per bug/contratti verificati | Nessun refactoring opportunistico durante la pulizia |
| `BallTrackingEngine` FE | Tracking live attuale, con predizione e guadagno adattivo | **Preservare** e usare come baseline | Non sostituire con il vecchio DTO BE |
| `BallTrajectoryAnalyzer` FE | Analisi temporale e candidati release/apice | **Preservare**; valutare integrazione con metriche geometriche/fisiche | Non confonderlo con un fit parabolico |
| Algoritmi BE di parabola e metriche | Presenti nella pipeline offline; correttezza fisica/coordinate non certificata | **Recuperare, validare e selezionare** prima di un eventuale porting | Nessuna formula va copiata senza test numerici |
| `KalmanBallFilterDTO` e tracking offline BE | Filtro semplificato associato al tracking su frame | **Non portare** nel workout; valutare rimozione con la pipeline offline | Prima verificare che non abbia consumer esterni |
| Pipeline `VideoAnalysis*` BE | Analisi offline legacy | **Dismettere** dopo recupero algoritmi e mappa dipendenze | Resource, servizi, DTO, entità, repository, job, storage e test |
| Feature mobile `videoAnalysis` | Dismessa dal FE: cartella, route, stack e notifiche offline rimossi | **Rimossa** | Workout live, `useVideoRecording.ts` e media generici preservati |
| `MediaResource` e media asset | Upload video usato dal flusso legacy; possibili altri consumer | **Verificare e separare** il media generico dall'analisi offline | Mantenere se usato da CV, highlights o altre feature |
| Social Feed e Teams | Schermate non collegate alla navigazione verificata; Resource corrispondenti non trovate | **Candidati alla rimozione** dopo ricerca consumer esterni e verifica servizi | Nessuna cancellazione basata solo sull'audit statico |
| Trainer Profile classico | Non collegato; distinto da Trainer Follow | **Candidato alla rimozione** | Preservare `trainerFollow` e Trainer Clients |
| Trainer Follow / Trainer Clients | Collegato a schermata e Resource | **Preservare** | Non confondere con `trainer.api.ts` legacy |
| Badges | Schermata amministrativa registrata; path FE non corrispondenti a GamificationResource | **Decisione funzionale e riallineamento contratto** | Verificare ruolo, sezioni e consumer prima di rimuovere |
| Training classico / AI Training | Schermate mappate, con mismatch e azioni incomplete | **Preservare in prima istanza; correggere contratti e navigazione** | Non rimuovere sulla base del solo flag unsupported |
| `TrainingNavigator` | Definito ma non montato nel grafo verificato | **Decidere se ripristinare o eliminare** dopo inventario route | Non basare navigazione attiva su uno stack non montato |
| `FEATURE_FLAGS` / `UNSUPPORTED_FEATURES` | Non governano direttamente la `SCREEN_MAP` dinamica | **Riallineare configurazione e documentazione** dopo decisione feature | Prima definire semantica unica e consumer dei flag |

## 3. Sequenza operativa e criteri di uscita

### Fase 0 — Congelamento della baseline e inventario puntuale

1. Confermare HEAD di entrambi i repository su `Validation-1.0`.
2. Inventariare file e package coinvolti, inclusi test, configurazioni, asset e documentazione.
3. Per ogni simbolo candidato alla rimozione, ricercare import, riferimenti, reflection, stringhe di route, navigation, job schedulati, CDI injection, configurazioni, query SQL e chiamanti indiretti.
4. Registrare per ogni elemento: repository/percorso, chiamanti, dipendenze in ingresso/uscita, stato UI, endpoint, persistenza, test e decisione.
5. Individuare i consumer esterni noti (app distribuite, servizi, script, dashboard, integrazioni) prima di rimuovere API pubbliche.

**Uscita richiesta:** matrice file→dipendenze→decisione completa e revisione delle eccezioni. Nessuna modifica software.

### Fase 1 — Recupero algoritmi utili dal backend

Analizzare in isolamento:
- `TrajectoryService`: estrazione arco, identificazione apice/discesa, fit polinomiale di secondo grado, costruzione arco fisico e arco ideale;
- `ShotMetricsService`: angoli, altezza arco, errore di fit, velocità, lunghezza traiettoria, difficoltà e deviazione dall'arco ideale;
- `ShotAnalysisService` e `ShotContext`: orchestrazione, coordinate normalizzate/pixel/world, scala ricavata dal ferro, distanza e trasformazioni;
- eventuali smoothing, stabilizzazione release-frame e filtri anti-salto.

Per ogni algoritmo produrre una scheda con:
1. formula esatta e sorgente;
2. input, output, unità e sistema di coordinate;
3. assunzioni e costanti;
4. casi limite e gestione dati insufficienti;
5. dipendenze backend;
6. confronto con dati/frame di riferimento;
7. test numerici indipendenti e tolleranze;
8. decisione: portare, riscrivere, scartare o mantenere solo come riferimento.

**Punto critico:** le conversioni di `ShotContext` (scala da diametro ferro, aspect ratio, coordinate normalizzate e world) non sono ancora certificate. Prima di portare formule, ricostruire dimensionalmente le equazioni e verificarle con casi sintetici noti.

**Uscita richiesta:** specifica algoritmica validata, con formule e test di riferimento. Non è ancora autorizzato cancellare il codice sorgente backend.

### Fase 2 — Progettazione e integrazione FE nel workout

1. Confrontare le metriche candidate con `BallTrajectoryAnalyzer`, `ShotDetectionEngine` e il tracking esistente.
2. Separare la logica di calcolo pura dalla logica di sessione/UI.
3. Progettare input basati su osservazioni FE reali e timestamp; evitare dipendenze dai frame/file o dai DTO backend legacy.
4. Definire come associare release, arco ascendente, apice, discesa e ferro senza bloccare il loop camera.
5. Implementare solo gli algoritmi selezionati, in moduli FE isolati e testabili.
6. Aggiungere unit test con traiettorie sintetiche, coordinate note, rumore, frame mancanti, FPS variabile e outlier.
7. Integrare nel workout dietro un percorso controllato, preservando il tracking attuale e misurando latenza/FPS.
8. Eseguire regressione su device: camera, overlay, tracking palla/player, rilevamento tiro, persistenza e ripresa sessione.

**Uscita richiesta:** algoritmi FE testati e integrati, nessuna regressione rispetto alla baseline workout. La rimozione BE non inizia prima di questa uscita, se gli algoritmi sono stati selezionati per il porting.

### Fase 3 — Dismissione coordinata della feature offline

#### Frontend
- Mappare l'intera feature `src/features/videoAnalysis`: schermate, hook, API, upload, tipi, navigation e test.
- Stabilire se la feature video upload/analisi viene rimossa integralmente oppure se resta un prodotto separato senza analisi tiro backend.
- Rimuovere o disconnettere solo i consumer delle route offline dopo la decisione.
- Verificare `video_analysis`, `VideoRecorder`, `VideoProcessing`, `VideoResult` in tutti i navigator e deep link.
- Non rimuovere `MediaResource`, upload generico, `MediaAsset` o storage condiviso finché non è dimostrato che nessun'altra feature li usa.

#### Backend
- Mappare e poi dismettere `VideoAnalysisResource` e i servizi esclusivi del processing offline.
- Mappare `VideoAnalysisFrame`, `VideoAnalysisResult`, `VideoAnalysisSession`, relativi DTO, enum, repository e relazioni.
- Mappare `ShotAnalysisService`, `TrajectoryService`, `ShotMetricsService`, `BallTrackingService`, `PoseTrackingService`, `VideoAnalysisAIService` e dipendenze una per una.
- Verificare modelli ONNX, file in `models/`, FFmpeg, job asincroni, executor, scheduler, configurazioni e dipendenze Maven.
- Separare codice esclusivo da utility/servizi condivisi. Non rimuovere componenti usati dal workout, media, CV o altri domini.
- Verificare migrazioni e dati persistiti. Nessun DROP o cancellazione dati nella prima modifica: prima definire strategia di compatibilità, backup, retention e migrazione reversibile.
- Rimuovere le route offline solo dopo che i consumer FE sono stati disconnessi e che non esistono client esterni da supportare.

**Uscita richiesta:** FE e BE non dipendono più dal contratto offline; media generico e workout restano integri; dati e migrazioni hanno una strategia esplicita.

### Fase 4 — Pulizia dei moduli non integrati e riallineamento contratti

Procedere separatamente dal refactoring vision:
- Social e Teams: chiudere verifica consumer esterni; poi rimuovere in modo coordinato schermate, hook, API, tipi e codice backend eventuale (se trovato in infrastrutture esterne, gestire separatamente).
- Trainer Profile classico: verificare consumer esterni; preservare Trainer Follow/Trainer Clients.
- Badges: decidere se mantenere la schermata amministrativa; in caso positivo riallineare endpoint, ID player/user, envelope e autorizzazioni.
- Training classico e AI Training: verificare DTO/envelope, richiesta regenerate, lista programmi, stats e azioni UI.
- TrainingNavigator: decidere se ripristinarlo o rimuoverlo e correggere i riferimenti a VideoAnalysisHome/VideoResult.
- FEATURE_FLAGS/UNSUPPORTED_FEATURES: definire un solo significato operativo e allineare la navigazione dinamica; i flag non devono restare una fonte ambigua.
- Endpoint workout `shots/batch`: eliminare solo dopo ricerca globale conclusiva e conferma che nessun consumer esterno lo usi; il percorso live corrente basato su eventi singoli e `frames/batch` va preservato.

**Uscita richiesta:** ogni feature è classificata come attiva, disabilitata intenzionalmente o rimossa; nessuna route dichiarata supportata senza handler/contratto coerente.

### Fase 5 — Verifica finale e documentazione

- Unit test FE e BE pertinenti; test d'integrazione API; smoke test su backend avviato.
- Test device per il workout e la nuova analisi parabola/metriche.
- Verifica che il backend non contenga più pipeline offline o route dismesse, salvo eventuali compatibilità documentate.
- Ricerca globale finale di simboli, route e file rimossi.
- Controllo migration, schema, storage, asset, configurazioni e dipendenze.
- Aggiornare documenti canonici, API REST, architettura vision, README locali e registro con commit e prove.
- Ogni fase deve avere commit separato e reversibile; non accorpare porting algoritmi, rimozione offline e pulizia feature non correlate in un unico commit.

## 4. Ordine consigliato dei commit

1. `audit: complete legacy dependency matrix` — solo inventario/documentazione.
2. `vision: validate legacy trajectory and shot metrics` — test e specifica algoritmica, senza rimozione BE.
3. `vision: port selected trajectory metrics to workout` — FE isolato, testato e misurato.
4. `video-analysis: detach legacy mobile flow` — solo dopo decisione sul prodotto video.
5. `backend: remove offline shot analysis pipeline` — Resource/servizi/DTO esclusivi, dopo verifica consumer.
6. `cleanup: remove confirmed orphaned mobile modules` — Social/Teams/Trainer Profile ecc., in commit distinti.
7. `api: reconcile feature contracts and flags` — per dominio, senza modifiche globali indiscriminate.
8. `docs: finalize coordinated cleanup record` — stato finale e verifiche.

L'ordine effettivo può cambiare solo se la mappa dipendenze dimostra un prerequisito diverso.

## 5. Criteri di accettazione

La pulizia è conclusa solo quando:
- workout live mantiene tracking, overlay, shot detection, queue/outbox e sincronizzazione;
- gli algoritmi FE scelti sono coperti da test numerici e regressione su device;
- nessun client mobile ancora attivo invoca le route offline rimosse;
- nessun servizio, migration, asset o job legacy viene cancellato senza averne verificato dipendenze e dati;
- i moduli mantenuti hanno route, payload, envelope e permessi coerenti;
- ogni modulo rimosso non ha riferimenti residui nei due repository e consumer esterni noti sono stati gestiti;
- documentazione e registro descrivono il codice effettivo e riportano commit/test.

## 6. Stato di esecuzione

| Fase | Stato |
|---|---|
| Audit API e call-site statico | Completato nelle tranche registrate nel registro |
| Piano coordinato FE/BE | **Fase 0 avviata; audit statico backend e prima mappa FE/BE documentati** |
| Mappa dipendenze pipeline offline | Mappa statica approfondita documentata; F0-01 parziale, F0-02 mappatura principale verificata, F0-03 Neon verificato (dati offline presenti), Supabase Storage bloccato perché progetto MVPIQ INACTIVE, F0-04 parziale su consumer esterni |
| Validazione formule e coordinate parabola/metriche | Da completare |
| Porting algoritmi FE selezionati | Non iniziato |
| Dismissione FE/BE offline | Non iniziata |
| Pulizia moduli non integrati | Non iniziata |
| Test finali runtime/device | Da eseguire |

**Nota di autorizzazione:** questo documento pianifica il lavoro. Non autorizza automaticamente modifiche al codice, cancellazioni di file o endpoint, modifiche DB o migrazioni distruttive. La Fase 0 è in corso: la mappa statica e l'esito delle quattro verifiche sono documentati in [MAPPATURA_DIPENDENZE_ANALISI_OFFLINE.md](https://github.com/robmir77/mvpiq-hoops-backend/blob/Validation-1.0/Documentazione/MAPPATURA_DIPENDENZE_ANALISI_OFFLINE.md) e nel [registro verifiche](REGISTRO_VERIFICHE_E_INTERVENTI.md). Restano aperte la scansione locale globale, l'ispezione di Supabase Storage (previa autorizzazione esplicita, perché il progetto è INACTIVE) e la verifica dei consumer esterni/runtime. L'ispezione Neon è stata completata in sola lettura e documentata.


### Aggiornamento F0-03 — 21 dicembre 2026

L'ispezione read-only del database Neon è stata eseguita sul progetto WillPlayIQ, branch production, database neondb. Il database contiene 31 sessioni offline, 1.345 frame, 26 risultati e 5 tipi; analysis_job è vuota. Tutte le sessioni risultano UPLOADED e senza processed_at, pur essendoci risultati associati: la discrepanza deve essere chiarita prima di rimuovere o archiviare dati.

La tabella media_assets contiene 23 record ed è collegata anche a esercizi, messaggi, feed ufficiale e CV highlights: è condivisa e va preservata. Le tabelle workout restano separate.

Il progetto Supabase MVPIQ è stato individuato ma risulta INACTIVE; non è stato riattivato. Bucket, oggetti e policy non sono verificati. Per completare F0-03 occorre autorizzazione esplicita alla riattivazione del progetto, che può comportare consumo/costi. L'ispezione Neon ha risvegliato il branch precedentemente archiviato e il compute può generare consumo.

**Stato Fase 0:** F0-03 è parzialmente completata (Neon sì, Supabase Storage no). F0-01 e F0-04 restano parziali. Nessuna modifica applicativa, DDL/DML, cancellazione o migrazione è stata eseguita.


### Aggiornamento F0-04 — deployment Render verificato dalla dashboard

L'utente ha modificato la sorgente di build del servizio Render `mvpiq-hoops-backend-1` dal branch `main` a `Validation-1.0`. La dashboard mostra l'ultimo deployment con stato completato (indicatore verde), trigger `Branch updated`, durata 3m 39s e commit `1ccac670d4bc3eed6c48cb12883d132c8f44cfcd` (`docs: record Render deployment for external consumer audit`). Lo SHA completo fornito dall'utente coincide con il commit registrato nel repository backend su `Validation-1.0`.

Questa evidenza conferma che Render ha eseguito il deployment del commit indicato dopo il cambio branch. Non certifica da sola la salute runtime di tutte le route, il collegamento effettivo al database, l'uso delle API o l'assenza di consumer esterni. F0-04 resta quindi parziale: restano da verificare log runtime/accesso, route `/api/analysis/*`, distinzione delle route media condivise `/api/videos/*`, eventuali worker/cron, binding DB e base URL delle build mobile distribuite/degli altri client. Nessun environment secret va copiato nella documentazione.

Il deployment Render va considerato ambiente operativo del branch `Validation-1.0`; non sono state modificate variabili d'ambiente, database, codice applicativo o configurazioni ulteriori.


### F0-01 — Prima ricognizione ricorsiva Git del repository mobile

Sul branch `Validation-1.0` l'albero Git ricorsivo non troncato contiene 1.450 file. Di questi, 1.136 sono sotto `local/AppData/Local`, inclusi cache Metro e dati temporanei dell'emulatore Android. Questi percorsi sono candidati a pulizia del repository, ma non vanno cancellati prima di verificare `.gitignore`, script, benchmark e uso locale. La presenza di `google-services.json` non è di per sé un'indicazione di obsolescenza e richiede trattamento prudente.

La ricognizione ha enumerato i percorsi, non letto/scansionato il contenuto di ogni file: F0-01 resta parziale. Nessuna modifica applicativa o cancellazione è stata eseguita.

### BACKLOG — Verifica e gestione della chiave JWT privata

- Elemento: `src/main/resources/privateKey.pem`.
- Decisione dell'utente: **non cancellare né spostare il file in questa fase**; mantenerlo dov'è e inserirlo nel backlog.
- Motivazione tecnica già rilevata: `application.properties` contiene il riferimento `smallrye.jwt.sign.key.location=privateKey.pem`; una rimozione isolata potrebbe interrompere la firma JWT.
- Attività futura: verificare se la chiave è reale/attiva o solo di test, quali ambienti la utilizzano, se è stata esposta nella cronologia Git e se la configurazione Render usa lo stesso materiale. Definire poi un piano controllato di rotazione/revoca e migrazione verso secret/env, con test di login e verifica dei token prima di qualsiasi rimozione.
- Stato: **BACKLOG — DEFERRED**. Nessuna modifica al file, alla configurazione JWT o ai segreti è stata eseguita.




### Aggiornamento audit — migrazione workout e call-site mobile (21 dicembre 2026)

**Migrazione locale workout**
- Il file locale non tracciato `src/main/resources/db/migration/V20261111__add_camera_position_to_workout_sessions.sql` aggiunge `camera_position VARCHAR(10)` nullable, `camera_device_id VARCHAR(255)` nullable e il CHECK `chk_workout_sessions_camera_position` che ammette NULL, `back` o `front`.
- Verifica read-only sul database Neon WillPlayIQ / branch `production` / database `neondb`: entrambe le colonne esistono con i tipi/lunghezze e nullabilità previste; il CHECK è presente con i valori previsti.
- La migrazione non va rieseguita: lo schema risulta già presente. Non è stato determinato quale processo l'abbia applicata né se Render punti allo stesso database.
- Il file locale risulta ancora non tracciato da Git. Decisione: preservarlo come migrazione workout; prima di aggiungerlo al branch, verificare stato Git completo, convenzione/versionamento migration e provenienza/applicazione. Nessuna modifica DB o al file eseguita.

**Mobile — inventario statico dei consumer video**
- `AppNavigator` importa e registra `VideoAnalysisHomeScreen`, `VideoAnalysisRecorderScreen` e `VideoAnalysisProcessingScreen`; `DynamicTabNavigator` mappa `video_analysis` su `VideoAnalysisHomeScreen`.
- `SubscriptionsScreen` usa `getVideoAnalysisLimits`; `useFirebaseNotifications` contiene una destinazione `VideoAnalysis`.
- `VideoAnalysisProcessingScreen` esegue `navigation.replace("VideoResult")`, ma la route root `VideoResult` non risulta registrata; `TrainingNavigator` registra il risultato ma non risulta montato nel grafo root verificato.
- La feature non è quindi isolata: prima di rimuoverla occorre disconnettere navigation, tab dinamica, subscriptions, notifiche, API, upload e tipi, distinguendo l'upload/media generico condiviso. La schermata risultato resta con il mismatch di navigazione già documentato.
- Il recorder segnala che la registrazione camera non è stata migrata alla VisionCamera v5; non assimilare a questo flusso l'hook workout `useVideoRecording.ts`, che è distinto e non chiama le API offline.

**Mobile — inventario Trainer**
- `ScoutingScreen` importa `searchTrainers`, `TrainerProfile` e `TrainerSpecialization` da `trainer.api.ts`.
- `useTrainer` e `TrainerProfileScreen` usano le operazioni CRUD del profilo; lo screen non è stato dimostrato raggiungibile nel grafo navigation esaminato.
- Decisione: non rimuovere `trainer.api.ts` né i tipi condivisi finché non viene separata la ricerca trainer usata dallo scouting dalle API CRUD del profilo. La schermata/hook profilo restano candidati distinti, da verificare su navigation e consumer esterni.

**Mobile — igiene repository**
- `git ls-files "local/AppData/Local"` restituisce file tracciati in `local/AppData/Local/Temp`, inclusi dati crash Android Emulator e cache Metro.
- Il `.gitignore` esaminato non contiene una regola per `local/`; contiene già regole per `.expo/`, Metro e file chiave/certificati.
- Non cancellare ancora la directory: occorre distinguere i file temporanei da eventuali dati locali intenzionalmente versionati, controllare script e riferimenti, poi pianificare una modifica separata di `.gitignore` e rimozione dei soli artefatti confermati.

**Backend — dipendenze indirette della pipeline offline**
- La ricerca statica individua dipendenze da `VideoAnalysisSessionRepository` in `AchievementService` (conteggio/hasVideoAnalysis) e `RankingCalculationService` (ricerca sessioni utente).
- `SubscriptionResource`/`SubscriptionService` espongono limiti video; `NotificationService` contiene un metodo di notifica completamento analisi, ma la ricerca effettuata non ha individuato un call-site.
- Queste dipendenze devono essere disaccoppiate o rimosse con decisione funzionale prima di eliminare entità/repository. Nessuna modifica applicativa è stata eseguita.

**Limiti della verifica**
- Risultati basati su output PowerShell fornito dall'utente, ricerca statica e query read-only Neon. Non sono stati eseguiti test runtime, prove di navigazione, verifica log Render o verifica consumer esterni.
- La Fase 0 resta aperta; non sono state eseguite cancellazioni, modifiche a codice applicativo, modifiche DDL/DML o riattivazioni Supabase.


### Decisione approvata — dismissione integrale della vecchia feature mobile videoAnalysis

**Decisione esplicita dell'utente — 21 dicembre 2026:** confermata la rimozione dell'intera vecchia funzionalità di analisi video offline dal mobile, in coordinamento con la dismissione della pipeline offline backend.

Perimetro da dismettere nel FE:
- schermate e hook esclusivi della feature `src/features/videoAnalysis`;
- route e registrazioni dedicate in AppNavigator e navigator secondari;
- mapping della tab dinamica `video_analysis`;
- client API e tipi usati esclusivamente dal flusso offline;
- upload dedicato al flusso di analisi, dopo averne separato ogni eventuale uso generico;
- collegamenti a notifiche, limiti/quota subscription e altri consumer UI;
- riferimenti, test, configurazioni e documentazione esclusivamente relativi alla feature.

Elementi esplicitamente preservati:
- workout live e analisi del tiro durante il workout;
- hook `src/features/workouts/hooks/useVideoRecording.ts`, distinto dal vecchio flusso offline e da valutare separatamente;
- `MediaAsset`, `MediaResource`, `MediaService`, storage generico e ogni consumer condiviso;
- CV, highlights, immagini profilo e altri domini media.

**Sequenza obbligatoria:** completare la mappa dei riferimenti e dei consumer; definire la disconnessione FE; verificare client esterni e uso runtime; poi rimuovere in commit separati route, consumer e moduli esclusivi. Coordinare la rimozione delle API backend soltanto dopo la disconnessione del FE e la verifica dei consumer esterni. Nessun DROP o cancellazione dati senza backup e strategia reversibile.

La decisione approva il perimetro funzionale della dismissione, ma non autorizza una cancellazione immediata e indiscriminata né modifiche al workout/media condiviso.


## 4.1 Stato esecuzione — frontend e contratti (21 dicembre 2026)

- Rimossa la feature mobile offline `videoAnalysis` e il relativo stack legacy; mantenuti workout live, registrazione workout e media generici.
- Corretto il contratto analytics workout: statistiche per zona normalizzate dal FE; hot/cold limitate alla sessione e validate per player nel BE.
- Corretto il contratto delle statistiche training: il FE ora legge il DTO diretto restituito da `TrainingResource`.
- Rimossi pulsanti/azioni senza handler nella schermata programmi trainer; avvio sessione indicato come non disponibile perché il BE non espone ancora un endpoint di avvio.
- Introdotto `unwrapApiResponse` per uniformare i moduli FE che consumano risposte backend `ApiResponse<T>`: exercises, scouting, ranking, trainer follow, subscriptions e notifications.
- Corretto l'accesso ai badge: il FE usa il path `/players/{id}/gamification/badges` e converte `AthleteBadge` nel modello UI.
- Corrette le destinazioni dei deep link push ai nomi di route effettivamente registrati.
- Aggiunti test Jest per normalizzazione API analytics workout, statistiche training e helper `unwrapApiResponse`.
- Aggiunto workflow GitHub Actions per eseguire i test mobile su push/PR a `Validation-1.0`. La prima esecuzione resta da verificare.
- La route e la pipeline offline backend restano da dismettere; gli algoritmi di parabola/metriche vanno preservati come riferimento fino alla decisione sul porting FE.
