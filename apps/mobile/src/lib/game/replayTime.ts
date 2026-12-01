/** Le serveur fournit les points d’un trajet dans l’ordre chronologique. */
export function visiblePointCount(points: readonly { t: number }[], time: number): number {
  let first = 0;
  let end = points.length;
  while (first < end) {
    const middle = Math.floor((first + end) / 2);
    if (points[middle].t <= time) first = middle + 1;
    else end = middle;
  }
  return first;
}
