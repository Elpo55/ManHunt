# ManHunt — Feuille de route v1.0.0

État de départ : v0.6.0 (build 600), 2026-11-29. Document de planification : rien n'est implémenté.
ManHunt est un produit indépendant. `docs/reference/huntreal/` n'a servi qu'à repérer des idées générales ;
aucun code, nom, texte, visuel, son ni service de HuntReal n'est repris, et aucune compatibilité n'est prévue.

---

## 1. Vision

ManHunt 1.0.0 est **la première version stable** : un jeu de traque entre amis, fiable sur le terrain,
qu'on comprend sans explication orale, et qui donne envie de rejouer.
- **Fiable** : aucune régression sur ce qui existe ; parties complètes validées sur de vrais téléphones.
- **Compréhensible** : navigation par onglets, premier lancement guidé, règles complètes dans l'application.
- **Motivant** : XP, niveaux, insignes et débrief qui montre ce qu'on a gagné.
- **Responsable** : positions privées, arrondies et effacées après 24 h, SOS, administration. Aucune nouvelle
  mécanique de localisation réelle.
- **Gratuit et autonome** : Supabase et services actuels, aucun service payant, aucune nouvelle dépendance lourde.

## 2. Vérification de l'audit précédent

| Point de l'audit | Vérification | Correction |
|---|---|---|
| Écran de partie monolithique (719 lignes) | Confirmé : `KeepAwake`, `ActionButton`, `TeamTab`, `Sheet` + écran dans un seul fichier | — |
| Extraction « partielle / à vérifier » | **Inexact** : l'extraction existe (`config.ts` `objectives.extraction*`, `state.ts`, migration 1010) | Présente |
| Schéma `traque://` | Confirmé : `app.config.ts` (`scheme`), `join.tsx:32`, `room/[id]/index.tsx:85` | Également déclaré par HuntReal → conflit réel |
| Pas de notifications push | Confirmé (aucun jeton push) | — |
| Simulation | Uniquement un test de charge serveur (`tests/db/simulation.test.ts`), pas de bots côté application | — |
| Restes de l'ancienne palette | Confirmé : `MARKER_KINDS` (`rules.ts`), `AVATAR_TINTS` (`avatars.ts`) | — |
| Identifiants internes `traque.*` | `lib/settings.ts` (clé de stockage), `lib/location/tracking.ts` (tâche de fond) | **À conserver** : invisibles, aucune ambiguïté ; les renommer ferait perdre les réglages |
| Valeurs par défaut `projet-traque` / `com.example.projettraque` | `app.config.ts` (slug, identifiant de secours) | Le slug change l'identité EAS : à garder tant qu'EAS n'est pas utilisé |
| `docs/reference/huntreal/` dans un **dépôt public** | Les fichiers ne sont pas encore commités | Voir risque R1 |

## 3. Périmètre retenu pour la v1.0.0

| # | Lot | Pourquoi dans la 1.0 | Serveur |
|---|---|---|---|
| L1 | **Socle** : schéma `manhunt://`, docs à jour, harmonisation de la palette | Faible risque, supprime une ambiguïté réelle | Non |
| L2 | **Refactorisation de l'écran de partie** en composants, sans changement visible | Prérequis à toute évolution, à faire avant le reste | Non |
| L3 | **Navigation par onglets** : Accueil · Jouer · Profil · Réglages | Structure d'une app aboutie | Non |
| L4 | **Premier lancement** : profil → règles de sécurité (acceptation) → autorisations | Compréhension et sécurité | Oui (petite migration) |
| L5 | **Écran Règles complet** : rôles, modes, capture, capacités, objectifs, extraction, SOS, sécurité | Indispensable sans explication orale | Non |
| L6 | **Progression** : XP calculée par le serveur, niveaux, insignes à paliers | Envie de rejouer ; base de statistiques déjà présente | Oui (migration) |
| L7 | **Débrief enrichi** : XP gagnée, niveau, insignes débloqués, temps forts, statistiques personnelles | Valorise la progression | Lecture seule |
| L8 | **Accueil enrichi** : reprendre une partie en cours, dernière partie, niveau, raccourcis | Point d'entrée clair | Non |

