# Manhunt — v1.1.0 (build 10100)

Contrôle complet des statistiques par le propriétaire, et correctif de la barre d'onglets. Build Android : 10100.

### Ajouté — administration (propriétaire uniquement, motif obligatoire, journalisé, joueur informé)
- **Niveau et XP** visibles sur la fiche joueur et modifiables : choix direct du niveau (1 à 99, l'XP est placée au début du niveau) ou saisie de l'XP exacte.
- **Forcer des valeurs** : une correction incohérente (ex. plus de victoires que de parties) peut être enregistrée après confirmation ; le journal l'indique « Forcé ».
- **Recalcul depuis l'historique** : parties, victoires, défaites, égalités, captures, survie, score, balises, XP et séries recalculés à partir des parties terminées et comptées.
- XP de chaque partie dans l'historique de la fiche joueur ; recalculs visibles dans l'historique des corrections.
- Les succès restent attribuables ou retirables un par un (inchangé).

### Serveur
- Migration `20261129001060_admin_full_stats.sql` : `admin_player_detail` (XP, niveau), `admin_correct_stats` (option `p_force`), nouvelle `admin_recompute_stats`. Valeurs négatives ou non entières toujours refusées.

### Corrigé
- **Barre d'onglets coupée en bas de l'écran** (icônes et libellés masqués par la barre de navigation du téléphone) : sa hauteur suit désormais la zone sûre de chaque appareil (boutons Android, navigation par gestes, iPhone).
