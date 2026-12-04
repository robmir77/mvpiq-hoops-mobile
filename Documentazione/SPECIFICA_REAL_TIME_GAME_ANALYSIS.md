# MVPiQ — Real-Time Game Analysis

> **Documento canonico di analisi funzionale e tecnica**  
> **Stato:** bozza strutturata, da validare  
> **Versione:** 0.2  
> **Ultimo aggiornamento:** 4 dicembre 2026  
> **Ambito:** nuova funzionalità dell'app MVPiQ Hoops  
> **Repository di riferimento:** `mvpiq-hoops-mobile` — branch `Validation-1.0`

---

## 1. Regola di manutenzione del documento (WALL-SAFE)

Questo file è la **fonte documentale canonica** per la funzionalità Real-Time Game Analysis.

La regola WALL-SAFE è obbligatoria:

1. Il file deve contenere in ogni momento la versione completa e aggiornata dell'analisi.
2. Ogni revisione sostituisce il contenuto precedente con il documento completo aggiornato: **non si aggiungono delta, appendici incrementali o istruzioni sparse da applicare a versioni precedenti**.
3. Le decisioni superate devono essere aggiornate o rimosse dal testo corrente, così da non lasciare indicazioni contraddittorie.
4. Le decisioni ancora da prendere devono essere chiaramente marcate come **APERTE**; le ipotesi non devono essere presentate come requisiti confermati.
5. La cronologia Git conserva le versioni precedenti. Nel repository, questo file resta l'unico documento di riferimento corrente per questa funzionalità.
6. La sezione “Storico revisioni” riporta soltanto versione, data e sintesi, non contiene specifiche obsolete.

Qualsiasi attività futura sulla funzionalità deve partire dalla lettura integrale di questo file e, quando necessario, dall'ispezione del codice realmente presente nel branch di lavoro.

---

## 2. Scopo e visione

Real-Time Game Analysis estende MVPiQ Hoops dall'analisi del gesto e della prestazione individuale all'analisi del contesto di una partita di pallacanestro.

L'obiettivo è acquisire una partita con uno smartphone Android posizionato in modo stabile, registrare il video e analizzare localmente i frame per ricavare progressivamente informazioni su giocatori, squadre, posizioni ed eventi di gioco.

La funzionalità deve essere sviluppata come **nuovo dominio applicativo**, integrato nell'app esistente ma distinto dal flusso di workout individuale.

### 2.1 Obiettivi principali

- Creare e gestire una sessione partita.
- Registrare il video della partita sul dispositivo.
- Eseguire contemporaneamente l'analisi AI dei frame.
- Rilevare e seguire i giocatori nel tempo.
- Associare i track alle squadre e, quando possibile, ai giocatori del roster.
- Calibrare il campo e rappresentare le posizioni in coordinate di campo.
- Fornire indicatori live e, in seguito, report e statistiche post-partita.
- Conservare i dati localmente e sincronizzarli con il backend MVPiQ quando disponibile.

### 2.2 Principi guida

- **On-device first:** l'analisi AI primaria avviene sul dispositivo.
- **Offline-first:** la connettività non è un prerequisito per acquisizione e analisi locale.
- **Recording-first:** la continuità della registrazione ha priorità rispetto alla frequenza dell'inferenza.
- **Architettura esistente:** la funzionalità si adatta allo stack mobile già adottato da MVPiQ.
- **Separazione dei domini:** Game Analysis non deve alterare o sostituire il flusso di workout individuale.
- **Human-in-the-loop:** l'allenatore deve poter correggere associazioni ed eventi incerti.
- **Misurabilità:** prestazioni e accuratezza devono essere verificate con test ripetibili su dispositivi e video reali.

---

## 3. Decisioni di prodotto attualmente confermate

| Area | Decisione corrente |
|---|---|
| Scenario di ripresa | Intero campo da basket |
| Posizionamento | Smartphone fisso e stabile |
| Utilizzatori | Allenatore e squadra |
| Modalità operativa | Registrazione video e analisi live contemporanee |
| Piattaforma iniziale | Android |
| Elaborazione AI | Principalmente locale sul dispositivo |
| Architettura mobile | Mantenere l'architettura attuale di MVPiQ Hoops |

