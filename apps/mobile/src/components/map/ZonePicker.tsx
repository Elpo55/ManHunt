/**
 * Choix de la zone de jeu par l'hôte, sur la carte réelle :
 * recherche d'un lieu (OSM), déplacement libre (le centre suit le réticule),
 * réglage du rayon. La position de l'hôte n'est jamais utilisée sans action
 * explicite (« Centrer sur ma position »).
 */
import { Camera, GeoJSONSource, Layer, Map, type CameraRef, type StyleSpecification } from "@maplibre/maplibre-react-native";
import { BOUNDS, MAP_COLORS, buildDarkStyle, circleRing, createGeocoder, formatMeters, zoneBounds, type GameZone, type Place } from "@traque/shared";
import * as Location from "expo-location";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GEOCODER_URL, USER_AGENT, mapProvider } from "../../lib/env";
import { colors, space } from "../../theme";
import { Button, Input, Notice, Stepper, T } from "../ui";

const mapStyle = (mapProvider.styleUrl ?? buildDarkStyle(mapProvider)) as string | StyleSpecification;
const searchPlaces = createGeocoder({ url: GEOCODER_URL, userAgent: USER_AGENT });

export function ZonePicker({ value, onChange, disabled }: { value: GameZone; onChange: (z: GameZone) => void; disabled?: boolean }) {
  const camera = useRef<CameraRef>(null);
  const [preview, setPreview] = useState<[number, number] | null>(null);
  const lng = preview?.[0] ?? value.lng;
  const lat = preview?.[1] ?? value.lat;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  const [initial] = useState(() => zoneBounds(value, value.radius_m, 0.3));
  const searchRequest = useRef(0);
  const locationRequest = useRef(0);
  const actualCenter = useRef<[number, number]>([value.lng, value.lat]);
  const current = useRef({ value, onChange, disabled });

  useEffect(() => { current.current = { value, onChange, disabled }; }, [value, onChange, disabled]);
  useEffect(() => () => { searchRequest.current++; locationRequest.current++; }, []);

  useEffect(() => {
    const [oldLng, oldLat] = actualCenter.current;
    if (oldLng === value.lng && oldLat === value.lat) return;
    actualCenter.current = [value.lng, value.lat];
    camera.current?.easeTo({ center: [value.lng, value.lat], duration: 350 });
  }, [value.lng, value.lat]);

  const circle = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: [{ type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [circleRing({ lng, lat }, value.radius_m, 96)] } }],
    }),
    [lng, lat, value.radius_m],
  );

  const commit = (lng: number, lat: number, label?: string) => {
    const view = current.current;
    if (view.disabled) return;
    const center = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    actualCenter.current = [center.lng, center.lat];
    setPreview(null);
    view.onChange({ ...view.value, ...center, label: (label ?? view.value.label).slice(0, 80), set: true });
  };

  async function search() {
    if (disabled || busy || query.trim().length < 3) return;
    const request = ++searchRequest.current;
    setBusy(true);
    setResults(null);
    setError(null);
    try {
      const places = await searchPlaces(query);
      if (request === searchRequest.current) setResults(places);
    } catch (e) {
      if (request === searchRequest.current) setError(e instanceof Error ? e.message : "Recherche indisponible.");
    } finally {
      if (request === searchRequest.current) setBusy(false);
    }
  }

  function cancelLocation() {
    locationRequest.current++;
    setLocating(false);
  }

  function choose(p: Place) {
    cancelLocation();
    setResults(null);
    commit(p.lng, p.lat, p.label);
    const b = zoneBounds(p, value.radius_m, 0.3);
    camera.current?.fitBounds([b.sw[0], b.sw[1], b.ne[0], b.ne[1]], { duration: 600 });
  }

  async function centerOnMe() {
    if (disabled || locating) return;
    const request = ++locationRequest.current;
    setLocating(true);
    setError(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (request !== locationRequest.current || current.current.disabled) return;
      if (!perm.granted) {
        setError("Autorisation de localisation refusée. Utilisez la recherche ou déplacez la carte.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (request !== locationRequest.current || current.current.disabled) return;
      commit(pos.coords.longitude, pos.coords.latitude, "Autour de ma position");
      camera.current?.easeTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 15, duration: 600 });
    } catch {
      if (request === locationRequest.current) setError("Position indisponible. Vérifiez le GPS ou choisissez la zone sur la carte.");
    } finally {
      if (request === locationRequest.current) setLocating(false);
    }
  }

  return (
    <View style={{ gap: space.md }}>
      {!disabled ? (
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Input
            style={{ flex: 1 }}
            placeholder="Parc, quartier, ville…"
            value={query}
            onChangeText={(text) => {
              searchRequest.current++;
              setQuery(text);
              setBusy(false);
              setResults(null);
              setError(null);
            }}
            returnKeyType="search"
            onSubmitEditing={search}
            accessibilityLabel="Rechercher un lieu"
          />
          <Button label="Chercher" small variant="secondary" icon="search" onPress={search} loading={busy} disabled={query.trim().length < 3} />
        </View>
      ) : null}
      {error ? <Notice tone="warn">{error}</Notice> : null}
      {results && !disabled ? (
        <View style={{ backgroundColor: colors.slate, borderRadius: 12, overflow: "hidden" }}>
          {results.length === 0 ? (
            <T v="small" style={{ padding: space.md }}>Aucun lieu trouvé.</T>
          ) : (
            results.map((p) => (
              <Pressable key={`${p.lat},${p.lng}`} onPress={() => choose(p)} style={({ pressed }) => [{ padding: space.md }, pressed && { backgroundColor: colors.slate2 }]} accessibilityRole="button">
                <T v="small" color={colors.ivory}>{p.label}</T>
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      {mapFailed ? (
        <View style={{ gap: space.sm }}>
          <Notice tone="warn">Le fond de carte n’a pas pu être chargé.</Notice>
          <Button label="Recharger la carte" small variant="secondary" onPress={() => {
            setMapFailed(false);
            setMapAttempt((n) => n + 1);
          }} />
        </View>
      ) : null}
      <View style={styles.mapBox}>
        <Map
          key={mapAttempt}
          style={StyleSheet.absoluteFill}
          mapStyle={mapStyle}
          attribution
          logo={false}
          compass={false}
          touchRotate={false}
          touchPitch={false}
          dragPan={!disabled}
          touchZoom={!disabled}
          onDidFailLoadingMap={() => setMapFailed(true)}
          onRegionWillChange={(e) => {
            if (e.nativeEvent.userInteraction) cancelLocation();
          }}
          onRegionIsChanging={(e) => {
            if (!disabled && e.nativeEvent.userInteraction) setPreview(e.nativeEvent.center as [number, number]);
          }}
          onRegionDidChange={(e) => {
            setPreview(null);
            if (disabled || !e.nativeEvent.userInteraction) return;
            const [lng, lat] = e.nativeEvent.center;
            if (Math.abs(lng - value.lng) > 1e-6 || Math.abs(lat - value.lat) > 1e-6) commit(lng, lat);
          }}
        >
          <Camera ref={camera} initialViewState={mapAttempt > 0
            ? { center: [value.lng, value.lat], zoom: 14 }
            : { bounds: [initial.sw[0], initial.sw[1], initial.ne[0], initial.ne[1]] }} />
          <GeoJSONSource id="zone" data={circle}>
            <Layer id="zone-fill" type="fill" paint={{ "fill-color": MAP_COLORS.volt, "fill-opacity": 0.1 }} />
            <Layer id="zone-line" type="line" paint={{ "line-color": MAP_COLORS.volt, "line-width": 1.5 }} />
          </GeoJSONSource>
        </Map>
        {!disabled ? <View pointerEvents="none" style={styles.crosshair}><View style={styles.crossH} /><View style={styles.crossV} /></View> : null}
      </View>
      {!disabled ? (
        <>
          <T v="small">Faites glisser la carte : le centre de la zone suit le réticule.</T>
          <Button label="Centrer sur ma position" small variant="ghost" icon="crosshair" onPress={centerOnMe} loading={locating} />
        </>
      ) : null}
      <Stepper
        label="Rayon de la zone"
        value={value.radius_m}
        min={BOUNDS.zone_radius_m.min}
        max={BOUNDS.zone_radius_m.max}
        step={50}
        format={formatMeters}
        disabled={disabled}
        onChange={(r) => onChange({ ...value, radius_m: r, set: true })}
        hint="Choisissez un espace public, sans grands axes à traverser."
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mapBox: { height: 300, borderRadius: 14, overflow: "hidden", backgroundColor: colors.abyss },
  crosshair: { position: "absolute", left: "50%", top: "50%", width: 24, height: 24, marginLeft: -12, marginTop: -12, alignItems: "center", justifyContent: "center" },
  crossH: { position: "absolute", width: 24, height: 1.5, backgroundColor: colors.ivory },
  crossV: { position: "absolute", width: 1.5, height: 24, backgroundColor: colors.ivory },
});
