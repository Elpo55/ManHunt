import type { LocationObject } from "expo-location";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Task = (event: { data: { locations: LocationObject[] } }) => Promise<void>;
const native = vi.hoisted(() => ({
  values: new Map<string, string>(),
  task: null as Task | null,
  foreground: vi.fn(),
  background: vi.fn(),
  watch: vi.fn(),
  started: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
  report: vi.fn(),
  session: vi.fn(),
  appState: { currentState: "active" },
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => native.values.get(key) ?? null,
    setItem: async (key: string, value: string) => { native.values.set(key, value); },
    removeItem: async (key: string) => { native.values.delete(key); },
  },
}));
vi.mock("expo-location", () => ({
  getForegroundPermissionsAsync: native.foreground,
  getBackgroundPermissionsAsync: native.background,
  watchPositionAsync: native.watch,
  hasStartedLocationUpdatesAsync: native.started,
  startLocationUpdatesAsync: native.start,
  stopLocationUpdatesAsync: native.stop,
  Accuracy: { High: 4 },
  ActivityType: { Fitness: 3 },
}));
vi.mock("expo-task-manager", () => ({
  defineTask: (_name: string, task: Task) => { native.task = task; },
}));
vi.mock("react-native", () => ({ AppState: native.appState }));
vi.mock("../../apps/mobile/src/lib/api", () => ({ gameApi: { reportPosition: native.report } }));
vi.mock("../../apps/mobile/src/lib/supabase", () => ({ getSupabase: () => ({ auth: { getSession: native.session } }) }));

const KEY = "traque.activeTracking";
const game = "partie";
const user = "joueur";
const location = (): LocationObject => ({
  timestamp: Date.now(),
  coords: { latitude: 0, longitude: 0, accuracy: 5, altitude: null, altitudeAccuracy: null, speed: null, heading: null },
});

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  native.values.clear();
  native.foreground.mockResolvedValue({ granted: true });
  native.background.mockResolvedValue({ granted: true });
  native.watch.mockResolvedValue({ remove: vi.fn() });
  native.started.mockResolvedValue(true);
  native.appState.currentState = "active";
});

describe("suivi natif de la localisation", () => {
  it("ne conserve aucun suivi quand l'OS refuse le GPS", async () => {
    const { startTracking } = await import("../../apps/mobile/src/lib/location/tracking");
    native.foreground.mockResolvedValue({ granted: false });
    expect(await startTracking(game, user, 5, 0, vi.fn())).toEqual({ foreground: false, background: false });
    expect(native.watch).not.toHaveBeenCalled();
    expect(native.values.has(KEY)).toBe(false);
  });

  it("ignore les mesures d'une ancienne souscription et supprime le marqueur actif", async () => {
    const { startTracking, stopTracking } = await import("../../apps/mobile/src/lib/location/tracking");
    const onFix = vi.fn();
    await startTracking(game, user, 5, 0, onFix);
    const callback = native.watch.mock.calls[0][1] as (fix: LocationObject) => void;
    const stop = stopTracking();
    callback(location());
    await native.task!({ data: { locations: [location()] } });
    await stop;
    expect(onFix).not.toHaveBeenCalled();
    expect(native.report).not.toHaveBeenCalled();
    expect(native.values.has(KEY)).toBe(false);
  });

  it("respecte la demande d'arrêt conservée après redémarrage, même sans interface", async () => {
    const { rememberSafetyStop } = await import("../../apps/mobile/src/lib/location/tracking");
    await rememberSafetyStop(game, user);
    vi.resetModules();
    const { hasPendingSafetyStop, clearPendingSafetyStop } = await import("../../apps/mobile/src/lib/location/tracking");
    native.values.set(KEY, JSON.stringify({ gameId: game, userId: user, intervalS: 5, offsetMs: 0 }));
    native.session.mockResolvedValue({ data: { session: { user: { id: user } } } });

    expect(await hasPendingSafetyStop(game, user)).toBe(true);
    expect(await hasPendingSafetyStop(game, "autre compte")).toBe(false);
    await native.task!({ data: { locations: [location()] } });
    expect(native.report).not.toHaveBeenCalled();
    expect(native.values.has(KEY)).toBe(false);
    await clearPendingSafetyStop(game, user);
    expect(await hasPendingSafetyStop(game, user)).toBe(false);
  });

  it("sélectionne une source GPS selon l'état de l'application", async () => {
    const { startTracking, stopTracking } = await import("../../apps/mobile/src/lib/location/tracking");
    const onFix = vi.fn();
    await startTracking(game, user, 5, 0, onFix);
    const fix = location();
    const callback = native.watch.mock.calls[0][1] as (fix: LocationObject) => void;
    callback(fix);
    await native.task!({ data: { locations: [fix] } });
    expect(onFix).toHaveBeenCalledTimes(1);
    native.appState.currentState = "background";
    callback(fix);
    await native.task!({ data: { locations: [fix] } });
    expect(onFix).toHaveBeenCalledTimes(2);
    await stopTracking();
  });
});
