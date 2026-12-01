/**
 * Recherche de lieu (géocodage), utilisée par l'hôte pour choisir la zone de
 * jeu. Aucune position de joueur n'est envoyée.
 *
 * Défaut : Nominatim public (OpenStreetMap). Politique d'usage :
 * https://operations.osmfoundation.org/policies/nominatim/
 *   - 1 requête/s maximum, pas de saisie semi-automatique ;
 *   - application identifiée par son User-Agent ;
 *   - attribution OSM.
 * Ce module : recherche à la validation seulement, 1 requête/s, cache.
 * Autre service compatible (Nominatim auto-hébergé…) : EXPO_PUBLIC_GEOCODER_URL.
 */
export interface Place {
  label: string;
  lat: number;
  lng: number;
  /** rayon suggéré (m) d'après l'emprise du résultat */
  suggestedRadius: number;
}

export const DEFAULT_GEOCODER_URL = "https://nominatim.openstreetmap.org/search";

interface NominatimResult {
  display_name: string;
  lat: string;
  lon: string;
  boundingbox?: [string, string, string, string];
}

function coordinate(value: unknown): number {
  return typeof value === "number" || (typeof value === "string" && value.trim()) ? Number(value) : NaN;
}

export function parseNominatim(results: unknown): Place[] {
  if (!Array.isArray(results)) throw new Error("Le service de recherche a renvoyé une réponse invalide.");
  const places: Place[] = [];
  for (const result of results) {
    if (!result || typeof result !== "object") continue;
    const r = result as Partial<NominatimResult>;
    if (typeof r.display_name !== "string") continue;
    const label = r.display_name.split(",").slice(0, 3).join(",").trim();
    const lat = coordinate(r.lat);
    const lng = coordinate(r.lon);
    if (!label || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) continue;
    const height = Array.isArray(r.boundingbox) ? coordinate(r.boundingbox[1]) - coordinate(r.boundingbox[0]) : NaN;
    const radius = height > 0 && height <= 180 ? height * 111_320 / 2 : 500;
    places.push({ label, lat, lng, suggestedRadius: Math.max(150, Math.min(3000, Math.round(radius / 50) * 50)) });
    if (places.length === 6) break;
  }
  return places;
}

export function createGeocoder(opts: { url?: string; userAgent: string; fetchImpl?: typeof fetch }) {
  const url = opts.url?.trim() || DEFAULT_GEOCODER_URL;
  const doFetch = opts.fetchImpl ?? fetch;
  const cache = new Map<string, { places: Place[]; expiresAt: number }>();
  const pending = new Map<string, Promise<Place[]>>();
  let startQueue = Promise.resolve();
  let lastStart = -Infinity;

  async function fetchPlaces(query: string): Promise<Place[]> {
    let endpoint: URL;
    try {
      endpoint = new URL(url);
    } catch {
      throw new Error("L’adresse du service de recherche est invalide.");
    }
    for (const [k, v] of Object.entries({ q: query, format: "jsonv2", limit: "6", "accept-language": "fr" })) endpoint.searchParams.set(k, v);

    const turn = startQueue.then(async () => {
      const wait = Math.min(1100, lastStart + 1100 - Date.now());
      if (wait > 0) await new Promise<void>((resolve) => setTimeout(resolve, wait));
      lastStart = Date.now();
    });
    startQueue = turn;
    await turn;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await doFetch(endpoint.toString(), { signal: controller.signal, headers: { Accept: "application/json", "User-Agent": opts.userAgent } });
      if (!res.ok) throw new Error(res.status === 429 ? "Trop de recherches : réessayez dans quelques secondes." : "Recherche indisponible.");
      return parseNominatim(await res.json());
    } catch (error) {
      if (controller.signal.aborted) throw new Error("La recherche a pris trop de temps. Réessayez.");
      if (error instanceof TypeError) throw new Error("Connexion impossible au service de recherche.");
      if (error instanceof SyntaxError) throw new Error("Le service de recherche a renvoyé une réponse invalide.");
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  return async function searchPlaces(query: string): Promise<Place[]> {
    const q = query.trim().replace(/\s+/g, " ");
    if (q.length < 3) return [];
    const key = q.toLowerCase();
    const hit = cache.get(key);
    if (hit && hit.expiresAt > Date.now()) return hit.places;
    cache.delete(key);
    const existing = pending.get(key);
    if (existing) return existing;
    const request = fetchPlaces(q).then((places) => {
      if (cache.size >= 50) cache.delete(cache.keys().next().value!);
      cache.set(key, { places, expiresAt: Date.now() + 10 * 60_000 });
      return places;
    }).finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  };
}
