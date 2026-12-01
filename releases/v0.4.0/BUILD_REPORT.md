# Rapport de build — v0.4.0 (build 400)

| Champ | Valeur |
| --- | --- |
| APK | [Manhunt-v0.4.0.apk](Manhunt-v0.4.0.apk) |
| Date | 2026-11-20 16:29 UTC |
| SHA-256 | `22021f8f79db66e016a3a2e370ec3adbd1082ee52854ebbc76723884de2e3155` |
| Identifiant | `com.elpo55.syceus` |
| versionName / versionCode | 0.4.0 / 400 |
| Android | minSdk 24 · targetSdk 36 |
| Architectures | arm64-v8a armeabi-v7a |
| Certificat | CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US · SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` · schémas v2 |
| Commit | `d6bad6a` |
| Outils | Expo SDK 58.0.26 · React Native 0.88.1 · openjdk version "21.0.10" 2026-01-20 · build-tools 37.0.0 · CMake 3.31.6 |
| Durée | 6.0 min |
| Signature | Débogage Android |

L’APK est un build release autonome signé pour les essais. Le rapport d’origine consigne le typage, le lint, les tests, le build Gradle, la lecture des métadonnées et la vérification de signature. Aucun essai d’installation ne figure dans ce rapport.
Le contrôle du bundle a relevé la configuration Supabase publique.

Le build a abouti après augmentation du Metaspace Gradle. La suite comptait 103 tests réussis, dont 30 unitaires et 73 SQL.

## Permissions déclarées

`ACCESS_BACKGROUND_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`, `CAMERA`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `INTERNET`, `POST_NOTIFICATIONS`, `VIBRATE`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `WAKE_LOCK`, `com.elpo55.syceus.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, `com.sec.android.provider.badge.permission.READ`, `com.sec.android.provider.badge.permission.WRITE`, `com.htc.launcher.permission.READ_SETTINGS`, `com.htc.launcher.permission.UPDATE_SHORTCUT`, `com.sonyericsson.home.permission.BROADCAST_BADGE`, `com.sonymobile.home.permission.PROVIDER_INSERT_BADGE`, `com.anddoes.launcher.permission.UPDATE_COUNT`, `com.majeur.launcher.permission.UPDATE_BADGE`, `com.huawei.android.launcher.permission.CHANGE_BADGE`, `com.huawei.android.launcher.permission.READ_SETTINGS`, `com.huawei.android.launcher.permission.WRITE_SETTINGS`, `READ_APP_BADGE`, `com.oppo.launcher.permission.READ_SETTINGS`, `com.oppo.launcher.permission.WRITE_SETTINGS`, `me.everything.badger.permission.BADGE_COUNT_READ`, `me.everything.badger.permission.BADGE_COUNT_WRITE`

Voir le [guide de compilation](../../DEPLOYMENT_GUIDE.md#apk-android-autonome) pour l’installation.
