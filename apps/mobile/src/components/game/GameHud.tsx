/** Haut de l'écran de partie : rôle, connexion, chronomètre, menu, état GPS, SOS, arrêt et bandeaux. */
import { Feather } from "@expo/vector-icons";
import { PHASE_LABEL, TEAM_SINGULAR, formatClock, type GameState } from "@traque/shared";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ChannelStatus } from "../../lib/realtime/useChannel";
import type { GameHook } from "../../lib/game/useGame";
import type { GpsStatus, InfoBanner } from "../../lib/game/hud";
import { colors, radius, space, teamColor } from "../../theme";
import { Button, IconButton, T } from "../ui";

export function GameHud({
  s,
  ms,
  connection,
  gps,
  banner,
  infos,
  active,
  backgroundMissing,
  safetyState,
  onRetryStop,
  onRetryGps,
  onPermissions,
  onMenu,
  onSos,
  onStop,
}: {
  s: GameState;
  ms: number;
  connection: ChannelStatus;
  gps: GpsStatus;
  banner: string | null;
  infos: InfoBanner[];
  active: boolean;
  backgroundMissing: boolean;
  safetyState: GameHook["safety"]["state"];
  onRetryStop: () => void;
  onRetryGps?: () => void;
  onPermissions?: () => void;
  onMenu: () => void;
  onSos: () => void;
  onStop: () => void;
}) {
  const finished = s.game.phase === "finished";
  return (
    <SafeAreaView edges={["top"]} style={styles.top} pointerEvents="box-none">
      <View style={styles.hud}>
        <View style={{ flex: 1 }}>
          <T v="caption" color={teamColor(s.me.team)}>{TEAM_SINGULAR[s.me.team]}</T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={[styles.dot, { backgroundColor: connection === "live" ? colors.fugitive : colors.warn }]} />
            <T v="caption">{connection === "live" ? "En direct" : connection === "offline" ? "Hors ligne" : "Reconnexion…"}</T>
          </View>
        </View>
        <View style={{ alignItems: "center" }}>
          <T v="numLarge" color={s.game.phase === "running" && ms < 120_000 ? colors.hunter : colors.ivory} style={{ fontSize: 28 }}>
            {finished ? "00:00" : formatClock(ms)}
          </T>
          <T v="caption">{PHASE_LABEL[s.game.phase]}</T>
        </View>
        <View style={{ flex: 1, flexDirection: "row", justifyContent: "flex-end" }}>
          <IconButton icon="more-vertical" label="Menu de la partie" onPress={onMenu} tint={colors.ivory} />
        </View>
      </View>
      <View style={styles.gpsRow}>
        <View style={styles.gps} accessibilityRole="text" accessibilityLabel={`État de la localisation : ${gps.text}`}>
          <Feather name={gps.icon} size={14} color={gps.color} />
          <T v="caption" color={colors.ivory} style={{ flex: 1 }}>{gps.text}</T>
        </View>
        {!finished ? (
          <Pressable onPress={onSos} style={styles.sos} accessibilityRole="button" accessibilityLabel="SOS : suspendre la partie et alerter tous les joueurs">
            <Feather name="alert-octagon" size={14} color="#fff" />
            <T v="caption" color="#fff">SOS</T>
          </Pressable>
        ) : null}
        {active ? (
          <Pressable onPress={onStop} style={styles.stop} accessibilityRole="button" accessibilityLabel="Arrêt de sécurité : arrêter le partage de position et quitter la partie">
            <Feather name="power" size={14} color="#fff" />
            <T v="caption" color="#fff">Arrêt</T>
          </Pressable>
        ) : null}
      </View>
      {safetyState === "sending" || safetyState === "pending" || safetyState === "storage-error" || safetyState === "confirmed" ? (
        <View style={styles.banner} accessibilityLiveRegion="polite">
          <T v="small" color={colors.ivory}>
            {safetyState === "confirmed" ? "Arrêt confirmé par le serveur."
              : safetyState === "sending" ? "Partage arrêté sur ce téléphone. Confirmation du serveur en cours…"
              : safetyState === "storage-error" ? "Partage arrêté sur ce téléphone. La demande n’a pas pu être sauvegardée. Réessayez avant de fermer l’application."
              : "Partage arrêté sur ce téléphone. Réessayez avec du réseau pour confirmer l’effacement des positions."}
          </T>
          {safetyState === "pending" || safetyState === "storage-error"
            ? <Button label="Réessayer l’arrêt" small variant="secondary" onPress={onRetryStop} style={{ marginTop: space.sm }} />
            : null}
        </View>
      ) : null}
      {onRetryGps || onPermissions ? (
        <Button label={onPermissions ? "Ouvrir les autorisations" : "Relancer le GPS"} small variant="secondary" onPress={onPermissions ?? onRetryGps!} />
      ) : null}
      {banner ? (
        <View style={styles.banner}>
          <T v="small" color={colors.ivory}>{banner}</T>
        </View>
      ) : null}
      {infos.map((b) => (
        <View key={b.key} style={styles.banner}>
          <T v="caption" color={b.tone === "warn" ? colors.warn : colors.ivory}>{b.text}</T>
        </View>
      ))}
      {backgroundMissing ? (
        <View style={styles.banner}>
          <T v="caption" color={colors.warn}>Suivi en arrière-plan indisponible. Gardez l’application ouverte pour continuer à partager votre position.</T>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: space.md, gap: space.sm },
  hud: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(5,6,8,0.86)", borderRadius: radius.panel, paddingHorizontal: space.md, paddingVertical: space.sm },
  dot: { width: 7, height: 7, borderRadius: 4 },
  gpsRow: { flexDirection: "row", gap: space.sm, alignItems: "center" },
  gps: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(16,19,25,0.92)", borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 34 },
  stop: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.danger, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 44 },
  sos: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#b3261e", borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 44, borderWidth: 1, borderColor: "#ffb4ab" },
  banner: { backgroundColor: "rgba(16,19,25,0.94)", borderRadius: radius.control, padding: space.md },
});
