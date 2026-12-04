# Piano di refactoring documentale — MVPiQ Hoops

**Branch di riferimento:** `Validation-1.0`  
**Ambito:** documentazione dei repository mobile e backend  
**Regola:** nessuna modifica al codice applicativo durante questo refactoring.

## Obiettivo

Costruire una documentazione canonica, completa e verificabile, separando:
- descrizione del comportamento effettivamente presente nel codice;
- contratti API e dati;
- istruzioni operative;
- specifiche di funzionalità future;
- verifiche aperte e decisioni tecniche.

I sorgenti del branch sono la fonte autorevole. I documenti esistenti sono materiale da verificare, non una fonte di verità automatica.

## Regole di manutenzione

1. Ogni documento canonico deve essere completo e aggiornato (WALL-SAFE), non una raccolta di delta.
2. Una sola fonte canonica per ciascun argomento. Gli altri file devono rimandare alla fonte, oppure essere mantenuti solo se hanno un'utilità locale specifica.
3. Non descrivere come implementato ciò che è soltanto pianificato, ipotizzato o non verificato su dispositivo.
4. Distinguere esplicitamente codice presente, flusso collegato, test automatici, verifica runtime e funzionalità future.
5. Non eliminare file finché contenuti, link e dipendenze documentali non sono stati migrati e verificati.
6. La cronologia Git conserva le revisioni precedenti; non mantenere storici incrementali nel corpo dei documenti canonici.
7. Le modifiche applicative sono fuori ambito.

## Inventario e decisioni preliminari

### Repository mobile

| File attuale | Valutazione verificata | Decisione |
|---|---|---|
| `ANALISI_UI.md` | Panoramica tecnica sintetica con stack, struttura, feature e workout. Da riallineare ai punti di ingresso reali e ridurre le sovrapposizioni con l'architettura workout/vision. | Riscrivere come panoramica mobile oppure assorbire nell'indice/architettura e sostituire con README breve. |
| `src/ARCHITECTURE.md` | Descrive il workout e la vision in modo più preciso e prudente; contiene però almeno un percorso di file da ricontrollare (`VisionEngineAdapter`). | Migrare in `Documentazione/ARCHITETTURA_WORKOUT_E_VISION.md`; verificare ogni path e call-chain. |
| `src/VISION_PERFORMANCE.md` | Procedura di misura, non catalogo di risultati. Distingue correttamente FPS camera, inferenza e propagazione dei risultati. | Conservare come documento canonico prestazioni vision, eventualmente ricollocato in Documentazione. |
| `REAL_TIME_GAME_ANALYSIS.md` | Specifica funzionale/progettuale con decisioni aperte; non è una descrizione di una feature implementata. | Conservare come specifica separata e dichiarare chiaramente lo stato pianificato. |
| `UI_DOCUMENTO_CV_CONDIVISIONE.md` | Documento UI circoscritto, con checklist e limiti. | Conservare se resta utile al lavoro UI; collegare dall'indice, evitare di duplicare architettura vision. |
| `assets/models/README.md` | Descrive registry, modelli, schema YOLO, caricamento e verifiche metadati. | Conservare vicino agli asset; verificare file, registry, script e shape reali. |
| `src/features/workouts/__tests__/README.md` | Elenco dei test workout coerente con diversi file individuati nell'albero; va verificata la completezza rispetto ai test annidati. | Conservare come README locale; aggiornare elenco e limiti. |
| `src/vision/__tests__/README.md` | Elenco dei test vision presenti nell'albero. | Conservare come README locale; aggiornare elenco e limiti. |
| `Documentazione/REGISTRO_VERIFICHE_E_INTERVENTI.md` | Registro tecnico già avviato con audit API, WebSocket, sicurezza e pipeline AI/BE legacy. | Conservare come registro operativo, separato dai documenti canonici. |
| README root | Creato come README breve con link a indice e documenti canonici. | Completato nella prima fase. |

### Repository backend

| File attuale | Valutazione verificata | Decisione |
|---|---|---|
| `ANALISI_BACKEND.md` | Documento monolitico che mescola architettura, entità, API, AI, configurazione, deployment e materiale di prodotto. La sezione AI descrive una pipeline lineare non dimostrata; include anche l'analisi offline del tiro che è stata dichiarata obsoleta. | Scomporre in documenti tematici; ricostruire ogni affermazione dai sorgenti; non copiare la pipeline offline nella documentazione del workout. |
| `README.md` | Contiene il template Quarkus, un catalogo API esteso e payload di esempio. Alcuni endpoint sono obsoleti o non allineati; ad esempio documenta `/api/workouts/sessions/active`, mentre il codice mobile/backend esaminato usa `/active-session`. Elenca anche gli endpoint `/api/analysis/*` legacy. | Riscrivere come README operativo breve dopo aver creato la documentazione canonica. Migrare gli esempi validi nei contratti e marcare/ritirare quelli legacy. |
| `models/synset.txt` | File di dati del modello, non documento Markdown. | Non trattare come documentazione e non modificare in questo refactoring. |

## Evidenze tecniche già controllate

### Mobile — workout e vision

