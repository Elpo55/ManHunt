# Manhunt — v1.0.0 (build 10000)

Première version majeure de ManHunt : navigation par onglets, premier lancement guidé, règles complètes, progression (XP, niveaux, insignes) et débrief enrichi. Build Android : 10000.

### Ajouté
- **Navigation par onglets** : Accueil · Jouer · Profil · Réglages. Salon, partie et administration s'ouvrent par-dessus.
- **Accueil** : niveau et barre d'XP, reprise de la partie en cours, actions rapides, raccourcis (Règles, Salons, Classement).
- **Onglet Jouer** : créer ou rejoindre un salon, liste de vos salons, configurations enregistrées.
- **Premier lancement en 3 étapes** : profil → règles de sécurité à accepter → autorisations. L'acceptation est enregistrée par le serveur (date et version) et redemandée si les règles changent.
- **Écran Règles** (lisible sans compte) : principe, déroulement, capture, zone, balises et extraction, radar, équipe, sécurité ; modes et capacités de chaque camp.
- **Progression** :
  - XP attribuée par le serveur à la fin de chaque partie comptée (participation, victoire ou égalité, captures, balises, extraction, survie ; plafonds par partie) ;
  - 99 niveaux et titres de rang (Recrue, Agent, Opérateur, Aguerri, Commandant, Légende) ;
  - **insignes à paliers** (Bronze → Diamant) pour Parties, Victoires, Séries, Captures et Balises, plus les exploits uniques ;
  - 7 nouveaux paliers ; l'XP et les paliers des parties déjà jouées sont recalculés automatiquement.
- **Débrief** : XP gagnée avec son détail, passage de niveau, insignes débloqués pendant la partie, temps forts (chronologie complète sur demande).
- Notification « Niveau N atteint » en fin de partie.
- Administration : l'XP fait partie des statistiques corrigeables par le propriétaire (motif obligatoire, journalisé).

### Modifié
- **Liens d'invitation : `manhunt://join?code=…`** (remplace `traque://`, qui n'est plus reconnu). Le code et le QR du salon fonctionnent comme avant.
- Écran de partie réorganisé en composants indépendants (HUD, panneau, dock, actions), sans changement de comportement.
- Couleurs des repères d'équipe, des avatars et des notifications alignées sur la palette tactique (avatars existants conservés).
- Consignes de sécurité unifiées (salon, premier lancement, écran Règles).
- Deux succès renommés : « Pilier » (50 parties) et « Premier relevé » (première balise).

### Serveur
- Migration `20261129001050_progression_safety.sql` (additive) : colonnes `xp` et `safety_version`, barème `private.game_xp`, niveaux `private.level_for`, RPC `accept_safety_rules` et `get_my_game_result`. Le partage de position (`set_location_consent`) exige désormais les règles de sécurité acceptées.

### Notes
- Mise à jour depuis la v0.6.0 : même clé de signature, la session est conservée. Au premier lancement, chaque joueur doit accepter les règles de sécurité.
