# Stabilisation du code courant

Le dépôt contient déjà des APK 1.0.0 et 1.1.0. Le code courant part de la version 1.1.0 et les correctifs figurent dans la section **Non publié** du [changelog](../CHANGELOG.md).

L’application Expo utilise React Native et MapLibre. Le moteur PostgreSQL contrôle les transitions de partie, les accès et la diffusion des positions. Ce découpage permet de tester les règles et les droits en local. Les écarts de permissions et de GPS entre téléphones, ainsi que le comportement de la connexion hébergée, demandent des essais séparés. [Architecture](ARCHITECTURE.md)

## Changements

| Priorité | Problème | Correction |
| --- | --- | --- |
| Critique | Faux succès de l’arrêt GPS en cas de panne réseau | Coupure des envois locaux, conservation de la demande et confirmation distincte du serveur |
| Critique | Avis de sécurité sur l’outillage Windows | Mise à jour de `cross-spawn` et de `minimatch` |
| Élevée | Réponses tardives ou canaux Realtime interrompus | Vérification du salon et du compte courants, lectures de secours et reconnexion. La lecture en partie expire et la file d’événements reste bornée |
| Élevée | Session ou réglages perdus pendant une écriture | Bascule après l’écriture complète de la session, lecture de l’ancien format et fusion des préférences chargées au démarrage |
| Moyenne | Écrans bloqués sur une erreur | Relance des résultats, du replay, du profil et de la carte. Le replay ajoute des commandes accessibles et trois vitesses |

## Infrastructure

Les correctifs réutilisent le schéma et les RPC existants. Aucune migration n’est nécessaire. La configuration des comptes invités, des modèles e-mail et du nettoyage serveur reste décrite dans le [guide Supabase](../SETUP_GUIDE.md).

## Vérifications

146 tests automatisés passent, dont les tests PostgreSQL sur PGlite. TypeScript, le lint strict, le contrôle des versions Expo et les exports Hermes Android et iOS passent également. L’audit npm affiche zéro vulnérabilité lors du contrôle.

Sur Windows, le projet Android a compilé Java, Kotlin et C++ en debug arm64. La limite de longueur de chemin de l’ancien Ninja a été contournée dans une copie de validation. L’espace disque a bloqué l’assemblage lors de la fusion finale des bibliothèques. Le contrôle iOS couvre la configuration Expo et le bundle, jusqu’à une compilation Xcode sur macOS.

## Suite

La priorité est de finir l’assemblage Android avec davantage d’espace disque, puis de tester sur deux appareils la coupure réseau, l’arrêt GPS et le verrouillage de l’écran. Le test de charge Realtime et les e-mails de bout en bout exigent un projet et des comptes de test. [Guide de tests](../TESTING_GUIDE.md)
