/** Bouton d'action du dock de partie (capture, radar, capacités…), avec recharge et compteur. */
import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet } from "react-native";
import { colors } from "../../theme";
import { T, type IconName } from "../ui";

export function ActionButton({
  icon,
  label,
  onPress,
  cooldownMs = 0,
  disabled,
  tone = "default",
  badge,
  loading,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  cooldownMs?: number;
  disabled?: boolean;
  tone?: "default" | "hunter" | "volt";
  badge?: string;
  loading?: boolean;
}) {
  const cooling = cooldownMs > 0;
  const off = disabled || cooling || loading;
  const bg = off ? colors.slate : tone === "hunter" ? colors.hunter : tone === "volt" ? colors.volt : colors.slate;
  const fg = off ? colors.fog2 : tone === "default" ? colors.ivory : tone === "volt" ? colors.onAccent : "#ffffff";
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={cooling ? `${label}, disponible dans ${Math.ceil(cooldownMs / 1000)} secondes` : label}
      accessibilityState={{ disabled: !!off }}
      style={({ pressed }) => [styles.action, { backgroundColor: bg, opacity: pressed ? 0.8 : 1 }]}
    >
      <Feather name={icon} size={20} color={fg} />
      <T v="caption" color={fg} numberOfLines={1}>
        {cooling ? `${Math.ceil(cooldownMs / 1000)} s` : label}
      </T>
      {badge ? <T v="caption" color={colors.fog} style={styles.badge}>{badge}</T> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1, minHeight: 58, borderRadius: 14, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 4 },
  badge: { position: "absolute", top: 4, right: 8 },
});
