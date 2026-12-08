# Manhunt — v1.2.0 (build 10200)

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
