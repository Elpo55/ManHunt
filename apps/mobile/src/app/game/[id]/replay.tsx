/**
 * Replay d'une partie : trajets reconstruits (positions arrondies à 10 m,
 * 1 point / 10 s), disponibles 24 h après la partie pour ses seuls
 * participants, puis effacés par le serveur.
 */
import { Camera, GeoJSONSource, Layer, Map, type StyleSpecification } from "@maplibre/maplibre-react-native";
import { MAP_COLORS, areaLayers, buildDarkStyle, formatClock, zoneBounds, type FC } from "@traque/shared";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { Guard } from "../../../components/Guard";
import { Button, Loading, Notice, Panel, Screen, Segmented, T } from "../../../components/ui";
import { api, type ReplayData } from "../../../lib/api";
import { mapProvider } from "../../../lib/env";
import { visiblePointCount } from "../../../lib/game/replayTime";
import { useRequest } from "../../../lib/useRequest";
import { colors, space } from "../../../theme";

const mapStyle = (mapProvider.styleUrl ?? buildDarkStyle(mapProvider)) as string | StyleSpecification;
const EVENT_LABEL: Record<string, string> = {
  capture: "Capture",
  objective_claimed: "Balise atteinte",
  extracted: "Exfiltration",
  zone_shrink: "Réduction de zone",
  sos: "SOS",
  game_finished: "Fin de partie",
};

const SPEEDS = [{ value: "10", label: "×10" }, { value: "30", label: "×30" }, { value: "60", label: "×60" }] as const;
const RETRYABLE = new Set(["E_NETWORK", "E_INTERNAL", "E_RATE_LIMITED"]);

export default function Replay() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Guard>
      <Stack.Screen options={{ title: "Replay" }} />
      {id ? <ReplayView key={id} id={id} /> : <Screen><Notice tone="error">Partie introuvable.</Notice></Screen>}
    </Guard>
  );
}

function ReplayView({ id }: { id: string }) {
  const router = useRouter();
  const replay = useRequest(useCallback((signal) => api.replay(id, signal), [id]));
  if (replay.state.status === "loading") return <Loading label="Chargement du replay" />;
  if (replay.state.status === "failed") {
    const { error } = replay.state;
    return (
      <Screen>
        <Notice tone="error">{error.message}</Notice>
        {RETRYABLE.has(error.code) ? <Button label="Réessayer" onPress={replay.retry} /> : null}
        <Button label="Retour aux résultats" variant="secondary" onPress={() => router.replace(`/game/${id}/results`)} />
      </Screen>
    );
  }
  return <ReplayPlayer data={replay.state.data} />;
}

