# Quotas et services externes

## Supabase

La consommation dépend de la durée des parties, du nombre de joueurs, de la fréquence GPS et des abonnements Realtime. À titre d’ordre de grandeur, 20 joueurs qui envoient toutes les cinq secondes pendant 30 minutes déclenchent environ 7 200 envois de position. Ce calcul exclut les battements, les lectures et la diffusion des messages.

Surveillez les requêtes, les connexions et messages Realtime, la bande passante et la taille de la base. Vérifiez les limites de votre projet avant un test de charge. [Tarifs Supabase](https://supabase.com/pricing)

## Carte

OpenFreeMap fournit le fond de carte par défaut. MapTiler et un fournisseur compatible TileJSON sont configurables. Les téléchargements locaux utilisent un style pris en charge par le fournisseur et sont limités à 4 000 tuiles dans l’application.

La recherche manuelle utilise Nominatim par défaut. ManHunt espace les demandes et met les réponses en cache sur chaque installation. Le quota du service public s’applique à l’ensemble de l’application. Pour un déploiement à plus grande échelle, faites pointer `EXPO_PUBLIC_GEOCODER_URL` vers un service compatible dont vous maîtrisez les limites et le routage. [Politique Nominatim](https://operations.osmfoundation.org/policies/nominatim/)

## Build et distribution

Le build Android local utilise le SDK Android. Les builds distants et les mises à jour JavaScript utilisent EAS lorsqu’il est configuré. Consultez les conditions du fournisseur avant d’engager une distribution. [Tarifs Expo](https://expo.dev/pricing)
