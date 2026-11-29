/**
 * Effets secondaires de l'écran de partie : toasts, notifications locales, vibrations,
 * vue spectateur différée, avertissements Royale et alerte de proximité existante.
 * Extraits de l'écran de partie sans changement de comportement.
 */
import { MAP_COLORS, describeEvent, distanceM, formatMeters, isStale, myDisplayPosition, type FC, type GameEvent, type GameState } from "@traque/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "../../components/ui";
import { api } from "../api";
import { useAppSettings } from "../appSettings";
import { APP_NAME } from "../env";
import { clearGameNotifications, notifyLocal } from "../notify";
import { haptic, type NotifyCategory } from "../settings";

/** Catégorie de notification locale de chaque type d'événement. */
const CATEGORY: Record<string, NotifyCategory> = {
  capture: "capture", player_status: "capture", phase_changed: "phase", game_finished: "phase",
  radar: "radar", radar_ping: "radar", reveal: "radar", tracker: "radar", sonar: "radar",
  zone_next: "radar", zone_shrink: "radar", misterx_reveal: "radar", misterx_revealed: "radar",
  team_msg: "team", objective_claimed: "team", extracted: "team", extraction_open: "team", achievement: "team", level_up: "team",
  sos: "safety", sos_resolved: "safety", gps_silent: "safety", admin_action: "safety", zone_status: "safety", alert: "proximity",
};

/** Réaction aux événements de partie (à passer à `useGame`). */
export function useGameEventHandlers() {
  const toast = useToast();
  const notifSettings = useAppSettings().notifications;
  const proximityM = notifSettings?.proximity_m ?? 75;
  const notifMinMs = Math.max(5, notifSettings?.min_interval_s ?? 20) * 1000;
  const onEvent = useCallback(
    (ev: GameEvent, st: GameState) => {
      const line = describeEvent(ev, st);
      if (!line?.notify) return;
      toast.push(line.text, line.tone === "hunter" ? "hunter" : line.tone === "alert" ? "error" : "info");
      // Application en arrière-plan / écran éteint : notification locale.
      void notifyLocal(CATEGORY[ev.t] ?? "phase", APP_NAME, line.text, { key: `${ev.t}:${line.text}`, minIntervalMs: notifMinMs });
      if (ev.t === "capture" || ev.t === "alert" || ev.t === "sos" || ev.t === "zone_shrink") haptic("warning");
      else if (ev.t === "radar" || ev.t === "radar_ping" || ev.t === "team_msg" || ev.t === "misterx_reveal") haptic("light");
    },
    [toast, notifMinMs],
  );
  const onError = useCallback((e: { message: string }) => toast.push(e.message, "error"), [toast]);
  return { onEvent, onError, proximityM };
}

/** Effets dépendant de l'état courant. Renvoie la vue spectateur et l'adversaire visible le plus proche. */
export function useGameAlerts(s: GameState | null, now: number, proximityM: number) {
  const toast = useToast();
  const [spectatorFc, setSpectatorFc] = useState<FC | undefined>(undefined);
  const lastProximity = useRef(0);
  const royaleWarned = useRef<number | null>(null);

  // Mode spectateur : positions différées (3 min par défaut), rafraîchies toutes les 15 s.
  const spectating = !!s && s.me.status !== "active" && s.game.phase !== "finished" && !!s.game.config.spectators?.enabled;
  const gameIdForSpectator = s?.game.id ?? null;
  useEffect(() => {
    if (!spectating || !gameIdForSpectator) return;
    let alive = true;
    const load = () =>
      api
        .spectator(gameIdForSpectator)
        .then((v) => {
          if (!alive) return;
          setSpectatorFc({
            type: "FeatureCollection",
            features: v.players
              .filter((p) => p.lat != null && p.lng != null)
              .map((p) => ({ type: "Feature", properties: { color: p.team === "hunter" ? MAP_COLORS.hunter : MAP_COLORS.fugitive }, geometry: { type: "Point", coordinates: [p.lng!, p.lat!] } })),
          });
        })
        .catch(() => undefined);
    void load();
    const id = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [spectating, gameIdForSpectator]);

  // Fin de partie : les notifications de partie sont retirées.
  const finishedNow = s?.game.phase === "finished";
  useEffect(() => {
    if (finishedNow) void clearGameNotifications();
  }, [finishedNow]);

  // Royale : avertissement avant chaque réduction (une fois par étape).
  const royaleNextAt = s?.ext.zone?.next_at ?? null;
  const royaleStage = s?.ext.zone?.stage ?? 0;
  const royaleWarnS = s?.ext.zone?.warn_s ?? 60;
  const phase = s?.game.phase;
  useEffect(() => {
    if (!royaleNextAt || phase !== "running") return;
    const left = royaleNextAt - now;
    if (left > 0 && left <= royaleWarnS * 1000 && royaleWarned.current !== royaleStage) {
      royaleWarned.current = royaleStage;
      const text = `La zone se réduit dans ${Math.ceil(left / 1000)} s : rejoignez le cercle en pointillés.`;
      toast.push(text, "error");
      haptic("warning");
      void notifyLocal("radar", APP_NAME, text, { key: `royale:${royaleStage}` });
    }
  }, [royaleNextAt, royaleStage, royaleWarnS, now, phase, toast]);

  const nearestEnemy = useMemo(() => {
    if (!s) return null;
    const me = myDisplayPosition(s);
    if (!me) return null;
    let best: number | null = null;
    for (const e of Object.values(s.enemies)) {
      if (e.hidden || e.lat == null || e.lng == null || isStale(e.at, now, s.game.config.stale_after_s)) continue;
      const d = distanceM(me, { lat: e.lat, lng: e.lng });
      if (best === null || d < best) best = d;
    }
    return best;
  }, [s, now]);

  // Alerte existante : un adversaire visible sur la carte est proche.
  const myTeam = s?.me.team;
  const myActive = s?.me.status === "active" && s?.game.phase === "running";
  useEffect(() => {
    if (!myActive || nearestEnemy === null || nearestEnemy > proximityM) return;
    if (Date.now() - lastProximity.current < 60_000) return;
    lastProximity.current = Date.now();
    const text = myTeam === "fugitive" ? `Un Chasseur est proche (~${formatMeters(nearestEnemy)}).` : `Fugitif détecté à ~${formatMeters(nearestEnemy)}.`;
    toast.push(text, myTeam === "fugitive" ? "error" : "hunter");
    haptic("warning");
    void notifyLocal("proximity", APP_NAME, text, { key: "proximity", minIntervalMs: 60_000 });
  }, [nearestEnemy, myActive, myTeam, toast, proximityM]);

  return { spectating, spectatorFc, nearestEnemy };
}
