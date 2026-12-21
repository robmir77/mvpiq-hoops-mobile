# Gestione safe area e barra di navigazione Android

## Obiettivo

Allineare MVPiQ Hoops al modello di gestione degli inset adottato da Tender Intelligence, evitando padding Android fissi che non distinguono fra navigazione a gesture e navigazione a tre tasti.

## Confronto con Tender Intelligence

Repository di riferimento: `robmir77/tender-frontend-mobile`, branch `main`.

Nel codice Tender verificato:
- `src/app/App.tsx` monta un `SafeAreaProvider` a livello root.
- `src/app/navigation/AppNavigator.tsx` legge `useSafeAreaInsets()` e dimensiona la bottom tab bar usando `height: 66 + insets.bottom` e `paddingBottom: Math.max(insets.bottom, 9)`.
- Non risultano cartelle Android native versionate nell'albero Git esaminato.
- Non è presente `expo-navigation-bar` nelle dipendenze; `expo-status-bar` gestisce la status bar superiore e non costituisce una configurazione esplicita della barra di navigazione inferiore.

Quindi il comportamento utile da riutilizzare è la gestione dinamica della safe area, non una personalizzazione nativa del colore dei tasti di sistema.

## Problema rilevato in MVPiQ prima dell'intervento

- `src/app/App.tsx` avvolgeva l'intera navigazione in `SafeAreaView` di React Native e aggiungeva un `paddingBottom: 20` fisso su Android.
- `DynamicTabNavigator.tsx` assegnava alla tab bar Android `height: 95` e `paddingBottom: 35` fissi, mentre su iOS usava valori distinti.
- Questi valori non seguivano gli inset reali del dispositivo e della modalità di navigazione, con rischio di spazio eccessivo o insufficiente.

## Intervento applicato

1. Aggiunto `SafeAreaProvider` dal pacchetto già presente `react-native-safe-area-context` come wrapper root, includendo anche la schermata iniziale di caricamento modelli.
2. Rimosso il wrapper root `SafeAreaView` e il padding Android fisso di 20 dp.
3. In `DynamicTabNavigator` letto `insets.bottom` tramite `useSafeAreaInsets()`.
4. La tab bar ora usa:
   - altezza `66 + insets.bottom`;
   - padding inferiore `Math.max(insets.bottom, 9)`;
   - padding superiore di 9 dp.
5. Nessuna modifica alle route, alle schermate, ai modelli AI o alla logica di navigazione.

## Limiti e comportamento della system navigation bar

Questo intervento adegua il layout dell'app allo spazio occupato dalla barra di sistema. Non imposta direttamente colore, trasparenza o contrasto delle icone della barra Android: Tender non implementa una configurazione esplicita di questo tipo e non è stata introdotta una dipendenza aggiuntiva.

La resa effettiva dipende anche dalla gestione edge-to-edge della versione Android e dalla configurazione nativa generata da Expo. Non sono state introdotte patch manuali a `MainActivity`, `styles.xml` o al manifest: le directory native non risultano versionate nei repository esaminati.

## Verifiche richieste

- Eseguire typecheck e test mobile sul branch `Validation-1.0`.
- Generare una nuova build Android; le modifiche agli inset sono UI/native-runtime e non sono verificabili con i soli test unitari.
- Sul Samsung S21 Ultra con Android 15 verificare separatamente:
  1. navigazione a tre tasti;
  2. navigazione tramite gesture;
  3. tab bar senza sovrapposizione ai controlli di sistema;
  4. assenza di fascia vuota eccessiva sotto la tab bar;
  5. schermate di stack e schermate workout a tutto schermo.

**Stato:** modifica sorgente preparata sul branch `Validation-1.0`; test automatizzati, build Android e collaudo fisico da eseguire. Nessun esito di runtime viene dichiarato in questo documento.
