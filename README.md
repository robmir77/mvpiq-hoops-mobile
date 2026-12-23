# MVPiQ Hoops Mobile

Applicazione mobile MVPiQ Hoops basata su React Native ed Expo.

## Documentazione centrale

La documentazione tecnica e funzionale, gli audit, le specifiche e lo stato delle verifiche sono mantenuti nel repository unico:

[ mvpiq-hoops-docs — indice generale ](https://github.com/robmir77/mvpiq-hoops-docs/blob/main/docs/INDEX.md)

Non duplicare documentazione tecnica in questo repository. I README locali sotto assets/models e le directory __tests__ restano vicino al codice perché descrivono modelli e procedure di test specifiche.

## Sviluppo

Versioni e script effettivi sono definiti in package.json e nei file di configurazione.

```powershell
npm install
npx expo start
npm test
```

Per typecheck, build e test Android consultare gli script correnti e la documentazione centrale. Il superamento dei test Jest non sostituisce le prove end-to-end su dispositivo.
