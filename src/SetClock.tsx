import { useEffect, useState } from "react";
import { Play, Timer, Pause, Square } from "lucide-react";

export function duration(ms: number) {
  const seconds = Math.floor(Math.max(ms, 0) / 1000);
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60];
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return parts.map((n) => String(n).padStart(2, "0")).join(":");
}

export function SetClock({
  start,
  last,
  over,
  onStart,
  pausedAt,
  stopped,
  onPause,
  onStop,
}: {
  start: number | null;
  last: number | null;
  over: boolean;
  onStart: () => void;
  pausedAt: number | null;
  stopped: boolean;
  onPause: () => void;
  onStop: () => void;
}) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (start === null || pausedAt !== null) return;
    const refresh = () => tick(Date.now());
    refresh();
    const interval = window.setInterval(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [start, pausedAt]);
  const running = start !== null;
  const value = running
    ? duration((pausedAt ?? now) - start)
    : last === null
      ? "00:00"
      : duration(last);
  const label = last === null ? "Avvia set" : "Avvia prossimo set";
  if (stopped)
    return (
      <button
        className="clock"
        aria-label="Riprendi attività"
        onClick={onPause}
      >
        <Play size={15} fill="currentColor" />
        Riprendi{running && <span className="lastTime">{value}</span>}
      </button>
    );
  return running || over ? (
    <div className="timerBox">
      <span
        className="clock"
        role="timer"
        aria-label={running ? "Tempo del set" : "Durata ultimo set"}
      >
        <Timer size={18} />
        {over && last === null ? "–" : value}
      </span>
      {running && (
        <div className="timerActions">
          <button
            aria-label={pausedAt === null ? "Pausa" : "Riprendi"}
            title={pausedAt === null ? "Pausa" : "Riprendi"}
            onClick={onPause}
          >
            {pausedAt === null ? (
              <Pause size={13} fill="currentColor" />
            ) : (
              <Play size={13} fill="currentColor" />
            )}
          </button>
          <button aria-label="Stop" title="Stop" onClick={onStop}>
            <Square size={12} fill="currentColor" />
          </button>
        </div>
      )}
    </div>
  ) : (
    <button className="clock" aria-label={label} onClick={onStart}>
      <Play size={18} fill="currentColor" />
      <span>{last === null ? "Avvia set" : "Avvia prossimo set"}</span>
      {last !== null && <span className="lastTime">{value}</span>}
    </button>
  );
}
