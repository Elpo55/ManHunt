# Architecture

## Application

`apps/mobile` contient les écrans Expo Router, les permissions, le stockage local et les adaptateurs natifs. La carte MapLibre utilise OpenStreetMap via le fournisseur configuré. Le suivi GPS combine une souscription au premier plan et une tâche en arrière-plan quand le téléphone l’autorise.

`packages/shared` contient les types, les règles, le contrôleur, l’horloge serveur, la géométrie et les couches de carte. Il ne dépend pas de React Native. Les capacités et la configuration existent aussi dans le moteur SQL. Les tests de parité vérifient les réglages reconnus des deux côtés.

## Supabase

Supabase Auth gère les sessions invitées et e-mail. L’application garde les jetons dans SecureStore. Les opérations du jeu passent par des fonctions PostgreSQL appelées en RPC. Le serveur fixe les équipes, les échéances et le résultat, contrôle la participation et valide les captures.

Les données brutes de localisation restent dans `private`. Les clients lisent une vue filtrée et s’abonnent à des canaux privés Realtime. Il existe des flux pour le salon, la partie, l’équipe et le joueur. Les topics d’équipe changent lorsque la composition évolue.

## Flux d’une partie

1. Chaque client charge l’état courant. Le serveur fournit aussi une référence horaire pour les délais affichés.
2. Le téléphone montre sa mesure GPS locale et limite l’envoi à la mesure la plus récente. Le serveur contrôle la fraîcheur, le consentement, la précision et la cohérence du déplacement.
3. PostgreSQL arrondit les données avant diffusion selon l’audience et les règles de la partie. Le séquenceur client repère les messages manquants et relit l’état si nécessaire.
4. Si Realtime décroche, le client reprend périodiquement une lecture RPC au premier plan. Le retour dans l’application déclenche une resynchronisation.
5. Les échéances sont traitées par le moteur sur les battements, les appels aux échéances et, si elle est configurée, la tâche planifiée. La capture par code, les capacités et les objectifs suivent les mêmes vérifications côté serveur.

L’hôte gère la partie dans son salon. L’administration globale utilise des rôles et des RPC distinctes. Voir [Sécurité](SECURITY.md) pour les limites de visibilité et la rétention.

## Entrées utiles

| Sujet | Source |
| --- | --- |
| Navigation | `apps/mobile/src/app/` |
| Session et RPC | `apps/mobile/src/lib/auth.tsx`, `secureSession.ts`, `api.ts` |
| GPS et temps réel | `apps/mobile/src/lib/location/`, `realtime/`, `game/` |
| Contrôleur et état | `packages/shared/src/controller.ts`, `state.ts`, `sequencer.ts` |
| Moteur et politiques | `supabase/migrations/` |
| Scénarios locaux | `tests/unit/`, `tests/db/` |
