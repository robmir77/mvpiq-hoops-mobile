# Architettura workout e vision — Mobile

**Branch di riferimento:** `Validation-1.0`  
**Stato:** descrizione del codice presente; i comportamenti che richiedono device sono indicati separatamente.  
**Ultima verifica documentale:** 4 dicembre 2026.

## 1. Ambito

Questo documento descrive il percorso di workout individuale che collega acquisizione camera, inferenza on-device, osservazioni vision, tracking, rilevamento dei tiri, overlay e sincronizzazione degli eventi.

La descrizione è ricavata dai sorgenti del branch. Non costituisce una certificazione end-to-end su dispositivo né una dichiarazione di accuratezza dei modelli.

## 2. Componenti e responsabilità

| Componente | Responsabilità verificata |
|---|---|
| `WorkoutSessionScreen` | Composizione della schermata e collegamento fra camera, hook vision, adapter, runtime, tracking e UI |
| `useShotTracker` | Gestione del flusso di frame e collegamento ai worker YOLO/MoveNet; alimenta le callback e gli aggiornamenti visivi |
| `useYoloWorkerAsync` | Worker asincrono YOLO attualmente selezionato dal percorso `useShotTracker` |
| `useMoveNetWorker` | Elaborazione pose e pubblicazione dei risultati tramite callback |
| `YoloDetector` | Validazione/decodifica delle detection YOLO e selezione dei candidati |
| `VisionEngineAdapter` | Adattatore fra risultati parsati dai worker e contratto `IVisionEngine`; conserva osservazioni e timestamp per canale |
| `VisionEngine` | Orchestrazione pura dei risultati già parsati; non esegue direttamente inferenza TFLite |
| `WorkoutSessionRuntime` | Stato della sessione, coordinamento del processing dei frame e dispatch degli eventi |
| `TrackingEngine` | Coordinamento del tracking palla/giocatore e della shot detection |
| `BallTrackingEngine` | Stima temporale della posizione e velocità della palla |
| `PlayerTrackingEngine` | Tracking del giocatore |
| `ShotDetectionEngine` | Rilevamento e classificazione dell'evento tiro |
| `BallTrajectoryAnalyzer` | Classificazione temporale del movimento della palla e individuazione di candidati release/apice |
| `workoutAsyncQueue` e `persistentOutbox` | Gestione asincrona e persistenza locale degli eventi critici |

## 3. Flusso runtime

Il codice contiene un percorso runtime coordinato e responsabilità legacy ancora presenti nella schermata. Non va descritto come una migrazione architetturale completata.

1. Il percorso camera/worklet produce i frame e i relativi timestamp.
2. I worker vision elaborano i frame e pubblicano risultati parsati tramite callback.
3. Le callback aggiornano l'overlay e, quando il coordinamento runtime è abilitato, aggiornano anche `VisionEngineAdapter`.
4. L'adapter mantiene separatamente le osservazioni di palla, giocatore, rim e pose, insieme ai timestamp e ai flag che distinguono nuove osservazioni da dati memorizzati.
5. Il coordinatore nella schermata pianifica `WorkoutSessionRuntime.processFrame()` solo quando il runtime è nello stato `ACTIVE` e `useRuntimeProcessingRef` è abilitato. Evita elaborazioni concorrenti e programma un nuovo passaggio se arrivano aggiornamenti durante quello corrente.
6. Il runtime acquisisce i risultati vision e invoca il percorso di tracking collegato.
7. `TrackingEngine` aggiorna tracking palla/giocatore e invoca `ShotDetectionEngine`.
8. Gli eventi prodotti dal runtime sono inoltrati ai meccanismi di coda e persistenza.

Il percorso legacy di tracking rimane nella schermata e nei relativi hook. Quando il processing runtime è attivo, la schermata salta il corrispondente ramo legacy per evitare doppia elaborazione. La presenza di entrambi i percorsi richiede cautela quando si modifica l'integrazione.

## 4. Adattamento e freschezza delle osservazioni

`VisionEngineAdapter` è un ponte temporaneo fra i worker che restituiscono risultati parsati e l'interfaccia `IVisionEngine`. Non esegue il parsing del modello.

Per ogni canale gestisce:
- ultima osservazione disponibile;
- timestamp di acquisizione;
- flag che indica se il canale è stato aggiornato;
- versione dell'aggiornamento per non perdere dati arrivati durante un passaggio di processing;
- controllo della freschezza prima di passare le osservazioni al motore.

I canali vision hanno tempi di aggiornamento indipendenti. Non si deve assumere che palla, giocatore, rim e pose siano disponibili o sincronizzati su ogni frame camera. L'adapter distingue una nuova osservazione da un dato in cache e conserva i timestamp originali delle osservazioni nuove.

## 5. Stato della sessione

`WorkoutSessionRuntime` espone gli stati:

`IDLE`, `STARTING`, `ACTIVE`, `PAUSED`, `STOPPING`, `SYNCING`, `COMPLETED`, `ERROR`.

Le transizioni sono implementate nel runtime. L'avvio della sessione non prova da solo che inferenza, tracking e dispatch eventi siano già operativi: le dipendenze devono essere collegate e il coordinamento deve essere abilitato.

Il runtime protegge `processFrame()` da chiamate concorrenti e attende il completamento del frame in-flight nel percorso di stop.