Queste decisioni costituiscono la baseline corrente. Eventuali modifiche dovranno essere recepite direttamente nella versione completa del documento.

---

## 4. Vincolo architetturale: mantenere lo stack attuale

**Non è previsto un cambio dell'architettura mobile esistente.**

La nuova funzionalità deve essere progettata e implementata riutilizzando, dove tecnicamente appropriato, i componenti e i meccanismi già presenti nell'app.

### 4.1 Stack di riferimento

Il progetto mobile utilizza attualmente:

- React Native ed Expo per applicazione e interfaccia.
- VisionCamera per acquisizione e gestione della fotocamera.
- VisionCamera Worklets / worklets per il lavoro associato ai frame.
- `react-native-fast-tflite` per l'inferenza dei modelli TensorFlow Lite.
- YOLO per object detection.
- MoveNet per le funzionalità di pose estimation già presenti.
- React Native Skia per le visualizzazioni e gli overlay.
- Il backend MVPiQ esistente basato su Quarkus e PostgreSQL.

I dettagli effettivi di versioni, API e configurazione devono essere verificati nel branch prima dell'implementazione. Questo documento non autorizza aggiornamenti di dipendenze o sostituzioni tecnologiche.

### 4.2 Cosa non fare

- Non introdurre una seconda architettura di acquisizione basata su CameraX indipendente da VisionCamera.
- Non riscrivere la gestione della camera già esistente senza una necessità dimostrata.
- Non sostituire il runtime AI attuale con un runtime alternativo per semplice preferenza progettuale.
- Non duplicare servizi o pipeline che possono essere estesi in modo sicuro.
- Non modificare il comportamento del workout individuale per implementare Game Analysis.

Un eventuale componente nativo aggiuntivo potrà essere valutato soltanto se un limite misurato dello stack attuale lo rende necessario, dopo un proof of concept e senza introdurre una seconda gestione concorrente della stessa fotocamera.

### 4.3 Separazione dei domini

La nuova funzionalità deve avere un proprio dominio logico, con responsabilità e stato di sessione dedicati. Il riuso di componenti condivisi (camera, modelli, detector, storage o utility) non deve creare dipendenze improprie tra una sessione workout e una sessione partita.

Il codice esistente deve essere prima analizzato: nomi dei moduli, punti di ingresso e responsabilità concrete saranno definiti in base all'implementazione effettiva, non anticipati arbitrariamente in questa specifica.

---

## 5. Scenario operativo principale

1. L'allenatore apre la sezione Game Analysis.
2. Crea una nuova partita e inserisce le informazioni essenziali.
3. Seleziona o configura le due squadre e, se disponibile, il roster.
4. Posiziona lo smartphone in modo stabile, con una visuale dell'intero campo.
5. Verifica anteprima, orientamento, spazio libero, alimentazione e condizioni di ripresa.
6. Esegue la calibrazione del campo.
7. Avvia la sessione.
8. L'app registra il video e, in parallelo, elabora i frame disponibili per l'analisi.
9. L'allenatore consulta lo stato della registrazione, dell'analisi e le informazioni live disponibili.
10. Al termine, l'app finalizza il video e i dati della partita.
11. I dati restano disponibili localmente e vengono sincronizzati con il backend quando possibile.

### 5.1 Scenari alternativi

- Se l'inferenza rallenta, il sistema riduce il carico AI o scarta frame destinati esclusivamente all'analisi; la registrazione deve proseguire.
- Se la fotocamera viene interrotta, la sessione deve entrare in uno stato recuperabile quando possibile e preservare il video già finalizzato o salvato.
- Se lo spazio disponibile diventa insufficiente, l'app avvisa l'operatore e applica una politica esplicita; non elimina silenziosamente i filmati.
- Se manca la connessione, i dati restano in locale in attesa di sincronizzazione.
- Se la calibrazione non è valida, le coordinate di campo e le metriche che ne dipendono devono essere segnalate come non disponibili o non affidabili.

