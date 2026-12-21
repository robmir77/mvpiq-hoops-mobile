# Documentazione MVPiQ Hoops Mobile

I sorgenti del branch `Validation-1.0` restano la fonte autorevole per il comportamento implementato. Questa directory contiene i documenti canonici trasversali e le specifiche di prodotto.

## Documenti canonici

| Documento | Ambito | Stato |
|---|---|---|
| [Panoramica mobile](PANORAMICA_MOBILE.md) | Stack, struttura, feature e punti di ingresso | Panoramica del branch |
| [Architettura workout e vision](ARCHITETTURA_WORKOUT_E_VISION.md) | Flusso runtime, vision, tracking e shot detection | Verificato sui sorgenti; test device separati |
| [Prestazioni vision](PRESTAZIONI_VISION.md) | Metodo di misurazione di FPS, latenza e colli di bottiglia | Guida metodologica |
| [Specifica Real-Time Game Analysis](SPECIFICA_REAL_TIME_GAME_ANALYSIS.md) | Specifica funzionale/progettuale della futura analisi partita | Specifica; non descrive feature implementata |
| [UI e condivisione CV](UI_E_CV_CONDIVISIONE.md) | Riferimento UI per la feature CV | Documento di supporto |\n| [Gestione safe area e barra Android](GESTIONE_SAFE_AREA_ANDROID.md) | Inset di sistema, tab bar e comportamento Android a gesture/tre tasti | Modifica sorgente; test/build/device da completare |
| [Piano di refactoring documentale](PIANO_REFACTORING_DOCUMENTALE.md) | Inventario, criteri, decisioni e stato del refactoring mobile/backend | Attivo |
| [Piano di pulizia coordinata FE/BE](PIANO_PULIZIA_COORDINATA_FE_BE.md) | Sequenza controllata per recupero algoritmi, dismissione analisi offline e pulizia dei moduli legacy | Fase 0 in corso; pulizia offline FE avviata e contratti workout/training riallineati |
| [Registro verifiche e interventi](REGISTRO_VERIFICHE_E_INTERVENTI.md) | Audit tecnici, discrepanze, decisioni aperte e verifiche da completare | Attivo |\n| [Audit funzionalità frontend](AUDIT_FUNZIONALITA_FRONTEND.md) | Navigazione dinamica per ruolo, schermate raggiungibili, contratti FE/BE e funzionalità non complete | Prima ricognizione statica; test mobile/Device da eseguire |
| [Mappatura dipendenze analisi offline (backend)](https://github.com/robmir77/mvpiq-hoops-backend/blob/Validation-1.0/Documentazione/MAPPATURA_DIPENDENZE_ANALISI_OFFLINE.md) | Grafo pipeline offline, algoritmi, storage condiviso, dati e mismatch FE/BE | Prima mappa statica; verifiche globali/runtime/DB ancora aperte |

## Documentazione locale mantenuta

Questi README restano vicino agli asset o ai test a cui si riferiscono:
- [Modelli on-device](../assets/models/README.md)
- [Test workout](../src/features/workouts/__tests__/README.md)
- [Test vision](../src/vision/__tests__/README.md)

## Rimandi legacy

I seguenti file sono rimasti nei vecchi percorsi per compatibilità con link e riferimenti esistenti. Contengono soltanto un rimando al documento canonico:
- [`src/ARCHITECTURE.md`](../src/ARCHITECTURE.md) → [Architettura workout e vision](ARCHITETTURA_WORKOUT_E_VISION.md)
- [`src/VISION_PERFORMANCE.md`](../src/VISION_PERFORMANCE.md) → [Prestazioni vision](PRESTAZIONI_VISION.md)
- [`ANALISI_UI.md`](../ANALISI_UI.md) → [Panoramica mobile](PANORAMICA_MOBILE.md)
- [`UI_DOCUMENTO_CV_CONDIVISIONE.md`](../UI_DOCUMENTO_CV_CONDIVISIONE.md) → [UI e condivisione CV](UI_E_CV_CONDIVISIONE.md)
- [`REAL_TIME_GAME_ANALYSIS.md`](../REAL_TIME_GAME_ANALYSIS.md) → [Specifica Real-Time Game Analysis](SPECIFICA_REAL_TIME_GAME_ANALYSIS.md)

## Principi

- Documenti canonici completi e aggiornati (WALL-SAFE), non incrementali.
- Una sola fonte canonica per argomento.
- Distinzione esplicita fra implementato, testato, verificato su dispositivo, non verificato e pianificato.
- Nessuna modifica applicativa nell'ambito del refactoring.
- Nessuna eliminazione di file legacy prima della verifica dei contenuti e dei collegamenti.

## Stato

La prima fase di migrazione documentale è completata. La pulizia coordinata FE/BE è in corso: consultare piano, audit funzionalità FE, mappatura backend e registro.


- [Tabellone partita e workout manuale](NUOVE_FUNZIONALITA_TABELLONE_WORKOUT_MANUALE.md) — prima implementazione FE/BE, funzionalità e verifiche ancora aperte.


- [Eventi e Media](EVENTI_E_MEDIA.md) — flussi mobile per eventi, inviti, lista d'attesa, notifiche, chat e raccolta video.


- [Amici e Social Graph](AMICI_SOCIAL_GRAPH.md) — schermata amici, richieste, scoperta, blocchi, chat diretta, notifiche e inviti agli eventi.
