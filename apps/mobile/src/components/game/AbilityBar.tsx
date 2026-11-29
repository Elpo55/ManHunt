/** Rangée d'actions du joueur : capture (QR / GPS), radar manuel et capacités de son équipe. */
import { ABILITIES, abilitiesFor, type AbilityKey, type GameController, type GameState } from "@traque/shared";
import { View } from "react-native";
import { space } from "../../theme";
import type { IconName } from "../ui";
import { ActionButton } from "./ActionButton";

const ABILITY_ICON: Record<AbilityKey, IconName> = { ghost: "eye-off", jammer: "activity", decoy: "copy", scan: "search", tracker: "compass", sonar: "target" };

export function AbilityBar({
  s,
  c,
  now,
  pending,
  active,
  onScan,
  onMyQr,
  onCapture,
}: {
  s: GameState;
  c: GameController;
  now: number;
  pending: string | null;
  active: boolean;
  onScan: () => void;
  onMyQr: () => void;
  onCapture: () => void;
}) {
  const cfg = s.game.config;
  const running = s.game.phase === "running";
  const qrAllowed = cfg.capture_method !== "gps";
  const gpsCaptureAllowed = cfg.capture_method !== "qr";
  const radarManual = cfg.radar.enabled && cfg.radar.mode === "manual" && (cfg.radar.teams === "both" || cfg.radar.teams === s.me.team);
  const abilityCooldown = (k: AbilityKey) => {
    const cd = s.cooldowns[k];
    return cd ? cd.last_used_at + cfg.abilities[k].cooldown_s * 1000 - now : 0;
  };
  const abilityLeft = (k: AbilityKey) => (cfg.abilities[k].max_uses ? cfg.abilities[k].max_uses - (s.cooldowns[k]?.uses ?? 0) : null);

  return (
    <View style={{ flexDirection: "row", gap: space.sm }}>
      {s.me.team === "hunter" && qrAllowed ? <ActionButton icon="camera" label="Scanner" tone="hunter" onPress={onScan} disabled={!running || !active} /> : null}
      {s.me.team === "fugitive" && qrAllowed && active && running ? <ActionButton icon="grid" label="Mon QR" onPress={onMyQr} /> : null}
      {s.me.team === "hunter" && gpsCaptureAllowed ? (
        <ActionButton
          icon="crosshair"
          label="Capturer"
          tone="hunter"
          onPress={onCapture}
          disabled={!running || !active}
          loading={pending === "capture"}
          cooldownMs={s.me.last_capture_at ? s.me.last_capture_at + cfg.capture_cooldown_s * 1000 - now : 0}
        />
      ) : null}
      {radarManual ? (
        <ActionButton
          icon="radio"
          label="Radar"
          tone="volt"
          onPress={() => void c.radar()}
          disabled={!running || !active}
          loading={pending === "radar"}
          cooldownMs={s.game.radar_state.radar_last ? s.game.radar_state.radar_last + cfg.radar.cooldown_s * 1000 - now : 0}
        />
      ) : null}
      {abilitiesFor(s.me.team)
        .filter((a) => cfg.abilities[a.key]?.enabled)
        .map((a) => {
          const left = abilityLeft(a.key);
          return (
            <ActionButton
              key={a.key}
              icon={ABILITY_ICON[a.key]}
              label={ABILITIES[a.key].name}
              onPress={() => void c.ability(a.key)}
              disabled={!running || !active || left === 0}
              loading={pending === `ability:${a.key}`}
              cooldownMs={abilityCooldown(a.key)}
              badge={left !== null ? String(left) : undefined}
            />
          );
        })}
    </View>
  );
}
