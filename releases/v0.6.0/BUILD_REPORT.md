# Rapport de build — v0.6.0 (build 600)

| | |
|---|---|
| Date | 2026-11-29 13:32 UTC |
| Fichier | `releases/v0.6.0/Manhunt-v0.6.0.apk` (77.9 Mo) |
| SHA-256 | `96d300dc11d203c30f87401f68f2453006de248eba3e0f72efd49614a728205f` |
| Type | **APK release** (bundle JavaScript intégré, sans serveur de développement) |
| Identifiant | `com.elpo55.syceus` |
| versionName / versionCode | 0.6.0 / 600 ✅ conformes à apps/mobile/package.json |
| Android | minSdk 24 · targetSdk 36 |
| Architectures | arm64-v8a armeabi-v7a |
| Signature | ⚠️ **clé de DÉBOGAGE** (modèle React Native) — test uniquement, non publiable |
| Certificat | CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US · SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` · schémas v2 |
| Commit | `a09286e` |
| Outils | Expo SDK 58.0.26 · React Native 0.88.1 · openjdk version "21.0.13.1" 2026-11-17 LTS · build-tools 37.0.0 · CMake 3.31.6 |
| Durée | 7.7 min |

## Vérifications
- ✅ Typage
- ✅ Lint
- ✅ Tests automatisés
- ✅ Compilation Gradle `assembleRelease` terminée sans erreur
- ✅ APK présent, lisible par `aapt`, version et identifiant conformes
- ✅ Signature vérifiée par `apksigner verify`
- ✅ Configuration Supabase publique intégrée au bundle (URL du projet présente)
- ✅ Aucun secret dans le bundle : jetons embarqués tous de rôle `anon` ; clés secrètes du projet non consultées (CLI Supabase non connectée)
- Installation sur téléphone : non demandée (`--install`)

## Permissions déclarées
`ACCESS_BACKGROUND_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`, `CAMERA`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `INTERNET`, `POST_NOTIFICATIONS`, `VIBRATE`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `WAKE_LOCK`, `com.elpo55.syceus.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`

## Installation
1. Copier `Manhunt-v0.6.0.apk` sur le téléphone (câble, Drive, e-mail…), ou `adb install -r releases/v0.6.0/Manhunt-v0.6.0.apk`.
2. Ouvrir le fichier, autoriser « Installer des applications inconnues » pour l'application utilisée.
3. Une version précédente **signée avec la même clé** est mise à jour en conservant la session. Si Android refuse (« conflit de signature »), désinstaller l'ancienne version d'abord.