### Schéma de liens
- Nouveau schéma **`manhunt://`** seul. **`traque://` n'est plus déclaré** (HuntReal le déclare aussi : Android
  pourrait proposer les deux applications).
- Conséquence acceptée : les anciens liens `traque://join?code=…` ne s'ouvrent plus. Le **code** et le **QR**
  restent valables. À signaler dans le CHANGELOG et le message aux testeurs.
- Le lien partagé contient aussi le code en clair (« Code : XXXXXX ») pour rester utilisable sans lien.

## 4. Reporté après la v1.0.0

| Fonction | Version visée | Raison du report |
|---|---|---|
| Leçons avec adversaires simulés (hors ligne, carte fictive, sans GPS) | 1.1 | Gros chantier ; mieux construit sur une 1.0 stable et des règles validées |
| Personnages originaux et capacités ultimes | 1.2 | Modifie le moteur de capacités ; équilibrage impossible sans parties réelles ; contenus originaux à concevoir (noms, rôles, visuels) |
| Connexion Google / Apple | 1.x | Configuration de comptes tiers ; Apple exige un compte développeur |
| Notifications push (invitations) | 1.x | Push iOS impossible avec le compte Apple gratuit |
| Parties programmées | 1.x | Dépend du push pour les rappels |
| EAS Update | 1.x | Nécessite un compte Expo |
| Vocal | ≥ 2.0 | Service tiers, coût, permissions micro, modération |
| Missions photo avec IA, pages ville, abonnement | Non prévu | Services payants, contraire aux objectifs |

## 5. Étapes de développement

Ordre imposé : on **refactorise et on valide sur le terrain avant d'ajouter**.

### Étape 0 — Préparation (sans changement fonctionnel)
- Branche `release/1.0` ; `main` reste en 0.6.0 jusqu'à la publication.
- Décider du sort de `docs/reference/huntreal/` (R1) et de `AUDIT_SUMMARY.md`.
- Builds de test `1.0.0-rc.N` (voir §9) : adapter `apps/mobile/app.config.ts` et `scripts/release-apk.mjs`.
- Poste : installer un JDK 21 durable et corriger `JAVA_HOME`.

### Étape 1 — Socle (L1)
- `apps/mobile/app.config.ts` : `scheme: "manhunt"`.
- `apps/mobile/src/app/join.tsx`, `apps/mobile/src/app/room/[id]/index.tsx` : liens `manhunt://`.
- `packages/shared/src/rules.ts` (`MARKER_KINDS`), `packages/shared/src/avatars.ts` (`AVATAR_TINTS`) : palette v0.6.0,
  en gardant les clés stockées (`glyphe:teinte`) compatibles.
- `REMAINING_TASKS.md`, `README.md`, `DEPLOYMENT_GUIDE.md`, `TESTING_GUIDE.md` : état réel (dépôt public,
  APK versionnés, e-mail confirmé).

### Étape 2 — Refactorisation de l'écran de partie (L2)
- Créer `apps/mobile/src/components/game/` : `GameHud.tsx`, `PhaseBanner.tsx`, `AbilityBar.tsx`, `ActionButton.tsx`,
  `TeamPanel.tsx` (ex-`TeamTab`), `GameSheet.tsx` (ex-`Sheet`), `KeepAwake.tsx`.
- `apps/mobile/src/app/game/[id]/index.tsx` : orchestration uniquement (cible < 250 lignes).
- Aucune modification de `useGame.ts`, `packages/shared/src/state.ts` ni du serveur.
- **Jalon rc.1** : APK de test + partie réelle à 2 téléphones minimum, comparaison avec la v0.6.0.

