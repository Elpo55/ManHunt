/** Préférences locales (non sensibles) de l'appareil. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { useSyncExternalStore } from "react";

export type NotifyCategory = "proximity" | "radar" | "capture" | "phase" | "team" | "safety";

export const NOTIFY_LABEL: Record<NotifyCategory, { label: string; description: string }> = {
  proximity: { label: "Adversaire proche", description: "Un Chasseur s'approche, un Fugitif est détecté près de vous." },
  radar: { label: "Radar et révélations", description: "Impulsions radar, révélations de Mister X, réductions de zone." },
  capture: { label: "Captures", description: "Un joueur est capturé ou éliminé." },
  phase: { label: "Début et fin de partie", description: "La traque commence, pause, fin de partie." },
  team: { label: "Équipe", description: "Messages rapides, repères, balises atteintes." },
  safety: { label: "Sécurité", description: "SOS, GPS muet, interventions de l'administration (recommandé)." },
};

export interface Settings {
  haptics: boolean;
  keepAwake: boolean;
  /** notifications locales quand l'application est en arrière-plan */
  notifications: boolean;
  notify: Record<NotifyCategory, boolean>;
  /** mise à jour facultative ignorée (numéro de build) */
  dismissedBuild: number | null;
}

type SettingsPatch = Partial<Omit<Settings, "notify">> & { notify?: Partial<Settings["notify"]> };

const KEY = "traque.settings.v1";
const DEFAULTS: Settings = {
  haptics: true,
  keepAwake: true,
  notifications: true,
  notify: { proximity: true, radar: true, capture: true, phase: true, team: true, safety: true },
  dismissedBuild: null,
};
let current: Settings = DEFAULTS;
let beforeLoad: SettingsPatch | null = {};
let writeQueue = Promise.resolve();
const listeners = new Set<() => void>();
const publish = () => listeners.forEach((notify) => notify());

function merge(base: Settings, patch: SettingsPatch): Settings {
  return { ...base, ...patch, notify: { ...base.notify, ...patch.notify } };
}

function persist(settings: Settings) {
  const payload = JSON.stringify(settings);
  writeQueue = writeQueue.then(() => AsyncStorage.setItem(KEY, payload)).catch(() => undefined);
}

function decode(raw: string | null): SettingsPatch {
  if (!raw) return {};
  const data = JSON.parse(raw) as SettingsPatch | null;
  if (!data || typeof data !== "object") return {};
  const result: SettingsPatch = {};
  for (const key of ["haptics", "keepAwake", "notifications"] as const) {
    if (typeof data[key] === "boolean") result[key] = data[key];
  }
  if (typeof data.dismissedBuild === "number" && Number.isSafeInteger(data.dismissedBuild)) result.dismissedBuild = data.dismissedBuild;
  const notify: SettingsPatch["notify"] = {};
  for (const category of Object.keys(DEFAULTS.notify) as NotifyCategory[]) {
    const value = data.notify?.[category];
    if (typeof value === "boolean") notify[category] = value;
  }
  return { ...result, notify };
}

export const settingsReady = AsyncStorage.getItem(KEY).then(decode).catch(() => ({} as SettingsPatch)).then((saved) => {
  const edits = beforeLoad;
  beforeLoad = null;
  current = merge(merge(DEFAULTS, saved), edits ?? {});
  if (edits && Object.keys(edits).length) persist(current);
  publish();
});

export function getSettings() {
  return current;
}

export function updateSettings(patch: SettingsPatch) {
  current = merge(current, patch);
  if (beforeLoad) beforeLoad = { ...beforeLoad, ...patch, notify: { ...beforeLoad.notify, ...patch.notify } };
  else persist(current);
  publish();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useSettings(): [Settings, typeof updateSettings] {
  return [useSyncExternalStore(subscribe, getSettings, getSettings), updateSettings];
}

export function haptic(kind: "light" | "success" | "warning") {
  if (!current.haptics) return;
  const effect = kind === "light"
    ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    : Haptics.notificationAsync(kind === "success" ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  void effect.catch(() => undefined);
}
