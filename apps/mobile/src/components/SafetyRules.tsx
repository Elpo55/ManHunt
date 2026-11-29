/** Liste des règles de sécurité (premier lancement, écran Règles). */
import { Feather } from "@expo/vector-icons";
import { SAFETY_RULES } from "@traque/shared";
import { View } from "react-native";
import { colors, space } from "../theme";
import { T, type IconName } from "./ui";

export function SafetyRules() {
  return (
    <View style={{ gap: space.md }}>
      {SAFETY_RULES.map((r, i) => (
        <View key={r.title} style={{ flexDirection: "row", gap: space.md, alignItems: "flex-start" }}>
          <View style={{ width: 28, alignItems: "center", paddingTop: 2 }}>
            <Feather name={r.icon as IconName} size={18} color={i === SAFETY_RULES.length - 1 ? colors.warn : colors.volt} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T color={colors.ivory} style={{ fontWeight: "600" }}>{r.title}</T>
            <T v="small">{r.text}</T>
          </View>
        </View>
      ))}
    </View>
  );
}
