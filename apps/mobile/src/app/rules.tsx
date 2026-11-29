/** Règles du jeu : principe, déroulement, capture, zone, modes, capacités, sécurité. Lisible sans compte. */
import { Feather } from "@expo/vector-icons";
import { RULE_ABILITIES, RULE_MODES, RULE_SECTIONS, TEAM_LABEL } from "@traque/shared";
import { Stack } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { SafetyRules } from "../components/SafetyRules";
import { Panel, Screen, SectionTitle, Segmented, T, type IconName } from "../components/ui";
import { colors, space, teamColor } from "../theme";

type Tab = "game" | "modes" | "abilities" | "safety";

function Section({ icon, title, lines, open, onToggle }: { icon: IconName; title: string; lines: string[]; open: boolean; onToggle: () => void }) {
  return (
    <Panel style={{ gap: space.sm }}>
      <Pressable onPress={onToggle} style={{ flexDirection: "row", alignItems: "center", gap: space.md }} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={title}>
        <Feather name={icon} size={18} color={colors.volt} />
        <T v="heading" style={{ flex: 1, fontSize: 17, lineHeight: 21 }}>{title}</T>
        <Feather name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.fog} />
      </Pressable>
      {open
        ? lines.map((l) => (
            <View key={l} style={{ flexDirection: "row", gap: space.sm }}>
              <T v="small" color={colors.volt}>›</T>
              <T v="small" color={colors.ivory} style={{ flex: 1 }}>{l}</T>
            </View>
          ))
        : null}
    </Panel>
  );
}

export default function Rules() {
  const [tab, setTab] = useState<Tab>("game");
  const [open, setOpen] = useState<string>(RULE_SECTIONS[0].id);
  return (
    <Screen>
      <Stack.Screen options={{ title: "Règles" }} />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "game", label: "Jeu" },
          { value: "modes", label: "Modes" },
          { value: "abilities", label: "Capacités" },
          { value: "safety", label: "Sécurité" },
        ]}
      />

      {tab === "game"
        ? RULE_SECTIONS.map((s) => (
            <Section key={s.id} icon={s.icon as IconName} title={s.title} lines={s.lines} open={open === s.id} onToggle={() => setOpen(open === s.id ? "" : s.id)} />
          ))
        : null}

      {tab === "modes" ? (
        <>
          <T v="small">L’hôte choisit le mode dans le salon. Tous les modes utilisent la même zone, la même capture et les mêmes règles de sécurité.</T>
          {RULE_MODES.map((m) => (
            <Panel key={m.id} style={{ gap: 4 }}>
              <T v="heading" style={{ fontSize: 17, lineHeight: 21 }}>{m.title}</T>
              <T v="small" color={colors.ivory}>{m.text}</T>
            </Panel>
          ))}
        </>
      ) : null}

      {tab === "abilities" ? (
        <>
          <T v="small">Chaque camp dispose de ses propres capacités. L’hôte peut les désactiver et régler leur recharge et leur nombre d’utilisations.</T>
          {RULE_ABILITIES.map((t) => (
            <Panel key={t.team} style={{ gap: space.sm }}>
              <SectionTitle>
                <T v="label" color={teamColor(t.team)}>{TEAM_LABEL[t.team]}</T>
              </SectionTitle>
              {t.items.map((a) => (
                <View key={a.key} style={{ gap: 2 }}>
                  <T color={colors.ivory} style={{ fontWeight: "600" }}>{a.name}</T>
                  <T v="small">{a.text}</T>
                </View>
              ))}
            </Panel>
          ))}
        </>
      ) : null}

      {tab === "safety" ? (
        <Panel>
          <SafetyRules />
        </Panel>
      ) : null}
    </Screen>
  );
}
