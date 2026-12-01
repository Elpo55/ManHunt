import type { GameController } from "@traque/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { clearPendingSafetyStop, hasPendingSafetyStop, rememberSafetyStop, stopTracking } from "../location/tracking";

type SafetyState = "checking" | "ready" | "sending" | "pending" | "confirmed" | "storage-error" | "unavailable";

export function useSafetyStop(controller: GameController | null, userId: string | null) {
  const [result, setResult] = useState<{ controller: GameController; state: SafetyState } | null>(null);
  const busy = useRef<GameController | null>(null);
  const state = result && result.controller === controller ? result.state : "checking";

  useEffect(() => {
    if (!controller || !userId) return;
    let active = true;
    const finishCheck = (state: SafetyState) => {
      if (active) setResult((current) => current?.controller === controller ? current : { controller, state });
    };
    void hasPendingSafetyStop(controller.gameId, userId).then(
      (pending) => finishCheck(pending ? "pending" : "ready"),
      () => finishCheck("unavailable"),
    );
    return () => { active = false; };
  }, [controller, userId]);

  const request = useCallback(async () => {
    if (!controller || !userId || busy.current === controller) return;
    busy.current = controller;
    controller.setLocationSharing(false);
    void stopTracking().catch(() => undefined);
    setResult({ controller, state: "sending" });
    try {
      // Même si le stockage est indisponible, tente la suppression côté serveur.
      const [saved, confirmed] = await Promise.all([
        rememberSafetyStop(controller.gameId, userId).then(() => true, () => false),
        controller.safetyStop(),
      ]);
      if (confirmed) await clearPendingSafetyStop(controller.gameId, userId).catch(() => undefined);
      setResult((current) => current?.controller === controller
        ? { controller, state: confirmed ? "confirmed" : saved ? "pending" : "storage-error" }
        : current);
    } finally {
      if (busy.current === controller) busy.current = null;
    }
  }, [controller, userId]);

  return { state, request };
}
