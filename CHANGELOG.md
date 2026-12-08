# Changelog

## [1.2.1] — 2026-12-08

Intègre les corrections de stabilisation (PR #1) à la version 1.2.0 (animation de lancement). Aucun changement serveur. Build Android : 10201.

### Jeu et compte

- Arrêt immédiat des envois GPS sur le téléphone. Si le serveur ne répond pas, la demande d’effacement peut être renvoyée après réouverture de la partie.
- Diagnostics GPS avec accès aux autorisations et relance du suivi. Lecture de secours des salons et parties pendant la reconnexion Realtime.
- Annulation d’une lecture de partie bloquée. Si trop d’événements arrivent pendant une lecture, le client recharge l’état complet.
- Erreurs de connexion, de confirmation e-mail et d’historique visibles. Une réponse de profil tardive ne remplace plus le profil du compte courant.
- Écriture de session par bascule dans SecureStore. Les sessions existantes sont relues. Un retour à un ancien binaire après conversion peut demander une reconnexion.
- Préférences conservées quand elles sont modifiées au démarrage. Les notifications attendent leur chargement et utilisent le canal de partie sur Android.

### Résultats et carte

- Chargements du classement, du bilan et de la chronologie indépendants et relançables. Affichage progressif des événements.
- Replay à ×10, ×30 et ×60, curseur accessible et pause en arrière-plan.
- Recherches de lieux regroupées, limitées et annulées en cas de délai dépassé. Relance du fond de carte et affichage des erreurs de cartes hors ligne.

### Outillage

- Versions des modules Expo SDK 58 alignées. Corrections des dépendances transitives `cross-spawn` et `minimatch`.
- Guides de configuration, de build et de tests actualisés. [Validation du code courant](docs/AUDIT_STABILISATION.md)

## [1.2.0] — 2026-12-08

Animation de lancement. Build Android : 10200.

### Ajouté
- **Animation de lancement (3 s)** à chaque démarrage, sur fond sombre quadrillé :
  - l'emblème se construit (anneaux tracés, repères qui se mettent en place, passage de 92 % à 100 %) ;
  - l'aiguille du radar balaie deux tours avec une traînée, puis se verrouille sur le chasseur : le point rouge apparaît avec deux impulsions et un anneau radar ;
  - le nom **MANHUNT** s'affiche lettre par lettre dans la police des titres de l'app, puis l'étiquette « Traque grandeur nature ».
- L'image finale est exactement l'icône de l'app. Toucher l'écran passe l'animation ; avec « Réduire les animations », l'image finale s'affiche directement.
- Référence graphique : `apps/mobile/assets/brand/launch-animation.svg`.

### Modifié
- L'écran de démarrage natif n'affiche plus que le fond sombre : l'animation prend le relais sans saut d'image.
- Nouvelle dépendance `react-native-svg` (incluse dans Expo, compatible Android et iOS).

## [1.1.0] — 2026-11-29

- Le propriétaire peut modifier l’XP et les niveaux, ou recalculer les statistiques à partir des parties comptées. Les actions nécessitent un motif et figurent dans le journal.
- La barre d’onglets tient compte de la zone sûre du téléphone.
- Migration `20261129001060_admin_full_stats.sql`. APK Android build 10100.

## [1.0.0] — 2026-11-29

- Navigation par onglets, accueil avec reprise de partie, premier lancement guidé et écran des règles accessible sans compte.
- XP, niveaux et insignes attribués par le serveur. Débrief avec progression et temps forts.
- Invitations via `manhunt://join?code=…`. Le serveur demande l’acceptation de la version courante des consignes.
- Migration `20261129001050_progression_safety.sql`. APK Android build 10000.

## [0.6.0] — 2026-11-29

- Refonte des écrans, du fond de carte, de l’icône et des chargements. Prise en compte du réglage de réduction des animations.
- Zones interdites dessinées par polygone. Correction de la saisie masquée par le clavier, des signalements et du délai de répétition des notifications.
- APK Android build 600.

## [0.5.0] — 2026-11-21

- Inscription, changement d’adresse et récupération par code e-mail.
- Correction des statistiques et des succès par le propriétaire, accès journalisé à l’adresse complète et suppression de compte.
- Migrations `20261121001030_admin_stats_privacy.sql` et `20261121001040_account_deletion.sql`. APK Android build 500.

## [0.4.0] — 2026-11-20

- Administration par rôle, sanctions, signalements et journal des actions.
- Modes Royale et Mister X, capture QR, objectifs, zones interdites et vue spectateur différée.
- SOS, repères et messages d’équipe, configurations de salon enregistrées, téléchargements de carte, replay et notifications locales.
- Migrations `20261120001000` à `20261120001020`. APK Android build 400.

## [0.3.1] — 2026-11-19

- Retrait d’autorisations Android inutilisées et renforcement de la vérification du bundle et de la signature.
- Build Windows dans un chemin court avec une version récente de CMake et Ninja. APK Android build 301.

## [0.3.0] — 2026-11-19

- Premier APK Android archivé, build 300.
- Limitation des envois GPS et sérialisation des démarrages et arrêts du suivi. Confidentialité renforcée pour les événements de position après la partie.
- Reprise des liens d’invitation après connexion, profils rechargeables et menus Android adaptés.

## [0.2.0] — 2026-11-18

- Passage du web à Expo sur Android et iOS, avec GPS réel, carte MapLibre et logique partagée. [Historique de la migration](docs/MIGRATION_MOBILE_GPS.md)

## [0.1.0] — 2026-11-18

- Première version web avec positions virtuelles, comptes, salons privés et jeu temps réel. L’étiquette `v0.1.0-web` conserve cette version.