---

## 6. Acquisizione video e pipeline AI

### 6.1 Requisito fondamentale

La registrazione e l'analisi AI sono due attività con priorità e carichi differenti, ma devono essere coordinate dalla gestione della stessa sessione camera.

La registrazione non deve dipendere dal completamento dell'inferenza di ogni frame.

### 6.2 Comportamento atteso

- La camera fornisce il flusso necessario all'anteprima e alla registrazione.
- I frame destinati all'AI vengono elaborati in modo asincrono rispetto alla registrazione.
- La coda di analisi deve essere limitata, per evitare accumulo di frame obsoleti e crescita incontrollata della memoria.
- Quando il sistema non riesce a elaborare tutti i frame, deve privilegiare i frame più recenti per l'analisi live.
- I frame scartati dalla pipeline AI non devono causare interruzioni o perdita di continuità del file video.
- Timestamp e ordinamento temporale devono essere coerenti tra video, detection, tracking ed eventi.
- L'interfaccia deve mostrare separatamente lo stato della registrazione e quello dell'analisi.

### 6.3 Segmentazione e recupero

La registrazione può essere organizzata in segmenti video per limitare il rischio di perdere un'intera partita in caso di interruzione. Durata, formato, bitrate e strategia di finalizzazione sono **APERti** e dovranno essere definiti con una prova tecnica sul dispositivo.

Devono essere previsti:
- finalizzazione sicura dei segmenti;
- identificazione e ordinamento dei segmenti appartenenti alla stessa partita;
- recupero di una sessione interrotta;
- controllo dello spazio libero prima e durante la registrazione;
- comportamento esplicito in caso di chiusura dell'app o interruzione della camera.

---

## 7. Player Detection e Tracking

### 7.1 Detection

La prima fase utilizza il detector YOLO già presente nell'app, verificandone la capacità di rilevare in modo adeguato i giocatori nella scena più ampia di una partita.

Il modello e la sua configurazione non devono essere considerati automaticamente idonei: la qualità della detection deve essere misurata su video di partite, con giocatori più piccoli nell'immagine, occlusioni e movimenti simultanei.

Per ogni detection sono previsti almeno:
- classe;
- bounding box;
- confidence;
- timestamp del frame;
- eventuali metadati utili al tracker.

L'eventuale necessità di un modello dedicato o di una diversa configurazione dovrà derivare dai test, non essere assunta in anticipo.

### 7.2 Tracking multi-oggetto

Il sistema deve associare le detection nel tempo, generando identificativi tecnici persistenti per quanto possibile.

ByteTrack può essere valutato come candidato, ma la scelta definitiva dipende da benchmark su dispositivo e su sequenze reali.

Il tracker dovrà affrontare:
- occlusioni tra giocatori;
- incroci e sovrapposizioni;
- uscite e rientri nell'inquadratura;
- variazioni di confidence;
- frame rate AI variabile;
- intervalli temporali irregolari tra frame elaborati;
- cambiamenti di scala dovuti alla prospettiva.

Il tracker deve considerare il tempo trascorso tra le osservazioni, non assumere un intervallo fisso tra frame.

### 7.3 Identificativi distinti

Devono rimanere distinti tre concetti:

- **Track ID:** identificativo tecnico temporaneo assegnato dal tracker.
- **Player ID:** identificativo del giocatore nel roster della partita.
- **Team ID:** identificativo della squadra.

Un Track ID non costituisce prova dell'identità reale del giocatore. L'associazione a Player ID dovrà poter essere effettuata o corretta manualmente.

---

## 8. Squadre e identificazione dei giocatori

Prima dell'avvio l'allenatore può configurare le due squadre e, se disponibile, il roster.

La distinzione cromatica delle maglie può essere utilizzata come supporto, non come unica fonte di verità. Illuminazione, ombre, riflessi, maglie simili e occlusioni possono compromettere la classificazione.

Requisiti:
- configurazione dei colori delle squadre;
- assegnazione manuale di un track a una squadra;
- correzione dell'assegnazione durante o dopo la sessione, se tecnicamente possibile;
- associazione manuale tra track e giocatore del roster;
- conservazione della provenienza e della confidence delle associazioni automatiche.

