/**
 * État d'un salon : chargement par RPC, re-lecture débouncée à chaque
 * événement Realtime, présence en ligne, heartbeat toutes les 30 s.
 */
import { toAppError, type AppError } from "@traque/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { api, type RoomState } from "../api";
import { useChannel, type ChannelStatus } from "./useChannel";

export interface RoomHook {
  state: RoomState | null;
  error: AppError | null;
  online: Set<string>;
  channel: ChannelStatus;
  refresh: () => Promise<void>;
  lastEvent: { t: string; d: Record<string, unknown> } | null;
}

export function useRoom(roomId: string | null, userId: string | null): RoomHook {
  const scope = useMemo(() => ({ roomId, userId, request: 0 }), [roomId, userId]);
  const [room, setRoom] = useState<{ scope: typeof scope; state: RoomState | null; error: AppError | null } | null>(null);
  const [presence, setPresence] = useState<{ scope: typeof scope; online: Set<string> } | null>(null);
  const [event, setEvent] = useState<{ scope: typeof scope; lastEvent: RoomHook["lastEvent"] } | null>(null);
  const [emptyOnline] = useState(() => new Set<string>());
  const [presenceMeta] = useState(() => ({ joined: new Date().toISOString() }));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    if (!scope.roomId || !scope.userId) return;
    const request = ++scope.request;
    try {
      const state = await api.roomState(scope.roomId);
      if (request === scope.request) setRoom({ scope, state, error: null });
    } catch (e) {
      if (request === scope.request) {
        setRoom((previous) => ({ scope, state: previous?.scope === scope ? previous.state : null, error: toAppError(e) }));
      }
    }
  }, [scope]);

  const scheduleRefresh = useCallback(() => {
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      void refresh();
    }, 150);
  }, [refresh]);

  useEffect(() => {
    scheduleRefresh();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      scope.request++;
    };
  }, [scheduleRefresh, scope]);

  const channel = useChannel({
    topic: roomId && userId ? `room:${roomId}` : null,
    events: ["room"],
    onMessage: (_ev, payload) => {
      setEvent({ scope, lastEvent: payload as RoomHook["lastEvent"] });
      scheduleRefresh();
    },
    onSubscribed: scheduleRefresh,
    presence: userId ? { key: userId, meta: presenceMeta, onSync: (online) => setPresence({ scope, online }) } : undefined,
  });

  const channelRef = useRef(channel);
  useEffect(() => { channelRef.current = channel; }, [channel]);

  useEffect(() => {
    if (!roomId || !userId) return;
    const beat = () => {
      void api.roomHeartbeat(roomId).catch(() => undefined);
      if (AppState.currentState === "active" && channelRef.current !== "live") scheduleRefresh();
    };
    beat();
    const id = setInterval(beat, 30_000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        beat();
        scheduleRefresh();
      }
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [roomId, userId, scheduleRefresh]);

  return {
    state: room?.scope === scope ? room.state : null,
    error: room?.scope === scope ? room.error : null,
    online: presence?.scope === scope ? presence.online : emptyOnline,
    channel, refresh,
    lastEvent: event?.scope === scope ? event.lastEvent : null,
  };
}
