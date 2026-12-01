/**
 * Abonnement à un canal Realtime PRIVÉ avec reconnexion automatique.
 *  - setAuth() avant l'abonnement (autorisation RLS par topic) ;
 *  - erreur, expiration ou fermeture : nouvel essai avec backoff exponentiel ;
 *  - retour au premier plan : reconnexion si nécessaire ;
 *  - onSubscribed rappelé à chaque (ré)abonnement → resynchronisation.
 */
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { getSupabase } from "../supabase";

export type ChannelStatus = "connecting" | "live" | "retrying" | "offline";

export interface ChannelOptions {
  topic: string | null;
  events: string[];
  onMessage: (event: string, payload: unknown) => void;
  onSubscribed?: () => void;
  presence?: { key: string; meta: Record<string, unknown>; onSync: (keys: Set<string>) => void };
}

export function useChannel(opts: ChannelOptions): ChannelStatus {
  const [connection, setConnection] = useState<{ topic: string; key: string | null; status: ChannelStatus } | null>(null);
  const ref = useRef(opts);
  useEffect(() => {
    ref.current = opts;
  });
  const presenceKey = opts.presence?.key ?? null;
  const topic = opts.topic;

  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !topic) return;
    let channel: RealtimeChannel | null = null;
    let disposed = false;
    const updateStatus = (status: ChannelStatus) => setConnection({ topic, key: presenceKey, status });
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = async () => {
      if (disposed) return;
      updateStatus(attempt === 0 ? "connecting" : "retrying");
      try {
        await sb.realtime.setAuth();
      } catch {
        /* jeton relu par le client */
      }
      if (disposed) return;
      const ch = sb.channel(topic, {
        config: { private: true, broadcast: { self: true }, presence: presenceKey ? { key: presenceKey, enabled: true } : undefined },
      });
      channel = ch;
      const current = () => !disposed && channel === ch;
      for (const ev of ref.current.events) {
        ch.on("broadcast", { event: ev }, (msg) => {
          if (current()) ref.current.onMessage(ev, msg.payload);
        });
      }
      if (presenceKey) {
        ch.on("presence", { event: "sync" }, () => {
          if (current()) ref.current.presence?.onSync(new Set(Object.keys(ch.presenceState())));
        });
      }
      ch.subscribe(async (st) => {
        if (!current()) return;
        if (st === "SUBSCRIBED") {
          if (retryTimer) clearTimeout(retryTimer);
          retryTimer = null;
          attempt = 0;
          updateStatus("live");
          ref.current.onSubscribed?.();
          if (presenceKey && ref.current.presence) await ch.track(ref.current.presence.meta).catch(() => undefined);
        } else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT" || st === "CLOSED") {
          scheduleRetry();
        }
      });
    };

    const scheduleRetry = () => {
      if (disposed || retryTimer) return;
      updateStatus(attempt >= 3 ? "offline" : "retrying");
      if (presenceKey) ref.current.presence?.onSync(new Set());
      const delay = Math.min(15_000, 800 * 2 ** attempt) + Math.random() * 400;
      attempt++;
      retryTimer = setTimeout(async () => {
        retryTimer = null;
        if (channel) {
          const old = channel;
          channel = null;
          await sb.removeChannel(old).catch(() => undefined);
        }
        void connect().catch(scheduleRetry);
      }, delay);
    };

    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active" && channel && channel.state !== "joined") {
        attempt = 0;
        scheduleRetry();
      }
    });

    void connect().catch(scheduleRetry);
    return () => {
      disposed = true;
      sub.remove();
      if (retryTimer) clearTimeout(retryTimer);
      if (channel) void sb.removeChannel(channel).catch(() => undefined);
    };
  }, [topic, presenceKey]);

  return connection?.topic === topic && connection.key === presenceKey ? connection.status : "connecting";
}
