/** Textes et états du HUD de partie (fonctions pures, sans rendu). */
import { formatAge, formatClock, type GameState } from "@traque/shared";
import type { IconName } from "../../components/ui";
import { colors } from "../../theme";
import type { LocationPermissionState } from "../location/permissions";
import type { GameHook } from "./useGame";

export const clockTime = (ms: number) => new Date(ms).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

/** Temps restant dans la phase courante. */
export function remaining(s: GameState, now: number) {
  if (s.game.phase === "paused") return s.game.paused_remaining_ms ?? 0;
  return s.game.phase_ends_at ? s.game.phase_ends_at - now : 0;
}

export interface GpsStatus {
  icon: IconName;
  color: string;
  text: string;
}

/** État du partage de position, affiché en permanence. */
export function gpsStatus(
  s: GameState,
  g: Pick<GameHook, "now" | "uplink" | "tracking" | "safety">,
  active: boolean,
  permission: LocationPermissionState,
  clockOffset: number,
): GpsStatus {
  const cfg = s.game.config;
  if (!active) return { icon: "map-pin", color: colors.fog2, text: "Partage arrêté" };
  if (g.safety.state === "unavailable") return { icon: "alert-triangle", color: colors.warn, text: "Partage suspendu · stockage indisponible" };
  if (permission.foreground === "unknown" || g.safety.state === "checking") return { icon: "loader", color: colors.warn, text: "Vérification du partage…" };
  if (!permission.services) return { icon: "alert-triangle", color: colors.warn, text: "GPS désactivé sur le téléphone" };
  if (permission.foreground !== "granted") return { icon: "alert-triangle", color: colors.warn, text: "Localisation non autorisée" };
  if (g.tracking?.foreground === false) return { icon: "alert-triangle", color: colors.warn, text: "Démarrage du GPS impossible" };
  if (g.uplink.status === "offline") return { icon: "wifi-off", color: colors.warn, text: "Hors ligne · position non transmise" };
  if (g.uplink.status === "rejected") return { icon: "alert-triangle", color: colors.warn, text: "Position refusée par le serveur" };
  if (!s.device) return { icon: "loader", color: colors.warn, text: "Recherche du signal GPS…" };
  const age = g.now - clockOffset - s.device.timestamp;
  if (age > cfg.stale_after_s * 1000) return { icon: "alert-triangle", color: colors.warn, text: `Signal GPS perdu (${formatAge(age)})` };
  if (!g.uplink.lastSentAt) return { icon: "loader", color: colors.warn, text: "En attente du serveur…" };
  const sentAge = g.now - g.uplink.lastSentAt;
  if (sentAge > cfg.stale_after_s * 1000) return { icon: "alert-triangle", color: colors.warn, text: `Dernier partage : ${formatAge(sentAge)}` };
  return {
    icon: "navigation",
    color: s.device.accuracy <= cfg.max_accuracy_m ? colors.fugitive : colors.warn,
    text: `Partage actif · GPS ±${Math.round(s.device.accuracy)} m${g.tracking?.background ? " · arrière-plan" : ""}`,
  };
}

/** Bandeau principal (phase, statut du joueur, hors zone). */
export function phaseBanner(s: GameState, now: number): string | null {
  const cfg = s.game.config;
  if (s.game.phase === "paused") return "Partie en pause : restez où vous êtes.";
  if (s.game.phase === "preparation")
    return s.me.team === "fugitive"
      ? "Préparation : dispersez-vous dans la zone. Les Chasseurs ne vous voient pas encore."
      : "Préparation : attendez le signal. Les Fugitifs se dispersent.";
  if (s.me.status === "captured") return "Vous avez été capturé : votre position n'est plus partagée.";
  if (s.me.status === "abandoned") return "Vous avez quitté la partie : votre position n'est plus partagée.";
  if (s.me.out_of_zone_since) return `Hors zone : revenez dans le cercle (${formatClock(s.me.out_of_zone_since + cfg.out_of_zone_grace_s * 1000 - now)}).`;
  return null;
}

export interface InfoBanner {
  key: string;
  text: string;
  tone?: "warn";
}

/** Bandeaux d'information secondaires (spectateur, Royale, Mister X, extraction, rendez-vous…). */
export function infoBanners(s: GameState, now: number, opts: { spectating: boolean; active: boolean; clockOffset: number }): InfoBanner[] {
  const cfg = s.game.config;
  const ext = s.ext;
  const out: InfoBanner[] = [];
  if (opts.spectating)
    out.push({ key: "spec", text: `Mode spectateur : positions décalées de ${Math.round((cfg.spectators?.delay_s ?? 180) / 60)} min, sans information exploitable en direct.` });
  if (ext.zone?.next_at && s.game.phase === "running")
    out.push({
      key: "royale",
      text: `Réduction de zone dans ${formatClock(ext.zone.next_at - now)} (étape ${ext.zone.stage + 1}/${ext.zone.stages}).`,
      tone: ext.zone.next_at - now <= (ext.zone.warn_s ?? 60) * 1000 ? "warn" : undefined,
    });
  if (s.game.mode === "misterx" && ext.misterx?.next_at && s.game.phase === "running")
    out.push({
      key: "mrx",
      text:
        s.me.team === "fugitive" && s.me.u === ext.misterx.u
          ? `Vous êtes Mister X : révélé aux Chasseurs dans ${formatClock(ext.misterx.next_at - now)}.`
          : `Prochaine révélation de Mister X dans ${formatClock(ext.misterx.next_at - now)}.`,
    });
  if (ext.me.extracted_at) out.push({ key: "ext", text: "Vous êtes exfiltré : restez au point d'extraction, vous ne pouvez plus être capturé." });
  else if (ext.extraction_open && s.me.team === "fugitive" && opts.active)
    out.push({ key: "exto", text: "Point d'extraction ouvert : rejoignez-le pour vous mettre à l'abri." });
  if (ext.me.gps_silent_since && opts.active)
    out.push({ key: "silent", text: "Votre position n'arrive plus au serveur : vérifiez le GPS, le réseau et laissez l'application ouverte.", tone: "warn" });
  if (cfg.rendezvous?.set)
    out.push({ key: "rdv", text: `Fin vers ${s.game.phase_ends_at ? clockTime(s.game.phase_ends_at - opts.clockOffset) : "—"} · Rendez-vous : ${cfg.rendezvous.label}` });
  return out;
}
