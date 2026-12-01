# Rapport de build — v0.3.1 (build 301)

| Champ | Valeur |
| --- | --- |
| APK | [application-v0.3.1.apk](application-v0.3.1.apk) |
| Date | 2026-11-19 18:49 UTC |
| SHA-256 | `47c8dc8150f34047b9a4ec28df5c5e0f6144287bd23b651c31983bcfa71c7191` |
| Identifiant | `com.elpo55.syceus` |
| versionName / versionCode | 0.3.1 / 301 |
| Android | minSdk 24 · targetSdk 36 |
| Architectures | arm64-v8a armeabi-v7a |
| Certificat | CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US · SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` · schémas v2 |
| Commit | `e8d34a5` |
| Outils | Expo SDK 58.0.26 · React Native 0.88.1 · openjdk version "21.0.10" 2026-01-20 · build-tools 37.0.0 · CMake 3.31.6 |
| Durée | 6.6 min |
| Signature | Débogage Android |

L’APK est un build release autonome signé pour les essais. Le rapport d’origine consigne le typage, le lint, les tests, le build Gradle, la lecture des métadonnées et la vérification de signature. Aucun essai d’installation ne figure dans ce rapport.
Le contrôle du bundle a relevé la configuration Supabase publique.

Le rapport initial signalait à tort un client de développement. Une vérification manuelle du manifeste et du contenu de l’APK a confirmé que le binaire est autonome.

## Permissions déclarées

`ACCESS_BACKGROUND_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `INTERNET`, `POST_NOTIFICATIONS`, `VIBRATE`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `com.elpo55.syceus.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, `com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE`

Voir le [guide de compilation](../../DEPLOYMENT_GUIDE.md#apk-android-autonome) pour l’installation.
