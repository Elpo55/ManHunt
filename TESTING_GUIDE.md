# Tester ManHunt

## Contrôles locaux

À la racine du dépôt.

```sh
npm ci
npm test
npm run typecheck
npm run lint -w apps/mobile -- --max-warnings=0
```

`npm run test:unit` teste notamment la logique de jeu, le GPS et les réglages avec modules simulés. `npm run test:db` applique les migrations à PGlite et vérifie les RPC, les droits et la rétention. Ces tests n’exercent pas les connexions hébergées, l’envoi d’e-mails ou les permissions réelles des téléphones.

Pour produire les bundles Android et iOS, lancez `npx expo export --platform all` depuis `apps/mobile`. Un export réussi valide le bundle JavaScript, séparément de la compilation native.

## Essai sur téléphones

Utilisez deux appareils et un projet Supabase de test.

| Parcours | Résultat attendu |
| --- | --- |
| Compte | Invité, inscription par code, liaison de l’adresse et mot de passe oublié. Au redémarrage, la session et les réglages sont conservés. |
| Salon | Création, invitation par code ou lien, équipes et consentement. Après une coupure, le salon retrouve son état. |
| GPS | Refus volontaire puis autorisation. Vérifier la différence entre GPS local, envoi accepté et position ancienne. Tester écran verrouillé sur Android et iOS. |
| Arrêt | Couper la connexion puis confirmer Arrêt. Les envois du téléphone cessent. Rétablir la connexion, rouvrir le jeu et renvoyer la demande d’effacement. |
| Jeu | Vérifier radar, capture sans contact, QR si activé, pause, SOS et fin. Confirmer que chaque équipe reçoit uniquement ses informations autorisées. |
| Fin de partie | Comparer le classement sur les deux appareils. Réessayer une lecture après coupure. Vérifier la chronologie, les différentes vitesses du replay et sa pause en arrière-plan. |
| Accessibilité | Tester les grands caractères, les actions Arrêt et SOS, VoiceOver ou TalkBack et les commandes du curseur de replay. |

Prévoyez le test dans un lieu public sûr. Pour vérifier le retrait et la rétention, utilisez uniquement les comptes et les données de test.

## APK Android

Comparez le nom du paquet, le numéro de build, les architectures et la signature au rapport de build. Sur un appareil compatible, vérifiez l’installation et la mise à jour par-dessus la version précédente signée avec la même clé.

```sh
aapt dump badging CHEMIN_DE_L_APK
apksigner verify --print-certs CHEMIN_DE_L_APK
adb install -r CHEMIN_DE_L_APK
```

## Charge

```sh
npm run test:load -- --players 20 --duration 120 --hunters 6
```

Le script utilise les variables publiques de l’environnement mobile. Il crée des sessions, un salon et une partie de test. Utilisez un projet dédié, vérifiez les quotas et relevez les erreurs RPC, les pertes de messages et les resynchronisations. Ce test n’est pas inclus dans `npm test`.
