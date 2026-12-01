import { beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({
  read: vi.fn<() => Promise<string | null>>(),
  write: vi.fn<(key: string, value: string) => Promise<void>>(),
  schedule: vi.fn(),
  channel: vi.fn(),
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: native.read, setItem: native.write },
}));
vi.mock("expo-haptics", () => ({}));
vi.mock("react-native", () => ({ AppState: { currentState: "background" }, Platform: { OS: "android" } }));
vi.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 4 },
  AndroidNotificationVisibility: { PRIVATE: 0 },
  setNotificationHandler: vi.fn(),
  setNotificationChannelAsync: native.channel,
  getPermissionsAsync: async () => ({ granted: true }),
  scheduleNotificationAsync: native.schedule,
}));

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  native.read.mockResolvedValue(null);
  native.write.mockResolvedValue(undefined);
  native.channel.mockResolvedValue(undefined);
});

describe("préférences et notifications", () => {
  it("fusionne les réglages enregistrés et les changements effectués avant leur lecture", async () => {
    let finishRead!: (value: string) => void;
    native.read.mockReturnValueOnce(new Promise((resolve) => { finishRead = resolve; }));
    const { getSettings, settingsReady, updateSettings } = await import("../../apps/mobile/src/lib/settings");
    updateSettings({ haptics: false, notify: { phase: false } });
    updateSettings({ notify: { radar: false } });
    finishRead(JSON.stringify({ keepAwake: false, notify: { team: false, capture: "incorrect" } }));
    await settingsReady;
    expect(getSettings()).toMatchObject({
      haptics: false, keepAwake: false, notify: { phase: false, radar: false, team: false, capture: true },
    });
    await vi.waitFor(() => expect(native.write).toHaveBeenCalledTimes(1));
    expect(JSON.parse(native.write.mock.calls[0][1])).toEqual(getSettings());
  });

  it("attend le réglage de confidentialité avant d’afficher une notification", async () => {
    let finishRead!: (value: string) => void;
    native.read.mockReturnValueOnce(new Promise((resolve) => { finishRead = resolve; }));
    const { notifyLocal } = await import("../../apps/mobile/src/lib/notify");
    const notify = notifyLocal("phase", "ManHunt", "La partie est terminée");
    finishRead(JSON.stringify({ notifications: false }));
    await notify;
    expect(native.schedule).not.toHaveBeenCalled();
  });

  it("utilise le canal privé configuré pour la notification Android immédiate", async () => {
    const { notifyLocal } = await import("../../apps/mobile/src/lib/notify");
    await notifyLocal("phase", "ManHunt", "La partie est terminée");
    expect(native.channel).toHaveBeenCalledOnce();
    expect(native.schedule).toHaveBeenCalledWith({
      content: { title: "ManHunt", body: "La partie est terminée", sound: true },
      trigger: { channelId: "game-events" },
    });
  });
});
