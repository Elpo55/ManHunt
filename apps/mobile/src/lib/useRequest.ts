import { AppError, toAppError } from "@traque/shared";
import { useEffect, useState } from "react";

type RequestState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "failed"; error: AppError };

/** Les écrans propriétaires fournissent un chargeur stable pour leur identifiant de route. */
export function useRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<RequestState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      setState({ status: "failed", error: new AppError("E_NETWORK") });
    }, 20_000);
    void load(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ status: "ready", data }); },
      (error) => { if (!controller.signal.aborted) setState({ status: "failed", error: toAppError(error) }); },
    ).finally(() => clearTimeout(timeout));
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [load, attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  };

  return { state, retry };
}
