# Compiler ManHunt

## Build de développement

Installez les dépendances à la racine avec `npm ci`, puis [configurez l’application](SETUP_GUIDE.md).

Sur Android, installez un JDK 21 et le SDK Android. Définissez `JAVA_HOME` et `ANDROID_HOME`, puis connectez un téléphone en débogage USB ou lancez un émulateur.

```sh
npm run android -w apps/mobile
```

Sur iOS, suivez le [guide d’installation sur iPhone](GUIDE_INSTALLATION_IOS_POUR_TESTEUR.txt). Pour relancer Metro après l’installation d’un build de développement, utilisez `npm run mobile` à la racine. Le téléphone doit pouvoir joindre Metro.

## APK Android autonome

Le script [release-apk.mjs](scripts/release-apk.mjs) construit un APK ARM64 et ARMv7, exécute les contrôles du projet et archive l’APK, son changelog et son rapport dans `releases/vX.Y.Z/`. Il exige un commit pour les sources de l’application et refuse d’écraser un APK existant.

Sous Windows, le script utilise un chemin de build court (`C:/tqb` par défaut, surchargeable avec `TRAQUE_BUILD_DIR`). Installez CMake 3.30 ou plus récent avec Ninja 1.12 ou plus récent dans le SDK Android. Le Ninja livré avec CMake 3.22 peut échouer sur la longueur des chemins. Prévoyez plusieurs gigaoctets libres pour le NDK, les caches et les bibliothèques intermédiaires.

```sh
npm run release:apk
```

Ajoutez `-- --install` pour installer le résultat sur un appareil connecté. Pour un APK déjà construit, utilisez son nom exact, indiqué dans le rapport de build. `adb install -r CHEMIN_DE_L_APK` conserve les données si Android accepte la mise à jour.

### Signature

La signature de débogage sert aux builds de test. Pour une distribution durable, fournissez votre clé de signature via `TRAQUE_KEYSTORE`, `TRAQUE_KEY_ALIAS`, `TRAQUE_KEYSTORE_PASSWORD` et `TRAQUE_KEY_PASSWORD`. Conservez la clé et sa sauvegarde hors du dépôt. Android exige le même identifiant de paquet et une signature compatible pour la mise à jour. Désinstaller une version de test efface ses données locales et peut faire perdre l’accès à un compte invité.

## EAS Build et EAS Update

Le fichier [eas.json](apps/mobile/eas.json) définit trois profils.

| Profil | Usage |
| --- | --- |
| `development` | Build de développement connecté à Metro |
| `preview` | Build autonome pour des appareils de test |
| `production` | Build destiné à la distribution, après validation |

Pour un projet EAS déjà configuré, exécutez depuis `apps/mobile` la commande `npx eas-cli build --profile development --platform android`. Adaptez le profil et la plateforme au build voulu. Pour une distribution iOS interne via EAS, configurez les identifiants de signature et enregistrez les appareils selon le mode de distribution choisi. [Build Expo sur appareil iOS](https://docs.expo.dev/tutorial/eas/ios-development-build-for-devices/)

EAS Update est intégré au code. Il s’active dans les binaires compilés avec `EAS_PROJECT_ID`. Le canal embarqué est `production` par défaut et peut être réglé avec `EAS_UPDATE_CHANNEL`. La compatibilité des mises à jour JavaScript est liée à la version de l’application. Une modification native exige un nouveau binaire et une version distincte. [Versions d’exécution Expo](https://docs.expo.dev/eas-update/runtime-versions/)

## Préparer une nouvelle version

1. Alignez les versions des trois manifestes npm et actualisez le fichier de verrouillage. Le manifeste mobile détermine la version affichée et le build `majeur × 10000 + mineur × 100 + correctif`.
2. Créez une entrée dans le [changelog](CHANGELOG.md). Validez le code et les migrations éventuelles sur un projet de test avant de préparer le binaire.
3. Vérifiez le binaire final avec le [guide de tests](TESTING_GUIDE.md). Les autorisations GPS, la politique de confidentialité et les déclarations de données doivent correspondre à la build distribuée.