- `WorkoutSessionRuntime` contiene una state machine e coordina il processing dei frame e la distribuzione degli eventi.
- `BallTrackingEngine` implementa un filtro di tracking con stato posizione/velocità, dt reale, guadagni adattivi, controllo outlier e TTL. Il codice usa la terminologia Kalman, ma non va descritto come filtro di Kalman matriciale senza qualificazione.
- `BallTrajectoryAnalyzer` gestisce una finestra temporale e stati di movimento (candidato, ascesa, apice, discesa); non equivale da solo al fit fisico/parabolico e alle metriche presenti nel vecchio backend.
- `ShotDetectionEngine` gestisce il rilevamento/classificazione automatica del tiro e include verifiche basate anche sulla posizione grezza.
- Sono presenti test unitari dedicati a tracking palla, analizzatore traiettoria, shot detection, runtime, omografia, outbox e vision.
- La documentazione dell'architettura deve distinguere il percorso runtime coordinato dalle responsabilità legacy ancora presenti nella schermata workout.

### Mobile — feature di analisi video legacy

Nel tree sono presenti `src/features/videoAnalysis`, API, hook e schermate. Il client invoca:
- `/analysis/types`
- `/analysis/sessions`
- `/analysis/analyze`
- `/analysis/sessions/{id}/result`

La feature non può essere ignorata nel piano di rimozione dell'analisi offline backend. La sua dismissione è un intervento coordinato futuro, non parte della modifica documentale.

### Backend — analisi offline legacy

Sorgenti verificati nel branch:
- `VideoAnalysisResource` espone base path `/api/analysis` e route `/types`, `/sessions`, `/analyze`, `/sessions/{id}/result`.
- `VideoAnalysisService`, `VideoAnalysisProcessor` e `VideoAnalysisAIService` collegano la sessione video all'elaborazione dei frame e a `ShotAnalysisService`.
- `ShotAnalysisService` orchestra `TrajectoryService` e `ShotMetricsService`.
- Sono presenti entità e repository `VideoAnalysisSession`, `VideoAnalysisFrame`, `VideoAnalysisResult`, `VideoAnalysisType`.
- Sono presenti servizi AI legacy per tracking palla, rilevamento canestro, pose, stabilizzazione, overlay e metriche. Le dipendenze e i chiamanti devono essere mappati prima di qualunque rimozione.
- `KalmanBallFilterDTO` backend usa un aggiornamento posizione/velocità molto semplificato; non va trasferito automaticamente nel workout.

### Backend — test

Nel tree del branch sono stati individuati soltanto:
- `GreetingResourceTest.java`
- `GreetingResourceIT.java`

Prima di descrivere la copertura automatica backend come estesa, verificare configurazione Maven, test profile ed eventuali test esterni/non versionati. La documentazione deve riportare i test effettivamente presenti, non test presunti.

## Matrice di lavoro

| ID | Attività | Stato |
|---|---|---|
| DOC-01 | Inventario file documentali dei due repository | Completato (tree GitHub branch verificato) |
| DOC-02 | Classificazione iniziale documenti mobile/backend | Completata |
| DOC-03 | Verifica sorgenti workout/vision mobile | Prima ricognizione completata per runtime, adapter, tracking, shot detection, modelli e feature video legacy; test device aperti |
| DOC-04 | Verifica pipeline offline backend | Prima ricognizione completata per Resource, service chain, tracking, pose, parabola e metriche; call-site globale e dipendenze condivise ancora aperti |
| DOC-05 | Audit completo REST Resource ↔ client mobile | Aperto; prosegue nel registro tecnico |
| DOC-06 | Audit DTO e payload REST | Aperto |
| DOC-07 | Audit WebSocket e configurazione | Aperto; prosegue nel registro tecnico |
| DOC-08 | Audit modello dati e migrazioni | Aperto |
| DOC-09 | Redazione documenti canonici mobile | Prima fase completata: panoramica, architettura workout/vision, prestazioni, specifica Game Analysis, UI CV, indice e README |
| DOC-10 | Redazione documenti canonici backend | Prima fase completata: architettura, route REST, DTO workout, modello dati/migrazioni, WebSocket, AI legacy, sicurezza, deployment e indice |
| DOC-11 | README root e indici | Prime versioni create in entrambi i repository; da finalizzare dopo completamento dei documenti |
| DOC-12 | Verifica link, percorsi e coerenza finale | Link Markdown relativi dei nuovi documenti controllati; nessun link relativo rotto rilevato. Restano da verificare riferimenti e contratti nel contenuto |
| DOC-13 | Rimozione/archiviazione dei documenti superati | Mobile: i duplicati migrati sono stati convertiti in rimandi. Backend: ANALISI_BACKEND.md è marcato storico e mantenuto fino alla migrazione completa |

## Sequenza di completamento

1. Completare la mappatura dei sorgenti e delle dipendenze che sostengono ogni documento.
2. Redigere i documenti canonici per argomento, usando solo affermazioni supportate dal branch.
3. Aggiornare README e indici per rendere chiaro dove si trova ogni informazione.
4. Mantenere i README locali per test e modelli quando hanno valore operativo vicino al codice.
5. Verificare link, percorsi, endpoint, nomi di classi e test citati.
6. Solo alla fine decidere quali vecchi documenti eliminare o sostituire con brevi rimandi.
7. Aggiornare questo piano e il registro delle verifiche con gli esiti e i commit.

**Stato attuale:** inventario e classificazione completati; prima fase di creazione/migrazione dei documenti canonici completata. Refactoring complessivo ancora in corso: restano contratti non-workout, audit API end-to-end, deployment, modello dati completo, verifica dei contenuti storici e controlli finali.
