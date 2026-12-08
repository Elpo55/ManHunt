# Rapport de build — v1.2.1 (build 10201)

| Champ | Valeur |
| --- | --- |
| Date | 2026-12-08 19:36 UTC |
| APK | [Manhunt-v1.2.1.apk](Manhunt-v1.2.1.apk) (80.8 Mio) |
| SHA-256 | `46c99f184cd864a1141a81baa440b78dd275c7061672bcab35683d2a883328f3` |
| Type | **APK release** (bundle JavaScript intégré, sans serveur de développement) |
| Identifiant | `com.elpo55.syceus` |
| versionName / versionCode | 1.2.1 / 10201 |
| Android | minSdk 24 · targetSdk 36 |
| Architectures | arm64-v8a armeabi-v7a |
| Signature | Débogage Android |
| Certificat | CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US · SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` · schémas v2 |
| Commit | `09b4954` |
| Outils | Expo SDK 58.1.0 · React Native 0.88.1 · openjdk version "21.0.13.1" 2026-11-17 LTS · build-tools 37.0.0 · CMake 3.31.6 |
| Durée | 7.0 min |

## Vérifications
- Typage (réussi)
- Lint (réussi)
- Tests automatisés (réussi)
- Compilation Gradle `assembleRelease` réussie.
- Version et identifiant vérifiés avec `aapt`.
- Signature vérifiée avec `apksigner`.
- Configuration Supabase publique présente dans le bundle.
- Vérification du bundle (jetons embarqués tous de rôle `anon` ; clés secrètes du projet non consultées (CLI Supabase non connectée)).
- Installation sur téléphone : réussie sur 1 appareil(s) (adb install -r)

## Permissions déclarées
`ACCESS_BACKGROUND_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`, `CAMERA`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `INTERNET`, `POST_NOTIFICATIONS`, `VIBRATE`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `WAKE_LOCK`, `com.elpo55.syceus.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`

Voir le [guide de compilation](../../DEPLOYMENT_GUIDE.md#apk-android-autonome) pour l’installation.
