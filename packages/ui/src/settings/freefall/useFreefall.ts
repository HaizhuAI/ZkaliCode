import { useCallback, useEffect, useRef, useState } from "react";
import { useServices } from "@/hooks/useServices.js";
import type { Snapshot, Policy } from "./contract.js";

export function useFreefall() {
  const { cuaPermissionService: service } = useServices();
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const sequence = useRef(0);
  const writing = useRef(false);
  const request = useCallback(
    async (change?: Policy | number) => {
      if (writing.current) return;
      const ticket = ++sequence.current;
      const write = change !== undefined;
      if (write) {
        writing.current = true;
        setBusy(true);
      }
      try {
        if (!service) throw Error("unavailable");
        const next = await (change === undefined
          ? service.getFreefall()
          : typeof change === "number"
            ? service.clearFreefall(change)
            : service.updateFreefall(change));
        if (ticket !== sequence.current) return;
        setSnapshot(next);
        setError(false);
      } catch {
        if (ticket === sequence.current) {
          setError(true);
          if (write) {
            try {
              const fresh = await service?.getFreefall();
              if (fresh && ticket === sequence.current) setSnapshot(fresh);
            } catch {
              /* 只有明确重试成功才恢复编辑。 */
            }
          }
        }
      } finally {
        if (write) {
          writing.current = false;
          setBusy(false);
        }
      }
    },
    [service],
  );
  useEffect(() => {
    void request();
    const onVisible = () => {
      if (document.visibilityState === "visible") void request();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(onVisible, 6000);
    const invalidate = () => {
      sequence.current++;
    };
    return () => {
      invalidate();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [request]);
  const patch = (changes: Partial<Policy>) => {
    if (snapshot && !error) void request({ ...snapshot.policy, ...changes });
  };
  return {
    snapshot,
    busy,
    error,
    patch,
    refresh: () => void request(),
    clear: (through: number) => void request(through),
  };
}
