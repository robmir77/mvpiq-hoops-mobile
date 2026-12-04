# Documentazione MVPiQ Hoops Mobile

Questa directory raccoglie la documentazione trasversale del repository. I sorgenti del branch `Validation-1.0` restano la fonte autorevole per il comportamento implementato.

## Documenti canonici

| Documento | Ambito | Stato |
|---|---|---|
| [Panoramica mobile](PANORAMICA_MOBILE.md) | Stack, struttura, feature e punti di ingresso | Panoramica del branch |
| [Architettura workout e vision](ARCHITETTURA_WORKOUT_E_VISION.md) | Flusso runtime, vision, tracking e shot detection | Verificato sui sorgenti del branch; test device separati |
| [Specifica Real-Time Game Analysis](SPECIFICA_REAL_TIME_GAME_ANALYSIS.md) | Specifica funzionale/progettuale della futura analisi partita | Specifica; non descrive feature implementata |
| [UI e condivisione CV](UI_E_CV_CONDIVISIONE.md) | Riferimento UI per la feature CV | Documento di supporto |
| [Prestazioni vision](PRESTAZIONI_VISION.md) | Metodo di misurazione di FPS, latenza e colli di bottiglia | Guida metodologica |
| [Piano di refactoring documentale](PIANO_REFACTORING_DOCUMENTALE.md) | Inventario, criteri, decisioni e stato del refactoring mobile/backend | Attivo |
| [Registro verifiche e interventi](REGISTRO_VERIFICHE_E_INTERVENTI.md) | Audit tecnici, discrepanze, decisioni aperte e verifiche da completare | Attivo |

## Documentazione tecnica esistente da riallineare

Questi documenti restano temporaneamente nei percorsi attuali. Non sono stati ancora spostati o eliminati.

| Percorso | Argomento | Destinazione prevista |
|---|---|---|
| [`src/ARCHITECTURE.md`](../src/ARCHITECTURE.md) | Architettura runtime workout e vision | `ARCHITETTURA_WORKOUT_E_VISION.md` |
| [`src/VISION_PERFORMANCE.md`](../src/VISION_PERFORMANCE.md) | Metodo di misurazione prestazioni vision | `PRESTAZIONI_VISION.md` |
| [`assets/models/README.md`](../assets/models/README.md) | Modelli on-device, registry e caricamento | Resta vicino agli asset |
| [README test workout](../src/features/workouts/__tests__/README.md) | Suite test workout | Resta vicino ai test |
| [README test vision](../src/vision/__tests__/README.md) | Suite test vision | Resta vicino ai test |
| [`ANALISI_UI.md`](../ANALISI_UI.md) | Panoramica UI e struttura mobile | Da consolidare |
| [`UI_DOCUMENTO_CV_CONDIVISIONE.md`](../UI_DOCUMENTO_CV_CONDIVISIONE.md) | UI e condivisione CV | Da verificare |
| [`REAL_TIME_GAME_ANALYSIS.md`](../REAL_TIME_GAME_ANALYSIS.md) | Specifica della futura analisi partita | Da mantenere separata dalla documentazione dell'implementato |

## Principi

- Documenti canonici completi e aggiornati (WALL-SAFE), non incrementali.
- Una sola fonte canonica per argomento.
- Distinzione esplicita fra implementato, testato, verificato su dispositivo, non verificato e pianificato.
- Nessuna modifica applicativa nell'ambito del refactoring documentale.
- Nessuna eliminazione o migrazione di documenti prima della verifica dei contenuti e dei collegamenti.

## Stato

L'indice è una mappa di transizione: la riorganizzazione dei documenti tecnici è in corso. Consultare il piano per lo stato dettagliato.