function ReplayPlayer({ data }: { data: ReplayData }) {
  const start = Math.min(data.started_at ?? data.ended_at, data.ended_at);
  const [t, setT] = useState(start);
  const [playback, setPlayback] = useState<{ time: number; since: number } | null>(null);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]["value"]>("30");
  const [barWidth, setBarWidth] = useState(1);
  const [mapAttempt, setMapAttempt] = useState(0);
  const [mapFailed, setMapFailed] = useState(false);
  const playing = playback !== null;

  useFocusEffect(useCallback(() => () => setPlayback(null), []));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (status) => {
      if (status !== "active") setPlayback(null);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!playback) return;
    const timer = setInterval(() => {
      const next = Math.min(data.ended_at, playback.time + (performance.now() - playback.since) * Number(speed));
      setT(next);
      if (next >= data.ended_at) setPlayback(null);
    }, 250);
    return () => clearInterval(timer);
  }, [playback, speed, data.ended_at]);

  const area = useMemo(() => areaLayers(data.zone), [data.zone]);
  const bounds = useMemo(() => zoneBounds(data.zone, data.zone.radius_m, 0.1), [data.zone]);
  const tracks = useMemo(() => data.tracks.map((tr) => ({
    ...tr,
    color: tr.team === "hunter" ? MAP_COLORS.hunter : MAP_COLORS.fugitive,
    coordinates: tr.points.map((p) => [p.lng, p.lat]),
  })), [data.tracks]);
  const layers = useMemo(() => {
    const lines: FC["features"] = [];
    const heads: FC["features"] = [];
    for (const tr of tracks) {
      const count = visiblePointCount(tr.points, t);
      if (count >= 2) lines.push({ type: "Feature", properties: { color: tr.color }, geometry: { type: "LineString", coordinates: tr.coordinates.slice(0, count) } });
      if (count > 0) heads.push({ type: "Feature", properties: { color: tr.color }, geometry: { type: "Point", coordinates: tr.coordinates[count - 1] } });
    }
    return { lines: { type: "FeatureCollection", features: lines } as FC, heads: { type: "FeatureCollection", features: heads } as FC };
  }, [tracks, t]);

  const duration = data.ended_at - start;
  const span = Math.max(1, duration);
  const seek = (time: number) => {
    setPlayback(null);
    setT(Math.min(data.ended_at, Math.max(start, time)));
  };
  const timeAtX = (x: number) => start + (x / Math.max(1, barWidth)) * span;
  const visibleEvents = data.events.filter((e) => EVENT_LABEL[e.t] && e.at <= t).slice(-4).reverse();

  return (
    <Screen>
        {!tracks.some((track) => track.points.length) ? <Notice>Aucun trajet disponible pour cette partie.</Notice> : null}
        {mapFailed ? (
          <Panel>
            <Notice tone="warn">Le fond de carte n’a pas pu être chargé.</Notice>
            <Button label="Recharger la carte" small variant="secondary" onPress={() => {
              setMapFailed(false);
              setMapAttempt((n) => n + 1);
            }} />
          </Panel>
        ) : null}
        <View style={styles.map}>
          <Map key={mapAttempt} style={StyleSheet.absoluteFill} mapStyle={mapStyle} attribution logo={false} compass={false} touchRotate={false} touchPitch={false} onDidFailLoadingMap={() => setMapFailed(true)}>
            <Camera initialViewState={{ bounds: [bounds.sw[0], bounds.sw[1], bounds.ne[0], bounds.ne[1]] }} />
            <GeoJSONSource id="rp-zone" data={area.outline}>
              <Layer id="rp-zone" type="line" paint={{ "line-color": MAP_COLORS.ivory, "line-opacity": 0.5, "line-width": 1.5 }} />
            </GeoJSONSource>
            <GeoJSONSource id="rp-forbidden" data={area.forbidden}>
              <Layer id="rp-forbidden" type="fill" paint={{ "fill-color": MAP_COLORS.hunter, "fill-opacity": 0.2 }} />
            </GeoJSONSource>
            <GeoJSONSource id="rp-lines" data={layers.lines}>
              <Layer id="rp-lines" type="line" paint={{ "line-color": ["get", "color"], "line-width": 2, "line-opacity": 0.75 }} />
            </GeoJSONSource>
            <GeoJSONSource id="rp-heads" data={layers.heads}>
              <Layer id="rp-heads" type="circle" paint={{ "circle-radius": 6, "circle-color": ["get", "color"], "circle-stroke-color": "#fff", "circle-stroke-width": 1.5 }} />
            </GeoJSONSource>
          </Map>
        </View>
        <Panel>
          <T v="num" style={{ textAlign: "center" }}>{formatClock(t - start)} / {formatClock(duration)}</T>
          <View
            style={styles.bar}
            onLayout={(e: LayoutChangeEvent) => setBarWidth(e.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={(e) => seek(timeAtX(e.nativeEvent.locationX))}
            onResponderMove={(e) => seek(timeAtX(e.nativeEvent.locationX))}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Position dans la partie"
            accessibilityValue={{ min: 0, max: Math.round(duration / 1000), now: Math.round((t - start) / 1000), text: formatClock(t - start) }}
            accessibilityActions={[{ name: "increment", label: "Avancer de 30 secondes" }, { name: "decrement", label: "Reculer de 30 secondes" }]}
            onAccessibilityAction={(e) => seek(t + (e.nativeEvent.actionName === "increment" ? 30_000 : -30_000))}
          >
            <View pointerEvents="none" style={[styles.fill, { width: `${((t - start) / span) * 100}%` }]} />
            {data.events
              .filter((e) => e.t === "capture" || e.t === "objective_claimed" || e.t === "zone_shrink")
              .map((e, i) => (
                <View key={i} pointerEvents="none" style={[styles.tick, { left: `${Math.min(100, Math.max(0, ((e.at - start) / span) * 100))}%`, backgroundColor: e.t === "capture" ? colors.hunter : colors.warn }]} />
              ))}
          </View>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button label="−30 s" small variant="secondary" style={{ flex: 1 }} onPress={() => seek(t - 30_000)} />
            <Button
              label={playing ? "Pause" : t >= data.ended_at ? "Revoir" : "Lecture"}
              small
              icon={playing ? "pause" : "play"}
              style={{ flex: 2 }}
              disabled={duration === 0}
              onPress={() => {
                if (playing) {
                  setPlayback(null);
                } else {
                  const time = t >= data.ended_at ? start : t;
                  setT(time);
                  setPlayback({ time, since: performance.now() });
                }
              }}
            />
            <Button label="+30 s" small variant="secondary" style={{ flex: 1 }} onPress={() => seek(t + 30_000)} />
          </View>
          <Segmented value={speed} options={[...SPEEDS]} onChange={(value) => {
            if (playing) setPlayback({ time: t, since: performance.now() });
            setSpeed(value);
          }} />
          {visibleEvents.map((e, i) => (
            <T key={i} v="small" color={colors.ivory}>{formatClock(e.at - start)} · {EVENT_LABEL[e.t]}</T>
          ))}
        </Panel>
        <T v="caption">Trajets arrondis à 10 m, disponibles 24 h après la partie puis effacés. Un joueur ayant utilisé l’arrêt de sécurité n’a pas de trajet.</T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  map: { height: 380, borderRadius: 14, overflow: "hidden", backgroundColor: colors.abyss },
  bar: { height: 28, borderRadius: 14, backgroundColor: colors.slate, overflow: "hidden", justifyContent: "center" },
  fill: { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: colors.voltSoft },
  tick: { position: "absolute", width: 2, top: 4, bottom: 4 },
});
