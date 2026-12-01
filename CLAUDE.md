# Travailler sur ManHunt

Monorepo npm. Le mobile est dans `apps/mobile`, la logique partagée dans `packages/shared` et le moteur serveur dans `supabase/migrations`.

## Contrôles

```sh
npm ci
npm test
npm run typecheck
npm run lint
```

Les tests PGlite exécutent les migrations avec des services Supabase simulés. Pour les vérifications avec de vrais comptes, des appareils et Realtime, voir [le guide de tests](TESTING_GUIDE.md).

## Règles du projet

- Les clients appellent des RPC pour modifier l’état du jeu. L’autorisation et les règles de visibilité des positions restent côté serveur.
- Gardez la parité entre `normalize_config` et `packages/shared/src/config.ts`. Un changement de configuration doit passer les tests de parité.
- Ajoutez les changements de schéma sous forme de nouvelle migration. Appliquez-la d’abord à une base de test et vérifiez les droits par rôle.
- Utilisez des canaux privés pour le jeu. Les interventions administratives sont contrôlées par rôle et journalisées. Les RPC d’administration de partie ne donnent pas accès aux positions brutes.
- Android limite les boutons d’`Alert.alert` à trois. Réutilisez la feuille d’actions pour les menus plus longs.
- Les notifications de partie sont locales. Le plugin iOS `withoutPushEntitlement` préserve la signature locale sans entitlement push.
- Gardez les clés privées, fichiers de signature et mots de passe hors du dépôt.

## Version et distribution

Le manifeste mobile détermine la version et le numéro de build. Alignez les manifestes et le fichier de verrouillage lors d’une nouvelle version. Les notes vont dans [le changelog](CHANGELOG.md). Le [guide de compilation](DEPLOYMENT_GUIDE.md) décrit le build et l’archivage des APK. Vérifiez séparément le code, l’APK et les parcours sur appareils.
