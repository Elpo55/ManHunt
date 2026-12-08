# Manhunt — v1.2.1 (build 10201)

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
