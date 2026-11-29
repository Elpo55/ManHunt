/** Niveau du joueur : insigne de niveau, rang, barre d'XP. */
import { levelProgress, rankTitle } from "@traque/shared";
import { StyleSheet, View } from "react-native";
import { colors, fonts, radius, space } from "../theme";
import { T } from "./ui";

export function LevelBadge({ level, size = 44 }: { level: number; size?: number }) {
  return (
    <View
      style={[styles.badge, { width: size, height: size }]}
      accessibilityRole="text"
      accessibilityLabel={`Niveau ${level}`}
    >
      <T v="caption" color={colors.fog} style={{ fontSize: Math.max(8, size * 0.18), lineHeight: Math.max(10, size * 0.22) }}>NIV</T>
      <T v="num" color={colors.volt} style={{ fontSize: size * 0.4, lineHeight: size * 0.46 }}>{level}</T>
    </View>
  );
}

export function LevelBar({ xp, compact = false }: { xp: number; compact?: boolean }) {
  const p = levelProgress(xp);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      <LevelBadge level={p.level} size={compact ? 36 : 48} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <T v="heading" style={compact ? { fontSize: 16, lineHeight: 20 } : undefined}>{rankTitle(p.level)}</T>
          <T v="caption" style={{ fontFamily: fonts.mono }}>
            {p.max ? `${p.xp} XP` : `${p.into} / ${p.span} XP`}
          </T>
        </View>
        <View
          style={styles.track}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(p.ratio * 100) }}
          accessibilityLabel={p.max ? "Niveau maximal atteint" : `Niveau ${p.level + 1} dans ${p.span - p.into} XP`}
        >
          <View style={[styles.fill, { width: `${Math.round(p.ratio * 100)}%` }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderColor: colors.volt,
    backgroundColor: colors.voltSoft,
    borderRadius: radius.control,
    alignItems: "center",
    justifyContent: "center",
  },
  track: { height: 6, backgroundColor: colors.slate2, borderRadius: 2, overflow: "hidden" },
  fill: { height: 6, backgroundColor: colors.volt },
});
