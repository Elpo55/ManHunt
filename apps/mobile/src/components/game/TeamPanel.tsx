/** Onglet « Équipe » du panneau de partie : messages rapides, coéquipiers, repères. */
import { Feather } from "@expo/vector-icons";
import { MARKER_KINDS, QUICK_LABEL, QUICK_MESSAGES, formatAge, formatClock, type GameState } from "@traque/shared";
import { Pressable, StyleSheet, View } from "react-native";
import { colors, radius, space } from "../../theme";
import { Avatar, Button, T, type IconName } from "../ui";

export function TeamPanel({
  s,
  now,
  onMessage,
  onRemoveMarker,
  pending,
}: {
  s: GameState;
  now: number;
  onMessage: (code: string) => void;
  onRemoveMarker: (id: string) => void;
  pending: string | null;
}) {
  const active = s.me.status === "active" && s.game.phase !== "finished";
  const mates = Object.values(s.players).filter((p) => p.team === s.me.team && p.u !== s.me.u && p.status === "active");
  return (
    <View style={{ gap: space.md }}>
      {active ? (
        <View style={styles.quickGrid}>
          {QUICK_MESSAGES.map((m) => (
            <Pressable
              key={m.code}
              onPress={() => onMessage(m.code)}
              disabled={!!pending}
              style={({ pressed }) => [styles.quick, pressed && { backgroundColor: colors.slate2 }]}
              accessibilityRole="button"
              accessibilityLabel={`Envoyer à l'équipe : ${m.label}`}
            >
              <Feather name={m.icon as IconName} size={14} color={colors.fog} />
              <T v="caption" color={colors.ivory} numberOfLines={1}>{m.label}</T>
            </Pressable>
          ))}
        </View>
      ) : (
        <T v="small">Spectateur : vous ne pouvez plus communiquer avec une équipe en jeu.</T>
      )}
      {s.teamMessages.length ? (
        <View style={{ gap: 4 }}>
          {[...s.teamMessages].reverse().map((m) => (
            <T key={`${m.u}:${m.at}`} v="small" color={colors.ivory}>
              {m.u === s.me.u ? "Vous" : (s.players[m.u]?.username ?? "?")} : {QUICK_LABEL[m.code] ?? m.code}
              <T v="caption"> · {formatAge(now - m.at)}</T>
            </T>
          ))}
        </View>
      ) : null}
      {mates.length ? (
        <View style={{ gap: 6 }}>
          <T v="caption">Coéquipiers</T>
          {mates.map((p) => {
            const h = s.ext.health[p.u];
            const silent = s.ext.silent.includes(p.u);
            return (
              <View key={p.u} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <Avatar avatar={p.avatar} name={p.username} size={24} />
                <T style={{ flex: 1 }} numberOfLines={1}>{p.username}</T>
                {silent ? <T v="caption" color={colors.warn}>GPS muet</T> : null}
                {h?.app === "background" ? <Feather name="moon" size={13} color={colors.fog} accessibilityLabel="application en arrière-plan" /> : null}
                <T v="caption" color={h?.battery != null && h.battery <= 15 ? colors.warn : colors.fog}>
                  {h?.battery != null ? `${h.battery} %` : "batterie ?"}
                </T>
              </View>
            );
          })}
        </View>
      ) : null}
      {s.ext.markers.length ? (
        <View style={{ gap: 6 }}>
          <T v="caption">Repères actifs (appui long sur la carte pour en poser)</T>
          {s.ext.markers.map((m) => (
            <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: MARKER_KINDS.find((k) => k.kind === m.kind)?.color }} />
              <T v="small" style={{ flex: 1 }} color={colors.ivory}>
                {MARKER_KINDS.find((k) => k.kind === m.kind)?.label} · {m.u === s.me.u ? "vous" : s.players[m.u]?.username} · {formatClock(m.expires_at - now)}
              </T>
              {active ? <Button label="Retirer" small variant="ghost" onPress={() => onRemoveMarker(m.id)} /> : null}
            </View>
          ))}
        </View>
      ) : active ? (
        <T v="caption">Appui long sur la carte pour signaler un lieu à votre équipe.</T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  quick: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.slate, borderRadius: radius.pill, paddingHorizontal: 10, minHeight: 36 },
});
