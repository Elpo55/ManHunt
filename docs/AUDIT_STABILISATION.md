# Stabilisation du code courant

Le code courant part de la version 1.1.0. Les correctifs figurent dans la section **Non publié** du [changelog](../CHANGELOG.md). Ils utilisent le schéma et les RPC Supabase existants.

## Changements

| Problème | Correction |
| --- | --- |
| Arrêt GPS affiché comme réussi alors que le serveur ne répondait pas | Coupure locale immédiate, conservation de la demande et confirmation explicite du serveur |
| Réponses tardives ou canaux Realtime interrompus | Vérification du salon et du compte courants, lectures de secours et reconnexion |
| Session ou réglages perdus pendant une écriture | Publication après écriture complète de la session, lecture de l’ancien format et fusion des préférences chargées au démarrage |
| Écrans bloqués sur une erreur | Possibilité de relancer les lectures de résultats, de replay, de profil et de carte |
| Dépendances natives et transitives décalées | Versions Expo alignées et résolutions corrigées pour `cross-spawn` et `minimatch` |

## Vérifications

143 tests automatisés passent, dont les tests PostgreSQL sur PGlite. TypeScript, le lint strict, le contrôle des versions Expo et les exports Hermes Android et iOS passent également. L’audit npm affiche zéro vulnérabilité lors du contrôle.

Sur Windows, le projet Android a compilé Java, Kotlin et C++ en debug arm64. La limite de longueur de chemin de l’ancien Ninja a été contournée dans une copie de validation. L’espace disque a bloqué l’assemblage lors de la fusion finale des bibliothèques. Le contrôle iOS couvre la configuration Expo et le bundle, jusqu’à une compilation Xcode sur macOS.

Les vérifications sur appareils, le transport Realtime hébergé et les e-mails de bout en bout sont décrits dans [le guide de tests](../TESTING_GUIDE.md). Ils nécessitent un projet et des comptes de test.
