# Sécurité et confidentialité

## Partage de position

Chaque joueur accepte les règles et le partage avant de participer. Le serveur vérifie l’appartenance à la partie, l’état du joueur, le consentement et la validité de la mesure. L’application arrête le suivi à la sortie du jeu, à la déconnexion ou à la fin de la partie. Le GPS en arrière-plan dépend des autorisations, des réglages d’économie d’énergie et des limites du téléphone.

Les mesures brutes restent dans `private.player_positions` et `private.position_history`. L’API mobile expose des vues et des événements filtrés. Les coéquipiers voient une position arrondie. La visibilité des autres joueurs varie avec le mode, les capacités et les règles de la partie. Le replay et la vue spectateur sont limités aux joueurs autorisés par le serveur.

**Arrêt** coupe les nouveaux envois du téléphone immédiatement. Le retrait du joueur et l’effacement côté serveur sont confirmés par la RPC `safety_stop`. En cas de coupure réseau, l’application garde la demande et propose de la renvoyer. Tant que la confirmation manque, une position déjà reçue par le serveur peut rester visible selon les règles de la partie.

**SOS** met la partie en pause et informe les participants. Le partage d’une position dans l’alerte demande un accord séparé. Jouez dans des lieux publics autorisés, respectez la circulation et gardez les captures sans contact. En cas d’urgence, contactez les secours.

## Rétention et retrait

| Donnée | Traitement |
| --- | --- |
| Positions brutes et événements de position | Éligibles à la purge 24 h après la fin de partie |
| Replay | Accessible au plus 24 h aux participants autorisés si la fonction est activée |
| Autres événements de partie | Éligibles à la purge après 30 jours |
| Traces du joueur après un arrêt de sécurité | Effacées par le serveur lorsque l’arrêt aboutit |
| Compte | La suppression depuis Profil déclenche la RPC de suppression du compte. Le rôle propriétaire doit être transféré au préalable |

La purge effective se fait au prochain passage du nettoyage. En hébergement, configurez le travail `pt-cleanup`. La limite de lecture du replay s’applique indépendamment de ce travail. [Configuration Supabase](../SETUP_GUIDE.md#realtime-et-nettoyage)

## Droits et secrets

Les politiques RLS et les RPC contrôlent les accès. Les autorisations Realtime suivent les salons, équipes et joueurs. Les actions d’administration sont vérifiées par rôle et journalisées. Le propriétaire peut corriger des statistiques selon les droits prévus. Les interfaces d’administration de partie ne donnent pas accès aux positions brutes.

Le client contient l’URL du projet et sa clé publique. Gardez les clés privilégiées, le SMTP et les clés de signature côté serveur ou dans le stockage prévu pour ces secrets. Les jetons de session sont stockés dans le trousseau du téléphone. La recherche d’un lieu transmet la saisie au fournisseur de géocodage. Le fournisseur de tuiles reçoit les demandes de carte.

Les contrôles de vitesse et de fraîcheur rejettent des mesures incohérentes. Ils ne prouvent pas à eux seuls la présence physique d’un joueur.
