/** Bas de l'écran de partie : résumé + actions, ou bilan rapide quand la partie est terminée. */
import { Feather } from "@expo/vector-icons";
import { MODE_LABEL, TEAM_LABEL, formatMeters, type GameState } from "@traque/shared";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { clockTime } from "../../lib/game/hud";
import { colors, space } from "../../theme";
import { Button, T } from "../ui";

export function FinishedDock({ s, onResults, onRoom }: { s: GameState; onResults: () => void; onRoom: () => void }) {
  return (
    <View style={styles.dock}>
      <T v="heading" color={s.game.winner === "hunter" ? colors.hunter : s.game.winner === "fugitive" ? colors.fugitive : colors.ivory}>
        {s.game.winner === "hunter" || s.game.winner === "fugitive" ? `Victoire des ${TEAM_LABEL[s.game.winner]}` : "Égalité"}
      </T>
      <T v="small">Le partage de position est arrêté.</T>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Button label="Résultats" style={{ flex: 1 }} onPress={onResults} />
        <Button label="Salon" variant="secondary" style={{ flex: 1 }} onPress={onRoom} />
      </View>
    </View>
  );
}

export function ActiveDock({
  s,
  nearestEnemy,
  clockOffset,
  sheetOpen,
  onToggleSheet,
  actions,
}: {
  s: GameState;
  nearestEnemy: number | null;
  clockOffset: number;
  sheetOpen: boolean;
  onToggleSheet: () => void;
  actions: ReactNode;
}) {
  const cfg = s.game.config;
  const summary =
    s.me.team === "hunter" && nearestEnemy !== null
      ? `Fugitif visible le plus proche : ~${formatMeters(nearestEnemy)} (capture ≤ ${cfg.capture_radius_m} m)`
      : s.me.team === "fugitive" && nearestEnemy !== null
        ? `Chasseur visible le plus proche : ~${formatMeters(nearestEnemy)}`
        : s.radar
          ? `Radar : ${s.radar.contacts.length} contact(s)`
          : `${MODE_LABEL[s.game.mode]}${s.game.phase_ends_at ? ` · fin vers ${clockTime(s.game.phase_ends_at - clockOffset)}` : ""}`;
  return (
    <View style={styles.dock}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <T v="caption">{summary}</T>
        <Pressable
          onPress={onToggleSheet}
          accessibilityRole="button"
          accessibilityLabel={sheetOpen ? "Masquer les informations" : "Afficher joueurs, radar et journal"}
          hitSlop={10}
        >
          <Feather name={sheetOpen ? "chevron-down" : "chevron-up"} size={22} color={colors.fog} />
        </Pressable>
      </View>
      {actions}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { backgroundColor: colors.graphite, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: space.md, gap: space.md },
});
