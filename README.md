# MVPiQ Hoops Mobile

Applicazione mobile MVPiQ Hoops. La documentazione tecnica e le verifiche del branch sono raccolte in [Documentazione/INDICE.md](Documentazione/INDICE.md).

## Documentazione

- [Indice documentazione](Documentazione/INDICE.md)
- [Panoramica tecnica](Documentazione/PANORAMICA_MOBILE.md)
- [Specifica Real-Time Game Analysis](Documentazione/SPECIFICA_REAL_TIME_GAME_ANALYSIS.md)
- [UI e condivisione CV](Documentazione/UI_E_CV_CONDIVISIONE.md)
- [Architettura workout e vision](Documentazione/ARCHITETTURA_WORKOUT_E_VISION.md)
- [Prestazioni vision](Documentazione/PRESTAZIONI_VISION.md)
- [Modelli on-device](assets/models/README.md)
- [Test workout](src/features/workouts/__tests__/README.md)
- [Test vision](src/vision/__tests__/README.md)

## Sviluppo

Il progetto usa React Native ed Expo. Le versioni e gli script effettivi sono definiti in `package.json` e nei file di configurazione del repository.

Comandi principali (dalla root):

```bash
npm install
npx expo start
npm test
```

Per build, run Android, configurazione nativa e verifiche su dispositivo, seguire gli script e le istruzioni correnti del progetto. Il superamento dei test Jest non sostituisce le prove end-to-end su un dispositivo Android.