### Étape 3 — Navigation par onglets (L3, L8)
- Créer `apps/mobile/src/app/(tabs)/_layout.tsx` (`Tabs` d'Expo Router, déjà inclus : aucune dépendance) et
  `(tabs)/index.tsx` (Accueil), `(tabs)/play.tsx` (créer, rejoindre, configurations), `(tabs)/profile.tsx`, `(tabs)/settings.tsx`.
- Les écrans `profile.tsx`, `settings.tsx` deviennent des onglets ; `admin/*`, `room/*`, `game/*`, `join`, `report`,
  `leaderboard`, `configs`, `privacy`, `permissions` restent dans la pile.
- `apps/mobile/src/app/_layout.tsx` : pile racine contenant le groupe `(tabs)`.
- `apps/mobile/src/components/Guard.tsx` : vérifier les redirections avec les nouveaux chemins.
- Retour à la partie en cours depuis l'Accueil (bandeau « Partie en cours »).

### Étape 4 — Premier lancement et règles (L4, L5)
- Créer `apps/mobile/src/app/rules.tsx` et `packages/shared/src/content/rules.ts` (contenu pur, testé, rédigé pour ManHunt).
- `apps/mobile/src/app/onboarding.tsx` : 3 étapes (profil → règles de sécurité à accepter → autorisations),
  en réutilisant `ProfileForm.tsx` et `lib/location/permissions.ts`.
- Migration `supabase/migrations/<date>001050_rules_acceptance.sql` : `profiles.safety_accepted_at`,
  `profiles.safety_version` + RPC `accept_safety_rules(version)`. **Justification** : preuve que les règles ont été
  présentées, et nouvelle acceptation si elles changent.
- Le lancement d'une partie exige l'acceptation (contrôle côté serveur dans la RPC de démarrage ou d'entrée dans le salon).

### Étape 5 — Progression (L6)
- Migration `<date>001060_progression.sql` :
  - `profiles.xp` (entier ; écriture réservée au serveur) ; niveau **calculé** (fonction pure, pas stocké) ;
  - attribution de l'XP dans la fin de partie (à côté de l'insertion dans `game_statistics`) : participation,
    victoire, captures, objectifs, extraction, survie ; plafonds anti-abus ; parties `counted = false` exclues ;
  - insignes à paliers sur les statistiques existantes (parties, victoires, captures, objectifs, distance)
    dans `achievements` / `player_achievements` ;
  - **rattrapage** : XP initiale recalculée depuis `game_statistics` existant ;
  - `admin_correct_stats` étendu à l'XP (propriétaire, motif, `admin_audit`).
- `packages/shared/src/progression.ts` : courbe de niveaux et barème partagés, **parité testée** avec le SQL.
- `apps/mobile/src/components/ProgressPanels.tsx`, `apps/mobile/src/app/profile.tsx` : niveau, barre d'XP, insignes.
- `apps/mobile/src/lib/api.ts` : types et appels.

### Étape 6 — Débrief enrichi (L7)
- `apps/mobile/src/app/game/[id]/results.tsx` : XP gagnée (détail du barème), passage de niveau, insignes débloqués,
  temps forts issus de `packages/shared/src/journal.ts`, statistiques personnelles, accès au replay.
- RPC de lecture du gain d'XP de la partie (ou extension de la RPC de résultats existante).
- Aucune donnée de position supplémentaire ; le replay garde sa limite de 24 h.

### Étape 7 — Stabilisation et publication
- Gel des fonctionnalités ; uniquement des corrections.
- Campagne de tests terrain (§7) sur `1.0.0-rc.N`, guide iOS mis à jour, testeur iOS si disponible.
- Publication 1.0.0 (§9).

## 6. Dépendances

- **Aucune nouvelle dépendance npm** prévue : `Tabs` d'Expo Router, MapLibre, Reanimated (non requis), kit UI existant.
- Serveur : 2 migrations nouvelles (1050, 1060), additives, sans réécrire les anciennes. Parité
  `normalize_config` inchangée sauf si une option de configuration est ajoutée.
- Outillage : JDK 21, Android SDK (déjà présent), worktree `C:/tqb`.

## 7. Tests et validations

### Automatisés (bloquants)
- `npm run typecheck`, `npm run lint`, `npm test` : tous verts ; les 107 tests existants inchangés ou adaptés sans affaiblissement.
- Nouveaux tests :
  - `tests/db/progression.test.ts` : XP non modifiable par le client (RLS), barème, plafonds, rattrapage,
    parties non comptées, correction admin tracée ;
  - `tests/db/safety-rules.test.ts` : partie refusée sans acceptation, nouvelle acceptation si la version change ;
  - `tests/unit/progression.test.ts` : courbe de niveaux, parité SQL ↔ TypeScript ;
  - `tests/unit/rules-content.test.ts` : chaque mode et chaque capacité a une règle rédigée.

### Manuels sur téléphone (bloquants pour la 1.0.0)
- Installation propre **et** mise à jour depuis la v0.6.0 (session conservée).
- Une partie complète **par mode** (Classique, Infection, Mister X, Royale) avec ≥ 2 téléphones, idéalement 4.
- Capture par code et par QR, SOS (pause / reprise), objectifs, extraction, spectateur.
- Écran verrouillé et application en arrière-plan pendant une partie.
- Premier lancement complet ; liens `manhunt://` ; code et QR.
- Clavier sur Android 15+ et sur Android ≤ 14 ; petit écran.
- XP et insignes cohérents après plusieurs parties ; débrief juste.
- iOS : compilation et partie par un testeur macOS, **si disponible**. Sinon : explicitement « non testé ».

## 8. Risques

| # | Risque | Impact | Parade |
|---|---|---|---|
| R1 | `docs/reference/huntreal/` publié sur un **dépôt public** : analyse d'une application tierce | Juridique / image | **Ne pas le commiter** (dossier local ou `.gitignore`), ou rendre le dépôt privé |
| R2 | Régression lors de la refactorisation de la partie | Élevé | Refactorisation isolée, sans changement de logique, validée sur le terrain (rc.1) avant toute fonctionnalité |
| R3 | Onglets : redirections de `Guard`, retour arrière Android, liens profonds | Moyen | Tests manuels des parcours, routes de pile conservées |
| R4 | Migration de progression sur les données réelles | Moyen | Migration additive, rattrapage testé sur PGlite, sauvegarde avant `db push` |
| R5 | Changement de schéma : anciens liens d'invitation inopérants | Faible | Code et QR inchangés ; annonce aux testeurs |
| R6 | Jamais de test terrain à ce jour | Élevé | Tests terrain obligatoires dès rc.1 |
| R7 | iOS impossible à compiler depuis Windows | Moyen | Guide testeur à jour ; publication possible avec iOS « non testé » documenté |
| R8 | Taille de l'APK (78 Mo) proche de la limite GitHub (100 Mo) | Moyen | APK surtout en GitHub Release ; surveiller la taille à chaque build |
| R9 | Poste de build (`JAVA_HOME` invalide) | Faible | JDK 21 durable, chemin documenté |
| R10 | Glissement de périmètre (personnages, leçons) | Moyen | Reportés explicitement en 1.1 / 1.2 |

## 9. Versionnement et APK

- **Versions de développement** : `1.0.0-rc.1`, `rc.2`… pour les tests terrain. Ce sont des builds de test, jamais
  présentés comme la version finale.
  - Proposition : versionCode `9900 + N` (supérieur à 600, inférieur à 10000) ; adaptation nécessaire dans
    `app.config.ts` et `scripts/release-apk.mjs` (format `X.Y.Z-rc.N`). **À valider.**
  - Dépôt dans `releases/v1.0.0-rc.N/` (ou en Release GitHub « pre-release » uniquement), clé de débogage.
- **Pas de 0.7.0, 0.8.0…** : `apps/mobile/package.json` passe directement de 0.6.0 à `1.0.0` lors de la publication
  (racine et `packages/shared` alignés).
- **Publication 1.0.0** (règles de `CLAUDE.md`) :
  1. Version `1.0.0`, build **10000** (calculé automatiquement).
  2. Section `## [1.0.0] — date` dans `CHANGELOG.md`, avec la rupture du lien `traque://` mentionnée.
  3. Migrations 1050 et 1060 appliquées au projet Supabase (`npx supabase db push --remote --yes`) après sauvegarde.
  4. `npm run release:apk` → `releases/v1.0.0/Manhunt-v1.0.0.apk`, `CHANGELOG.md`, `BUILD_REPORT.md`.
  5. Commit, fusion de `release/1.0` dans `main`, étiquette `v1.0.0`, envoi sur GitHub.
  6. Release GitHub `v1.0.0` avec l'APK (lien de téléchargement direct pour les testeurs).
- **Signature** : clé de débogage par défaut. Pour une 1.0 durable, il est **recommandé** que tu crées toi-même une clé
  personnelle (variables `TRAQUE_KEYSTORE*`). Attention : changer de clé oblige tes amis à désinstaller la version
  précédente une fois.

## 10. Critères de stabilité et de publication

La 1.0.0 n'est publiée que si **tous** ces critères sont remplis :
1. Typage, lint et tests automatisés verts, nouveaux tests inclus.
2. Aucune fonctionnalité de la v0.6.0 perdue (liste de contrôle `TESTING_GUIDE.md`).
3. Au moins une partie réelle complète par mode, sur ≥ 2 téléphones Android, sans blocage.
4. Mise à jour depuis la v0.6.0 vérifiée sur téléphone.
5. Aucun bug bloquant ou majeur ouvert ; les bugs mineurs connus sont listés dans le CHANGELOG.
6. Migrations appliquées en production, avec rattrapage d'XP vérifié sur les comptes existants.
7. Contrôles du `BUILD_REPORT.md` réussis : version et build, signature, absence de secret, permissions inchangées
   (pas de micro, pas de pastilles d'icône).
8. Aucun élément de HuntReal dans le code, les assets ou les textes ; `docs/reference/huntreal/` hors du dépôt public.
9. Documentation à jour : README, CHANGELOG, TESTING_GUIDE, REMAINING_TASKS, guide iOS (version 1.0.0).
10. Statut iOS indiqué honnêtement (testé ou non testé).

## 11. Décisions prises (2026-11-29)

1. Périmètre L1 à L8 validé ; leçons en 1.1, personnages et ultimes en 1.2.
2. `docs/reference/` et `AUDIT_SUMMARY.md` restent **en local** (exclus par `.gitignore`).
3. **Pas de builds `rc`** : un seul APK à la fin, `releases/v1.0.0/Manhunt-v1.0.0.apk`. Les §5 (jalon rc.1) et §9
   (versions de développement) ne s'appliquent pas : la validation intermédiaire repose sur les tests automatisés,
   et les tests terrain se font sur l'APK 1.0.0.
4. `traque://` abandonné, remplacé par `manhunt://` (les liens d'invitation n'étaient pas utilisés).
5. Clé de débogage conservée ; clé personnelle seulement si nécessaire.

## 12. Avancement (2026-11-29)

| Lot | État | Principaux fichiers |
|---|---|---|
| L1 Socle | Fait | `app.config.ts` (`manhunt://`), `rules.ts`, `avatars.ts`, docs |
| L2 Écran de partie | Fait (719 → ~230 lignes) | `components/game/{GameHud,GameSheet,TeamPanel,GameDock,AbilityBar,ActionButton}.tsx`, `lib/game/{hud,useGameAlerts}.ts` |
| L3 Onglets | Fait | `app/(tabs)/{_layout,index,play,profile,settings}.tsx` |
| L4 Premier lancement | Fait | `app/onboarding.tsx`, `components/SafetyRules.tsx`, migration 1050 |
| L5 Règles | Fait | `app/rules.tsx`, `packages/shared/src/guide.ts` |
| L6 Progression | Fait | `packages/shared/src/progression.ts`, migration 1050, `components/LevelBar.tsx`, `ProgressPanels.tsx` |
| L7 Débrief | Fait | `app/game/[id]/results.tsx`, RPC `get_my_game_result` |
| L8 Accueil | Fait | `app/(tabs)/index.tsx` |

Tests : 123 réussis (dont 16 nouveaux : `tests/db/progression.test.ts`, `tests/unit/progression.test.ts`).
Non réalisé : tests sur téléphone, partie réelle, iOS.
