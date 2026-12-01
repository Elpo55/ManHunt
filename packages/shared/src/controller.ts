/**
 * Contrôleur de partie (indépendant de React et de la plateforme).
 *
 *  - Resynchronisation complète (get_game_view) au chargement, à chaque
 *    (ré)abonnement Realtime, au retour au premier plan, et sur trou de séquence.
 *  - Application ordonnée des événements (séquenceur par flux).
 *  - Horloge serveur : aucun chronomètre ne dépend de l'heure du téléphone.
 *  - Envoi des positions GPS : la plus récente seulement, jamais en rafale
 *    (une file hors-ligne enverrait des positions périmées et ferait échouer
 *    le contrôle anti-triche).
 */
import { AppError, toAppError } from "./errors";
import { ServerClock } from "./clock";
import { StreamSequencer } from "./sequencer";
import type { AbilityKey, DeviceFix, GameEvent } from "./types";
import { applyEvent, fromView, pruneExpired, streamsFor, withDevice, type GameState, type GameView, type MarkerKind } from "./state";

export interface GameApi {
  gameView: (id: string, signal?: AbortSignal) => Promise<GameView>;
  serverTime: () => Promise<number>;
  tick: (id: string) => Promise<unknown>;
  heartbeat: (id: string, health?: HealthReport) => Promise<{ server_now: number }>;
  reportPosition: (id: string, fix: DeviceFix) => Promise<{ accepted: boolean; out_of_zone?: boolean; server_now: number }>;
  capture: (id: string) => Promise<{ captured: string[]; cooldown_until: number; server_now: number }>;
  radar: (id: string) => Promise<{ at: number; uses: number }>;
  ability: (id: string, key: AbilityKey) => Promise<{ used_at: number; until: number | null; uses: number; result: Record<string, unknown> }>;
  pause: (id: string) => Promise<void>;
  resume: (id: string) => Promise<void>;
  abort: (id: string) => Promise<void>;
  leaveGame: (id: string) => Promise<void>;
  safetyStop: (id: string) => Promise<void>;
  teamMessage: (id: string, code: string) => Promise<void>;
  placeMarker: (id: string, kind: MarkerKind, lat: number, lng: number) => Promise<{ id: string; expires_at: number }>;
  removeMarker: (id: string, marker: string) => Promise<void>;
  sos: (id: string, message: string, shareLocation: boolean) => Promise<void>;
  sosResolve: (id: string, note: string) => Promise<void>;
  captureToken: (id: string) => Promise<CaptureToken>;
  captureByToken: (id: string, code: string) => Promise<{ captured: string[]; server_now: number }>;
}

/** État de l'appareil joint au heartbeat (lu via les API de l'OS, jamais contourné). */
export interface HealthReport {
  app_state?: "foreground" | "background";
  gps_state?: "ok" | "searching" | "denied" | "off";
  battery?: number | null;
}

export interface CaptureToken {
  qr: string;
  code: string;
  expires_at: number;
}

export type UplinkStatus = "idle" | "sending" | "ok" | "rejected" | "offline";

export interface ControllerSnapshot {
  state: GameState | null;
  error: AppError | null;
  pending: string | null;
  uplink: { status: UplinkStatus; lastSentAt: number | null; lastError: string | null; outOfZone: boolean };
}

type Listener = () => void;

const VIEW_TIMEOUT_MS = 15_000;
const MAX_BUFFERED_EVENTS = 512;

export class GameController {
  readonly clock = new ServerClock();
  private seq = new StreamSequencer<GameEvent>();
  private snapshot: ControllerSnapshot = {
    state: null,
    error: null,
    pending: null,
    uplink: { status: "idle", lastSentAt: null, lastError: null, outOfZone: false },
  };
  private listeners = new Set<Listener>();
  private loadRequest: AbortController | null = null;
  private reloadRequested = false;
  private buffer: GameEvent[] = [];
  private bufferOverflowed = false;
  private resyncTimer: ReturnType<typeof setTimeout> | null = null;
  private gapTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;
  private latestFix: DeviceFix | null = null;
  private sendingFix = false;
  private locationSharing = true;
  private safetyStopped = false;
  private latestFixTimestamp = -Infinity;
  private lastSendAt = 0;
  private sendTimer: ReturnType<typeof setTimeout> | null = null;
  onEvent: ((ev: GameEvent, s: GameState) => void) | null = null;
  /** Fournit l'état de l'appareil (batterie, GPS, premier plan) au heartbeat. */
  healthProvider: (() => HealthReport) | null = null;
  onError: ((e: AppError) => void) | null = null;