Il riconoscimento automatico del numero di maglia o del volto non fa parte del primo MVP.

---

## 9. Calibrazione e coordinate del campo

L'obiettivo è trasformare le posizioni osservate nell'immagine in posizioni riferite al campo da basket.

### 9.1 Requisiti

- Selezione del tipo di campo e delle dimensioni di riferimento.
- Calibrazione tramite punti o linee riconoscibili.
- Trasformazione delle coordinate immagine in coordinate normalizzate del campo.
- Stato esplicito della calibrazione: assente, valida, degradata o da ripetere.
- Possibilità di ripetere la calibrazione se il telefono viene spostato.

Per stimare la posizione a terra del giocatore, il punto di riferimento dovrebbe essere valutato nella zona inferiore del bounding box (approssimazione dei piedi), non nel centro del riquadro.

### 9.2 Limiti

La ripresa dell'intero campo con un solo smartphone può ridurre il numero di pixel disponibili per ciascun giocatore. La qualità della calibrazione dipende da altezza, inclinazione, prospettiva, visibilità delle linee e stabilità del supporto.

La precisione delle distanze non deve essere dichiarata prima di una validazione con misure di riferimento reali.

---

## 10. Game Intelligence ed eventi

La Game Intelligence è una fase successiva al rilevamento e tracking affidabili. Gli eventi devono poter essere rappresentati come candidati con confidence e provenienza, e non come fatti certi quando la qualità del dato non lo consente.

Possibili categorie progressive:
- rilevamento della palla;
- stima del possesso;
- passaggi;
- tentativi di tiro;
- canestri;
- rimbalzi;
- palle perse e recuperi.

Per ogni evento devono essere conservati almeno:
- tipo di evento;
- riferimento alla partita;
- timestamp video;
- periodo e game clock, se disponibili;
- eventuali Player ID e Team ID associati;
- confidence;
- sorgente (AI o inserimento manuale);
- stato di conferma o correzione.

L'analisi degli eventi non deve essere introdotta prima che detection, tracking e sincronizzazione temporale raggiungano una qualità misurabile.

---

## 11. Gestione del tempo

Il tempo del video e il tempo ufficiale della partita sono concetti distinti.

- **Video timestamp:** tempo trascorso dall'inizio della registrazione, espresso in millisecondi.
- **Game clock:** tempo di gioco del periodo, espresso secondo il formato definito per la partita.
- **Periodo:** quarto o frazione di gara.

Il sistema deve gestire pause, riprese, intervallo e cambi di periodo senza confondere il timestamp del video con il cronometro della partita.

La modalità di gestione del game clock (manuale, assistita o automatica) è **APERTA**.

---

## 12. Interfaccia e stati

### 12.1 Schermate previste

- **New Game:** squadre, roster e formato partita.
- **Camera Setup:** anteprima, orientamento, risoluzione, spazio disponibile, alimentazione e calibrazione.
- **Live Analysis:** video, stato registrazione, stato AI, track e informazioni live.
- **Event Review:** revisione e correzione degli eventi candidati, in una fase successiva.
- **Post Game Report:** riepilogo e statistiche disponibili.
- **Sync Status:** stato della sincronizzazione locale/backend.

### 12.2 Stati della sessione

Stati concettuali da mappare sul modello applicativo effettivo:

- DRAFT
- READY
- RECORDING
- PAUSED
- FINALIZING
- COMPLETED
- INTERRUPTED
- ERROR

La UI deve distinguere lo stato della registrazione da quello dell'AI. Esempio: “Registrazione attiva — Analisi rallentata”.

---

## 13. Performance, autonomia e stabilità

Non viene fissato in questa fase un requisito definitivo di FPS AI. Un valore indicativo vicino a 10 FPS può essere usato come ipotesi iniziale di benchmark, non come garanzia né come criterio di accettazione definitivo.

