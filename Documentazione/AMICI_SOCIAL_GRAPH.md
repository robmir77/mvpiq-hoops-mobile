# Amici — Social Graph Mobile

**Branch:** `Validation-1.0`  
**Stato:** schermata e integrazioni implementate; CI TypeScript e Jest superata (run 55). Test su dispositivo non ancora eseguito.

## Schermata Amici

La voce autonoma `Amici` apre quattro aree:

- **Amici:** elenco dei contatti accettati, accesso alla chat diretta, rimozione e blocco.
- **Richieste:** richieste ricevute (accetta/rifiuta) e inviate (annulla).
- **Scopri:** ricerca e suggerimenti di profili pubblici attivi per nome o username.
- **Bloccati:** elenco degli utenti bloccati e possibilità di sblocco.

Le operazioni aggiornano le query di amici, richieste, suggerimenti e blocchi.

## Integrazioni

- Le notifiche push e in-app per richiesta ricevuta e amicizia accettata aprono la sezione Amici.
- Nel dettaglio evento, l'organizzatore cerca e invita i propri amici già confermati, escludendo chi è già presente nell'evento.
- Dalla scheda di un amico si può aprire una conversazione diretta riutilizzando il servizio chat esistente.

## API usate

- `GET /api/friends/{userId}`
- `GET /api/friends/{userId}/requests/incoming`
- `GET /api/friends/{userId}/requests/outgoing`
- `GET /api/friends/{userId}/suggestions?q=...`
- `GET /api/friends/{userId}/blocked`
- `POST /api/friends/{userId}/requests`
- `POST /api/friends/{userId}/requests/{requesterId}/accept`
- `POST /api/friends/{userId}/requests/{requesterId}/decline`
- `DELETE /api/friends/{userId}/requests/{targetId}`
- `DELETE /api/friends/{userId}/{friendId}`
- `POST/DELETE /api/friends/{userId}/blocked/{blockedId}`

## Verifiche

- Backend CI run 66: superata.
- Mobile CI run 53: TypeScript e Jest superati per la versione con chat diretta.
- Mobile CI run 55: TypeScript e Jest superati anche dopo gli aggiornamenti di navigazione notifiche e ricerca.
- La migration e i permessi menu sono stati applicati e verificati su Neon production.
- Nessuna build Android né prova su Samsung S21 Ultra ancora eseguita.

## Limiti e prossime evoluzioni

- La ricerca mostra solo profili pubblici attivi; gli account privati non sono suggeriti.
- I suggerimenti iniziali non sono ancora ordinati per amici in comune, squadra o partecipazioni a eventi.
- L'identità delle route segue il modello esistente con `userId` passato dal client; il rafforzamento JWT/ownership resta nel backlog di sicurezza pre-produzione.