  constructor(
    readonly gameId: string,
    private api: GameApi,
  ) {}

  setHealthProvider(fn: (() => HealthReport) | null) {
    this.healthProvider = fn;
  }

  setCallbacks(onEvent: GameController["onEvent"], onError: GameController["onError"]) {
    this.onEvent = onEvent;
    this.onError = onError;
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  getSnapshot = () => this.snapshot;
  get state() {
    return this.snapshot.state;
  }

  private set(patch: Partial<ControllerSnapshot>) {
    if (this.disposed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((l) => l());
  }

  dispose() {
    this.disposed = true;
    this.loadRequest?.abort();
    this.setLocationSharing(false);
    this.buffer = [];
    if (this.resyncTimer) clearTimeout(this.resyncTimer);
    if (this.gapTimer) clearTimeout(this.gapTimer);
    this.listeners.clear();
  }

  // ----- Synchronisation ------------------------------------------------------
  async syncClock(samples = 3) {
    for (let i = 0; i < samples; i++) {
      try {
        const t0 = Date.now();
        const server = await this.api.serverTime();
        this.clock.observe(t0, server, Date.now());
      } catch {
        return;
      }
    }
  }

  load = async (): Promise<void> => {
    if (this.disposed) return;
    if (this.loadRequest) {
      this.reloadRequested = true;
      return;
    }
    const request = new AbortController();
    this.loadRequest = request;
    const timeout = setTimeout(() => request.abort(), VIEW_TIMEOUT_MS);
    try {
      const t0 = Date.now();
      const view = await this.api.gameView(this.gameId, request.signal);
      if (this.disposed) return;
      if (request.signal.aborted) throw new AppError("E_NETWORK");
      this.clock.observe(t0, view.server_now, Date.now());
      this.seq.reset(streamsFor(view));
      this.set({ state: fromView(view, this.snapshot.state?.device ?? null), error: null });
    } catch (e) {
      this.set({ error: request.signal.aborted ? new AppError("E_NETWORK") : toAppError(e) });
    } finally {
      clearTimeout(timeout);
      this.loadRequest = null;
    }
    const buffered = this.buffer;
    this.buffer = [];
    this.bufferOverflowed = false;
    for (const ev of buffered) this.handleEvent(ev);
    if (this.reloadRequested) {
      this.reloadRequested = false;
      void this.load();
    }
  };

  scheduleResync = (delay = 300) => {
    if (this.disposed) return;
    if (this.resyncTimer) clearTimeout(this.resyncTimer);
    this.resyncTimer = setTimeout(() => {
      this.resyncTimer = null;
      void this.load();
    }, delay);
  };

  handleEvent = (ev: GameEvent) => {
    if (this.disposed) return;
    if (this.loadRequest) {
      if (this.bufferOverflowed) return;
      if (this.buffer.length >= MAX_BUFFERED_EVENTS) {
        this.buffer = [];
        this.bufferOverflowed = true;
        this.reloadRequested = true;
        return;
      }
      this.buffer.push(ev);
      return;
    }
    if (!this.snapshot.state) return;
    const r = this.seq.push(ev);
    if (r.kind === "apply") {
      this.deliver(r.events);
      if (!this.seq.hasPending() && this.gapTimer) {
        clearTimeout(this.gapTimer);
        this.gapTimer = null;
      }
    } else if (r.kind === "gap" && !this.gapTimer) {
      this.gapTimer = setTimeout(() => {
        this.gapTimer = null;
        if (this.seq.hasPending()) this.scheduleResync(0);
      }, 1500);
    }
  };

  private deliver(events: GameEvent[]) {
    let s = this.snapshot.state;
    if (!s) return;
    for (const ev of events) {
      s = applyEvent(s, ev);
      this.onEvent?.(ev, s);
    }
    if (s.needsResync) {
      s = { ...s, needsResync: false };
      this.scheduleResync(0);
    }
    this.set({ state: s });
  }

  prune(now: number) {
    const s = this.snapshot.state;
    if (!s) return;
    const p = pruneExpired(s, now);
    if (p !== s) this.set({ state: p });
  }

  nextDeadline(): number | null {
    const s = this.snapshot.state;
    if (!s || s.game.phase === "finished" || s.game.phase === "paused") return null;
    const ob = s.game.config.objectives;
    const extraction = ob?.enabled && ob.extraction.set && !s.ext.extraction_open && s.game.phase_ends_at ? s.game.phase_ends_at - ob.extraction_open_s * 1000 : null;
    const c = [s.game.phase_ends_at, s.game.next_radar_at, s.ext.zone?.next_at, s.ext.misterx?.next_at, extraction].filter(
      (x): x is number => typeof x === "number",
    );
    return c.length ? Math.min(...c) : null;
  }

  async tick() {
    try {
      await this.api.tick(this.gameId);
    } catch {
      /* le heartbeat prendra le relais */
    }
  }

  async heartbeat() {
    if (this.snapshot.state?.game.phase === "finished") return;
    try {
      const t0 = Date.now();
      const r = await this.api.heartbeat(this.gameId, this.healthProvider?.() ?? undefined);
      this.clock.observe(t0, r.server_now, Date.now());
    } catch {
      /* réseau : la reconnexion est gérée par les canaux */
    }
  }

  // ----- Positions GPS ----------------------------------------------------------
  /**
   * Reçoit une mesure GPS. Affichage local immédiat ; envoi au serveur de la
   * mesure la plus récente seulement (les précédentes non envoyées sont
   * abandonnées), au plus une fois par intervalle de la partie
   * (position_interval_s, 3 s minimum) : iOS ignore l'intervalle demandé au
   * GPS et les flux premier plan / arrière-plan peuvent se cumuler, alors que
   * le serveur refuse plus de 3 envois en 3 s.
   */
  submitFix = (fix: DeviceFix) => {
    if (this.disposed || !this.shouldTrack() || !Number.isFinite(fix.timestamp) || fix.timestamp <= this.latestFixTimestamp) return;
    this.latestFixTimestamp = fix.timestamp;
    this.latestFix = fix;
    const s = this.snapshot.state;
    if (s) this.set({ state: withDevice(s, fix) });
    void this.flushFix();
  };

  /** Intervalle minimal entre deux envois de position (ms). */
  sendIntervalMs(): number {
    const cfg = this.snapshot.state?.game.config;
    return Math.max(3, cfg?.position_interval_s ?? 5) * 1000;
  }

  private async flushFix() {
    if (this.sendingFix || !this.latestFix || this.disposed || this.sendTimer) return;
    const s = this.snapshot.state;
    if (!s || !this.shouldTrack()) return;
    // Le serveur refuse les mesures de plus de deux minutes. Ne rejoue pas un ancien point.
    if (Date.now() - this.latestFix.timestamp >= 120_000) {
      this.latestFix = null;
      return;
    }
    const wait = this.lastSendAt + this.sendIntervalMs() - Date.now();
    if (wait > 0) {
      this.sendTimer = setTimeout(() => {
        this.sendTimer = null;
        void this.flushFix();
      }, wait);
      return;
    }
    const fix = this.latestFix;
    this.latestFix = null;
    this.sendingFix = true;
    this.lastSendAt = Date.now();
    this.set({ uplink: { ...this.snapshot.uplink, status: "sending" } });
    try {
      // Horodatage converti sur l'horloge serveur (téléphones mal réglés).
      const serverTs = fix.timestamp + this.clock.offset;
      const r = await this.api.reportPosition(this.gameId, { ...fix, timestamp: serverTs });
      if (this.shouldTrack()) {
        this.set({ uplink: r.accepted
          ? { status: "ok", lastSentAt: r.server_now, lastError: null, outOfZone: !!r.out_of_zone }
          : { ...this.snapshot.uplink, status: "rejected", lastError: "E_STALE_POSITION" } });
      }
    } catch (e) {
      const err = toAppError(e);
      const offline = err.code === "E_NETWORK";
      if (this.shouldTrack()) this.set({ uplink: { ...this.snapshot.uplink, status: offline ? "offline" : "rejected", lastError: err.code } });
      if (["E_NOT_ACTIVE", "E_GAME_FINISHED", "E_CONSENT_REQUIRED", "E_NOT_PARTICIPANT"].includes(err.code)) {
        this.setLocationSharing(false);
        this.scheduleResync(0);
      }
    } finally {
      this.sendingFix = false;
    }
    // Une mesure plus récente est arrivée pendant l'envoi.
    if (this.latestFix) void this.flushFix();
  }

  /** Vrai si le suivi doit tourner (partie en cours, joueur actif). */
  shouldTrack(): boolean {
    const s = this.snapshot.state;
    return this.locationSharing && !this.safetyStopped && !!s && s.game.phase !== "finished" && s.me.status === "active";
  }

  /** Coupe aussi les mesures déjà en file d'attente. */
  setLocationSharing(enabled: boolean) {
    this.locationSharing = enabled && !this.safetyStopped;
    if (this.locationSharing) return;
    this.latestFix = null;
    if (this.sendTimer) clearTimeout(this.sendTimer);
    this.sendTimer = null;
  }

  // ----- Actions ----------------------------------------------------------------
  private async act<T>(name: string, fn: () => Promise<T>): Promise<T | null> {
    if (this.disposed) return null;
    this.set({ pending: name });
    try {
      return await fn();
    } catch (e) {
      const err = toAppError(e);
      if (!this.disposed) this.onError?.(err);
      if (["E_NOT_ACTIVE", "E_PHASE"].includes(err.code)) this.scheduleResync(0);
      return null;
    } finally {
      this.set({ pending: null });
    }
  }

  capture = async (): Promise<string[] | null> => {
    const r = await this.act("capture", () => this.api.capture(this.gameId));
    const s = this.snapshot.state;
    if (r && s) this.set({ state: { ...s, me: { ...s.me, last_capture_at: r.server_now } } });
    return r ? r.captured : null;
  };

  ability = async (key: AbilityKey): Promise<boolean> => {
    const r = await this.act(`ability:${key}`, () => this.api.ability(this.gameId, key));
    const s = this.snapshot.state;
    if (r && s) {
      const prev = s.cooldowns[key];
      this.set({
        state: { ...s, cooldowns: { ...s.cooldowns, [key]: { last_used_at: r.used_at, uses: r.uses, until: r.until ?? prev?.until ?? null } } },
      });
    }
    return !!r;
  };

  radar = async (): Promise<boolean> => {
    const r = await this.act("radar", () => this.api.radar(this.gameId));
    const s = this.snapshot.state;
    if (r && s) this.set({ state: { ...s, game: { ...s.game, radar_state: { radar_last: r.at, radar_uses: r.uses } } } });
    return !!r;
  };

  teamMessage = async (code: string) => !!(await this.act(`msg:${code}`, async () => (await this.api.teamMessage(this.gameId, code), true)));
  placeMarker = async (kind: MarkerKind, lat: number, lng: number) => !!(await this.act("marker", () => this.api.placeMarker(this.gameId, kind, lat, lng)));
  removeMarker = async (marker: string) => !!(await this.act("marker", async () => (await this.api.removeMarker(this.gameId, marker), true)));
  sos = async (message: string, shareLocation: boolean) => {
    const ok = !!(await this.act("sos", async () => (await this.api.sos(this.gameId, message, shareLocation), true)));
    if (ok) await this.load();
    return ok;
  };
  sosResolve = async (note: string) => {
    const ok = !!(await this.act("sos", async () => (await this.api.sosResolve(this.gameId, note), true)));
    if (ok) await this.load();
    return ok;
  };
  captureToken = () => this.act("token", () => this.api.captureToken(this.gameId));
  captureByToken = async (code: string): Promise<string[] | null> => {
    const r = await this.act("capture", () => this.api.captureByToken(this.gameId, code));
    return r ? r.captured : null;
  };

  pause = async () => void (await this.act("pause", () => this.api.pause(this.gameId)));
  resume = async () => void (await this.act("resume", () => this.api.resume(this.gameId)));
  abort = async () => void (await this.act("abort", () => this.api.abort(this.gameId)));
  leave = async () => void (await this.act("leave", () => this.api.leaveGame(this.gameId)));
  safetyStop = async (): Promise<boolean> => {
    this.safetyStopped = true;
    this.setLocationSharing(false);
    const ok = await this.act("safety", async () => {
      await this.api.safetyStop(this.gameId);
      return true;
    });
    if (ok) this.scheduleResync(0);
    return !!ok;
  };
}