Metriche da raccogliere:
- FPS disponibili dalla camera;
- FPS effettivamente elaborati dall'AI;
- latenza di inferenza (mediana e percentile 95);
- intervallo tra aggiornamenti del tracker;
- frame AI scartati;
- dimensione della coda;
- memoria utilizzata;
- temperatura o thermal status;
- consumo batteria;
- spazio occupato e bitrate video;
- stabilità degli ID del tracker e qualità della detection.

La validazione deve includere sessioni prolungate, idealmente della durata di una partita completa, sul dispositivo di riferimento e successivamente su altri dispositivi Android.

La degradazione delle prestazioni AI deve essere controllata e non compromettere la registrazione.

---

## 14. Dati locali e backend

La partita deve poter essere creata, registrata e analizzata senza connessione.

I dati ad alta frequenza (ad esempio posizioni di tracking) non devono essere necessariamente inviati singolarmente al backend. La strategia di persistenza e sincronizzazione dovrà distinguere:
- metadati della partita;
- roster e squadre;
- segmenti video;
- detection e tracking;
- eventi;
- statistiche aggregate;
- stato di sincronizzazione.

Il backend Quarkus/PostgreSQL esistente deve essere analizzato prima di definire nuove entità o API. Gli endpoint indicati in documenti preliminari non sono contratti approvati.

Requisiti di sincronizzazione:
- invio asincrono e riprendibile;
- identificativi stabili;
- operazioni idempotenti o deduplicabili;
- retry con backoff;
- consultazione locale anche senza rete;
- caricamento del video soltanto in presenza di una scelta esplicita e di una policy definita.

---

## 15. Privacy e sicurezza

Le riprese possono includere atleti minorenni. Privacy e protezione dei dati sono requisiti di progetto, non attività da affrontare soltanto al rilascio.

Principi:
- permessi Android limitati a quanto necessario;
- indicazione chiara della registrazione attiva;
- video conservato localmente per impostazione predefinita;
- accesso a sessioni e report protetto;
- comunicazioni con il backend cifrate;
- cancellazione esplicita dei video e dei dati associati;
- policy definite di conservazione, condivisione e sincronizzazione;
- verifica di informative, basi giuridiche e autorizzazioni applicabili prima dei test con atleti e prima del rilascio.

Le modalità definitive devono essere verificate con una valutazione privacy e legale adeguata al contesto d'uso, in particolare per le attività giovanili.

---

## 16. Piano di validazione e milestone

Le milestone sono proposte di lavoro, non una promessa di prestazioni già dimostrate.

### M0 — Verifica architetturale e fattibilità

- Ispezionare il codice camera e la pipeline AI esistenti.
- Verificare se lo stack attuale consente registrazione e frame processing contemporanei.
- Misurare il comportamento sul dispositivo di riferimento.
- Definire un prototipo minimo senza alterare il workout individuale.

**Uscita:** prova ripetibile di acquisizione, registrazione e analisi concorrenti.

### M1 — Game Capture e Player Detection

- Creazione sessione partita.
- Registrazione locale.
- Detection giocatori.
- Metriche di carico e stabilità.

**Uscita:** video completo e detection verificabile su una ripresa di partita.

### M2 — Multi-Object Tracking

- Integrazione e benchmark del tracker candidato.
- Gestione degli intervalli temporali variabili.
- Valutazione di occlusioni e ID switch.

**Uscita:** tracking sufficientemente stabile in condizioni di ripresa definite.

### M3 — Team e Court Mapping

- Configurazione squadre.
- Correzione manuale delle associazioni.
- Calibrazione campo.
- Visualizzazione delle posizioni.

**Uscita:** rappresentazione delle posizioni sul campo con indicazione della qualità del dato.

### M4 — Game Intelligence

- Palla e possesso.
- Eventi candidati.
- Revisione manuale.

**Uscita:** primi eventi assistiti dall'AI, misurati e correggibili.

### M5 — Report e integrazione completa

- Statistiche aggregate.
- Report partita.
- Sincronizzazione backend.
- Gestione completa delle sessioni e dei dati.

**Uscita:** flusso partita utilizzabile e verificato end-to-end.

---

## 17. Test e criteri di accettazione

