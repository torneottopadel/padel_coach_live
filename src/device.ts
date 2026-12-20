import { useEffect, useRef, useState } from "react";
import { registerSW } from "virtual:pwa-register";

export function useDevice(awake: boolean) {
  const [wake, setWake] = useState(false);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const install = useRef<ReturnType<typeof registerSW> | undefined>(undefined);
  async function check() {
    try {
      if (!registration.current)
        return setStatus(
          "Aggiornamenti disponibili nella versione installata o online.",
        );
      setStatus("Verifica in corso…");
      await registration.current.update();
      setStatus(
        registration.current.installing
          ? "Scaricamento in corso…"
          : "Verifica completata",
      );
    } catch {
      setStatus("Verifica non riuscita. Controlla la connessione.");
    }
  }
  useEffect(() => {
    install.current = registerSW({
      immediate: true,
      onNeedRefresh: () => setReady(true),
      onOfflineReady: () => setStatus("Disponibile offline"),
      onRegisteredSW: (_, r) => {
        registration.current = r;
      },
      onRegisterError: () => setStatus("Cache offline non disponibile"),
    });
    const refresh = () => {
      if (!document.hidden && navigator.onLine)
        registration.current?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    const id = setInterval(refresh, 3600000);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, []);
  useEffect(() => {
    let stopped = false,
      lock: WakeLockSentinel | undefined,
      requesting = false;
    async function acquire() {
      if (
        !awake ||
        document.hidden ||
        !navigator.wakeLock ||
        requesting ||
        (lock && !lock.released)
      )
        return;
      requesting = true;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) {
          await next.release();
          return;
        }
        lock = next;
        setWake(true);
        lock.addEventListener("release", () => {
          if (!stopped && lock === next) setWake(false);
        });
      } catch {
        if (!stopped) setWake(false);
      } finally {
        requesting = false;
      }
    }
    setWake(false);
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, [awake]);
  return { wake, ready, check, status, apply: () => install.current?.(true) };
}