## 6. Tracking della palla

`BallTrackingEngine` mantiene uno stato di posizione e velocità e utilizza il tempo effettivo fra osservazioni (`dt`) per la predizione.

Il codice include:
- predizione a velocità costante;
- guadagno adattivo in funzione della qualità/errore della misura;
- guadagni configurati per detection perfette, buone e rumorose;
- gating degli outlier in base alla distanza e alla velocità plausibile;
- protezione e recupero da stato/predizione fuori dai limiti dell'immagine;
- TTL della predizione, con estensione durante il volo del tiro.

Il codice usa nomi e commenti riferiti a “Kalman”, ma l'implementazione visibile è un filtro leggero a stato posizione/velocità e guadagno adattivo. Non è un filtro di Kalman matriciale completo con covarianza e modello esplicito del rumore. La documentazione non deve attribuirgli proprietà non implementate.

## 7. Analisi temporale della traiettoria e shot detection

### 7.1 BallTrajectoryAnalyzer

`BallTrajectoryAnalyzer` mantiene una finestra temporale configurata e classifica il movimento in stati quali:
- `IDLE`
- `DRIBBLE`
- `SHOT_CANDIDATE`
- `SHOT_ASCENDING`
- `SHOT_APEX`
- `SHOT_DESCENDING`

Analizza direzione e durata del movimento e individua candidati di release e apice. Non implementa, da solo, un fit polinomiale della parabola, una ricostruzione balistica o un calcolo completo delle metriche fisiche del tiro.

### 7.2 ShotDetectionEngine

`ShotDetectionEngine` gestisce la logica di rilevamento e classificazione del tiro, inclusi cooldown, posizione di release, apice e verifica della discesa. Il codice usa anche la posizione grezza YOLO per alcuni controlli di discesa/attraversamento del ferro, evitando di basare ogni decisione esclusivamente sulla velocità filtrata.

Il risultato automatico interno documentato nel codice comprende `MADE`, `MISS`, `AIRBALL` o nessun risultato. Non dedurre che ogni valore del tipo applicativo `ShotResult` sia prodotto automaticamente dal detector. La registrazione manuale è un percorso distinto.

## 8. Persistenza e sincronizzazione eventi

Il runtime inoltra gli eventi critici alla coda workout. La coda e la persistent outbox gestiscono l'elaborazione asincrona e la persistenza locale, così da non dipendere esclusivamente dalla disponibilità immediata della rete.

Questa descrizione non certifica la consegna al backend in ogni scenario: retry, deduplicazione, ripresa dopo terminazione del processo e comportamento del server devono essere verificati con test mirati e prove d'integrazione.

## 9. Modelli e inferenza

La selezione dei modelli è definita da `src/vision/yoloModels.ts` e dalla configurazione applicativa. I modelli inclusi e il relativo schema sono descritti in [`assets/models/README.md`](../assets/models/README.md).

Il percorso attuale di `useShotTracker` usa il worker YOLO asincrono (`useYoloWorkerAsync`); il codice mantiene anche il worker sincrono nel repository. La presenza di un worker o il caricamento di un modello non dimostrano che le sue osservazioni arrivino fino a tracking, overlay e persistenza.

## 10. Test automatici

I test Jest presenti coprono, fra gli altri:
- state machine e coordinamento del runtime;
- tracking palla e giocatore;
- analisi temporale della traiettoria;
- shot detection;
- orchestrazione tracking;
- adapter vision, parsing YOLO e preprocessing;
- calibrazione, omografia, outbox, coda e API workout.

I README locali sono:
- [Test workout](../src/features/workouts/__tests__/README.md)
- [Test vision](../src/vision/__tests__/README.md)

I test unitari non certificano la camera reale, i worklet nativi, l'inferenza TFLite su un device specifico, il delegate, la continuità dell'overlay o la sincronizzazione remota.

## 11. Verifiche necessarie su dispositivo

Per confermare il comportamento end-to-end servono prove sul device che registrino almeno:
- frame camera e timestamp;
- invio frame ai worker e completamento inferenza;
- callback e timestamp delle osservazioni;
- freschezza dei canali nell'adapter;
- chiamate e risultati di `WorkoutSessionRuntime.processFrame()`;
- aggiornamenti di tracking e shot detection;
- overlay e dispatch/persistenza degli eventi;
- FPS, latenza, memoria, temperatura e recupero da interruzioni.

Per il metodo di misura consultare [Prestazioni vision](PRESTAZIONI_VISION.md).

## 12. Sorgenti principali

- `src/features/workouts/screens/WorkoutSessionScreen.tsx`
- `src/vision/useShotTracker.ts`
- `src/vision/useYoloWorkerAsync.ts`
- `src/vision/useMoveNetWorker.ts`
- `src/vision/VisionEngineAdapter.ts`
- `src/vision/engine/VisionEngine.ts`
- `src/features/workouts/runtime/WorkoutSessionRuntime.ts`
- `src/features/workouts/tracking/TrackingEngine.ts`
- `src/features/workouts/tracking/BallTrackingEngine.ts`
- `src/features/workouts/tracking/BallTrajectoryAnalyzer.ts`
- `src/features/workouts/tracking/ShotDetectionEngine.ts`
- `src/features/workouts/services/workoutAsyncQueue.ts`
- `src/features/workouts/services/persistentOutbox.ts`
