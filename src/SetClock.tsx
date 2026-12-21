import { useEffect, useState } from "react";
import { Play, Timer } from "lucide-react";

function duration(ms: number) {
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
}: {
  start: number | null;
  last: number | null;
  over: boolean;
  onStart: () => void;
}) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (start === null) return;
    const refresh = () => tick(Date.now());
    refresh();
    const interval = window.setInterval(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [start]);
  const running = start !== null;
  const value = running
    ? duration(now - start)
    : last === null
      ? "00:00"
      : duration(last);
  const label = last === null ? "Avvia set" : "Avvia prossimo set";
  return running || over ? (
    <span
      className="clock"
      role="timer"
      aria-label={running ? "Tempo del set" : "Durata ultimo set"}
    >
      <Timer size={18} />
      {over && last === null ? "–" : value}
    </span>
  ) : (
    <button className="clock" aria-label={label} onClick={onStart}>
      <Play size={18} fill="currentColor" />
      <span>{last === null ? "Avvia set" : "Avvia prossimo set"}</span>
      {last !== null && <span className="lastTime">{value}</span>}
    </button>
  );
}