Test richiesti:
- unit test per stati, timestamp, trasformazioni coordinate e aggregazioni;
- integration test per camera, pipeline frame, runtime AI, tracker e storage;
- performance test per FPS, latenza, memoria, batteria e temperatura;
- soak test per sessioni prolungate;
- field test in palestra;
- accuracy test su video annotati;
- recovery test per interruzioni e riavvio;
- sync test offline, retry e deduplicazione.

I criteri quantitativi di detection e tracking (precision, recall, IDF1, HOTA o metriche equivalenti) saranno fissati dopo una baseline su dataset annotato. Non devono essere inventate soglie senza misurazioni.

Criteri minimi di uscita per la prima prova:
- registrazione finalizzata e riproducibile;
- analisi AI che non blocca la registrazione;
- comportamento documentato quando l'AI rallenta;
- dati e video già salvati recuperabili secondo gli scenari testati;
- funzionamento senza connessione;
- assenza di regressioni sul workout individuale.

---

## 18. Rischi principali

| Rischio | Mitigazione |
|---|---|
| Carico AI eccessivo | Coda limitata, inferenza adattiva e priorità alla registrazione |
| Tracking instabile | Dataset annotato, benchmark e revisione delle associazioni |
| Giocatori troppo piccoli nell'immagine | Validazione dell'inquadratura e della risoluzione prima di ottimizzare il modello |
| Occlusioni e ID switch | Tracker con gestione temporale e correzione manuale |
| Calibrazione imprecisa | Procedura guidata e indicatore di qualità |
| Surriscaldamento | Test prolungati e degradazione controllata dell'AI |
| Batteria insufficiente | Verifica alimentazione e autonomia prima della partita |
| Spazio insufficiente | Stima preventiva, segmentazione e avvisi |
| Interruzione della camera/app | Finalizzazione segmenti e recovery |
| Privacy degli atleti | Policy, autorizzazioni e controllo degli accessi |

---

## 19. Decisioni ancora aperte

Le seguenti decisioni non sono ancora confermate e non devono essere trattate come requisiti implementativi:

| ID | Tema | Stato |
|---|---|---|
| OPEN-01 | Modello e risoluzione YOLO più adatti alla ripresa dell'intero campo | Da benchmark |
| OPEN-02 | Algoritmo di tracking definitivo | Da benchmark |
| OPEN-03 | FPS AI target e profili adattivi | Da misurazioni sul dispositivo |
| OPEN-04 | Formato, bitrate e durata dei segmenti video | Da prova tecnica |
| OPEN-05 | Modalità di calibrazione e qualità minima accettabile | Da definire e validare |
| OPEN-06 | Gestione del game clock | Da definire |
| OPEN-07 | Granularità e retention dei dati locali | Da definire |
| OPEN-08 | Dati da sincronizzare con il backend e relative API | Da analisi del backend |
| OPEN-09 | Dispositivi Android supportati oltre al dispositivo di riferimento | Da test |
| OPEN-10 | Modalità di associazione roster-track durante la partita | Da definire con UX |
| OPEN-11 | Alimentazione esterna e accessori di supporto | Da test sul campo |

---

## 20. Glossario

- **Detection:** rilevamento di un oggetto in un singolo frame.
- **Track:** sequenza di detection associate nel tempo.
- **Track ID:** identificativo tecnico assegnato dal tracker.
- **Player ID:** identificativo del giocatore nel roster.
- **Team ID:** identificativo della squadra.
- **Court mapping:** trasformazione delle coordinate dell'immagine in coordinate del campo.
- **Game clock:** tempo ufficiale residuo del periodo.
- **Video timestamp:** tempo trascorso dall'inizio della registrazione.
- **Human-in-the-loop:** possibilità per l'utente di verificare e correggere i risultati AI.

---

## 21. Storico revisioni

| Versione | Data | Descrizione |
|---|---|---|
| 0.2 | 04/12/2026 | Baseline riorganizzata per mantenere l'architettura mobile esistente; decisioni iniziali di prodotto recepite; introdotta la regola documentale WALL-SAFE. |

---

**Fine documento — questa è la versione completa di riferimento.**
