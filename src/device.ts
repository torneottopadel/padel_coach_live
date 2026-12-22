import { useEffect, useRef, useState } from "react";

export function useDevice(awake: boolean, blocked: boolean) {
  const [wake, setWake] = useState(false);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined);

  const [checking, setChecking] = useState(false);
  useEffect(() => {
    if (ready && !blocked) {
      const next = new URL(location.href);
      next.searchParams.set("refresh", String(Date.now()));
      location.replace(next.href);
    }
  }, [ready, blocked]);
  async function check() {
    const reg =
      registration.current ??
      (await navigator.serviceWorker?.getRegistration().catch(() => undefined));
    if (!navigator.onLine) {
      setStatus("Dispositivo offline. Riprova quando torna la rete.");
      return;
    }
    if (!reg) {
      setReady(true);
      return;
    }
    setChecking(true);
    setStatus("Ricerca della versione più recente…");
    try {
      await reg.update();
      const worker = reg.installing || reg.waiting;
      if (worker) {
        setStatus("Aggiornamento in corso…");
        await new Promise<void>((resolve, reject) => {
          const changed = () => {
            if (worker.state === "installed")
              worker.postMessage({ type: "SKIP_WAITING" });
            if (worker.state === "activated") resolve();
            if (worker.state === "redundant") reject();
          };
          worker.addEventListener("statechange", changed);
          changed();
        });
      }

      setReady(true);
    } catch {
      setStatus("Verifica non riuscita. Riprova con una connessione stabile.");
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
    const url = new URL(location.href);
    if (url.searchParams.has("refresh")) {
      url.searchParams.delete("refresh");
      history.replaceState(history.state, "", url);
    }
    const sw = navigator.serviceWorker;
    let current = sw.controller;
    const changed = () => {
      if (current && sw.controller && sw.controller !== current) setReady(true);
      current = sw.controller;
    };
    const acknowledge = (event: MessageEvent) => {
      if (event.data === "padel-upgrade") {
        event.ports[0]?.postMessage("handled");
        if (current) setReady(true);
      }
    };
    sw.addEventListener("message", acknowledge);
    sw.addEventListener("controllerchange", changed);
    const refresh = () => {
      if (!document.hidden && navigator.onLine)
        registration.current?.update().catch(() => {});
    };
    sw.register("/sw.js", { updateViaCache: "none" })
      .then((r) => {
        registration.current = r;
        if (r.waiting) r.waiting.postMessage({ type: "SKIP_WAITING" });
        r.addEventListener("updatefound", () => {
          const worker = r.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && r.waiting)
              r.waiting.postMessage({ type: "SKIP_WAITING" });
            if (worker.state === "activated" && current) setReady(true);
          });
        });
        refresh();
        sw.ready.then(() => setStatus("App disponibile offline"));
      })
      .catch(() => setStatus("Cache offline non disponibile"));
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("pageshow", refresh);
    const id = setInterval(refresh, 60000);
    return () => {
      clearInterval(id);
      sw.removeEventListener("controllerchange", changed);
      sw.removeEventListener("message", acknowledge);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("pageshow", refresh);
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
  return { wake, ready, check, status, checking };
}
