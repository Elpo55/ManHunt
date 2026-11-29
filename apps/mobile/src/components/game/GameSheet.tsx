/** Panneau d'informations de partie : joueurs, équipe, radar, journal. */
import { Feather } from "@expo/vector-icons";
import { TEAM_LABEL, describeContact, describeEvent, formatAge, formatClock, isStale, type GameEvent, type GameState } from "@traque/shared";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { colors, radius, space, teamColor } from "../../theme";
import { Avatar, Segmented, T } from "../ui";

export type GameSheetTab = "players" | "team" | "radar" | "journal";

export function GameSheet({
  s,
  now,
  online,
  tab,
  setTab,
  team,
}: {
  s: GameState;
  now: number;
  online: Set<string>;
  tab: GameSheetTab;
  setTab: (t: GameSheetTab) => void;
  team: ReactNode;
}) {
  const stale = s.game.config.stale_after_s;
  const lastSeen = (u: string) => s.allies[u]?.at ?? s.enemies[u]?.at ?? null;
  return (
    <View style={styles.sheet}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "players", label: "Joueurs" },
          { value: "team", label: "Équipe" },
          { value: "radar", label: "Radar" },
          { value: "journal", label: "Journal" },
        ]}
      />
      <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: space.sm, paddingTop: space.md }}>
        {tab === "players"
          ? (["hunter", "fugitive"] as const).map((team) => (
              <View key={team} style={{ gap: space.sm }}>
                <T v="caption" color={teamColor(team)}>{TEAM_LABEL[team]}</T>
                {Object.values(s.players)
                  .filter((p) => p.team === team)
                  .map((p) => {
                    const at = p.u === s.me.u ? (s.device?.timestamp ?? s.me.pos_at) : lastSeen(p.u);
                    const old = p.u !== s.me.u && isStale(at, now, stale);
                    const status =
                      p.status === "captured"
                        ? "capturé"
                        : p.status === "abandoned"
                          ? "a quitté"
                          : !p.connected
                            ? "déconnecté"
                            : s.ext.silent.includes(p.u)
                              ? "GPS muet"
                              : p.out_of_zone
                                ? "hors zone"
                                : at
                                  ? old
                                    ? `obsolète · ${formatAge(now - at)}`
                                    : formatAge(now - at)
                                  : "position inconnue";
                    return (
                      <View key={p.u} style={{ flexDirection: "row", alignItems: "center", gap: space.md, opacity: p.status === "active" ? 1 : 0.5 }}>
                        <Avatar avatar={p.avatar} name={p.username} size={28} />
                        <T style={{ flex: 1 }} numberOfLines={1}>{p.u === s.me.u ? `${p.username} (vous)` : p.username}</T>
                        {online.has(p.u) ? null : <Feather name="wifi-off" size={14} color={colors.fog2} />}
                        <T v="caption" color={old || p.out_of_zone ? colors.warn : colors.fog}>{status}</T>
                      </View>
                    );
                  })}
              </View>
            ))
          : null}
        {tab === "team" ? team : null}
        {tab === "radar" ? (
          s.radar ? (
            s.radar.contacts.map((c, i) => <T key={i} v="small" color={colors.ivory}>{describeContact(c)}</T>)
          ) : (
            <T v="small">
              {s.game.config.radar.enabled
                ? s.game.next_radar_at && s.game.phase === "running"
                  ? `Prochaine impulsion dans ${formatClock(s.game.next_radar_at - now)}.`
                  : "Aucun résultat radar en cours."
                : "Radar désactivé pour cette partie."}
            </T>
          )
        ) : null}
        {tab === "journal"
          ? [...s.journal].reverse().map((ev: GameEvent) => {
              const line = describeEvent(ev, s);
              return line ? (
                <T key={`${ev.s}:${ev.sn}`} v="small" color={line.tone === "hunter" ? colors.hunter : line.tone === "alert" ? colors.warn : colors.ivory}>
                  {line.text}
                </T>
              ) : null;
            })
          : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.graphite, marginHorizontal: space.md, marginBottom: space.sm, borderRadius: radius.panel, padding: space.md },
});
