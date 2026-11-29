# Manhunt — v0.6.0 (build 600)

Nouvelle direction artistique « tactique », adaptation au clavier, chargements animés, corrections. Build Android : 600.

### Ajouté — direction artistique « tactique »
- Palette : fonds presque noirs, lignes fines, **accent vert néon** unique (`#3DFF8F`), ambre pour les alertes ; couleurs d'équipe **Chasseurs rouge** / **Fugitifs cyan** (le vert est réservé à l'interface).
- Typographie : titres en **Barlow Condensed** (majuscules), chiffres et codes en **JetBrains Mono** (chronomètre façon compte à rebours), texte en Barlow.
- Composants redessinés : angles serrés, panneaux bordés, boutons en majuscules (texte foncé sur l'accent), badges d'équipe en contour, avatars carrés à initiales, avis encadrés, champs avec contour vert au focus, intitulés de section techniques.
- **Carte topographique tactique** : fond neutre très sombre, parcs et eau distincts, grille de repérage tous les 100 m, contour de zone en pointillés verts, impulsion radar plus visible.
- **Icône et écran de démarrage** redessinés (réticule radar vert, cible rouge).
- **Animations** : transitions d'écran par glissement, boutons qui s'enfoncent au toucher, menus qui glissent depuis le bas.
- **Skeleton shimmer** à la place des indicateurs de chargement (animation unique partagée, désactivée si « Réduire les animations » est activé sur le téléphone).
- **Zones interdites à forme libre** (polygone point par point) dans l'éditeur de lieux.

### Corrigé
- **Le clavier cachait les champs de saisie** (Android 15+ et iOS) : chaque écran et chaque fenêtre (motif d'administration, SOS, code de capture) s'adapte au clavier et fait défiler le champ actif au-dessus.
- Écran « Signaler » : deux catégories affichaient le même nom ; seuls 3 joueurs pouvaient être choisis.
- L'éditeur de lieux ne suivait pas la zone quand elle était déplacée.
- Le réglage d'administration « délai avant de répéter une notification » n'était pas appliqué (désormais réglable et utilisé).
- Permissions Android de pastilles d'icône (lanceurs Samsung, Huawei, Oppo…) retirées.
