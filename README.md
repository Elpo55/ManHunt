# ManHunt

Jeu de traque géolocalisé entre amis, sur Android et iOS. Un hôte crée un salon privé et définit une zone de jeu. Les participants rejoignent le salon avec un code, acceptent les règles et choisissent leur équipe. La capture se valide dans l’application, sans contact physique.

ManHunt propose quatre modes (Classique, Infection, Royale et Mister X), des objectifs configurables et un débrief de fin de partie. Le partage GPS s’active pendant la partie avec l’accord du joueur. Le bouton **Arrêt** coupe les envois de son téléphone.

## Développement

Utilisez une version de Node.js acceptée par [le manifeste](package.json), par exemple Node 22.13+ sur la branche 22 ou Node 24.3+ sur la branche 24, et une version récente de npm 11.

```sh
npm ci
npm test
npm run typecheck
npm run lint
```

Ces commandes fonctionnent sans accès à Supabase. Pour lancer le jeu, configurez [les services](SETUP_GUIDE.md), puis installez un [build de développement](DEPLOYMENT_GUIDE.md). Expo Go ne fournit pas les modules natifs nécessaires à la carte et au GPS en arrière-plan.

```sh
npm run mobile
```

## Dépôt

| Dossier | Contenu |
| --- | --- |
| `apps/mobile` | Application Expo, React Native et Expo Router |
| `packages/shared` | Règles, état de partie, horloge serveur et fonctions cartographiques |
| `supabase` | Migrations PostgreSQL, droits d’accès et tâches de maintenance |
| `tests` | Tests Vitest et scénarios PostgreSQL locaux avec PGlite |
| `releases` | APK Android archivés avec leurs notes et rapports de build |

La dernière version Android archivée est [1.1.0, build 10100](releases/v1.1.0/BUILD_REPORT.md). Le [changelog](CHANGELOG.md) distingue les changements du code courant des versions archivées.

## Documentation

- [Configuration de Supabase et de la carte](SETUP_GUIDE.md)
- [Builds Android et iOS](DEPLOYMENT_GUIDE.md)
- [Tests automatisés et essais sur téléphone](TESTING_GUIDE.md)
- [Architecture et flux de données](docs/ARCHITECTURE.md)
- [Sécurité et rétention des données](docs/SECURITY.md)
- [Quotas et dépendances externes](docs/QUOTAS.md)
