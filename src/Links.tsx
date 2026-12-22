import { useRef, useState, type PointerEvent } from "react";
import {
  compatible,
  point,
  player,
  teamLabels,
  zones,
  isTieBreak,
  type Hit,
  type State,
  type Action,
  colors,
} from "./model";
import { duration } from "./SetClock";
export type LinkEdit = (
  a: Extract<Action, { type: "link" | "unlink" }>,
) => void;

type Drag = { id: number; from: Hit; x: number; y: number; started: boolean };
export function useLinkDrag(
  hits: Hit[],
  horizontal: boolean,
  flip: boolean,
  commit?: LinkEdit,
) {
  const [trail, setTrail] = useState<Drag>(),
    active = useRef<Drag | undefined>(undefined),
    blocked = useRef(false);
  function coords(e: PointerEvent<HTMLElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.x,
      y = e.clientY - box.y;
    const near = hits
      .map((h) => {
        const [u, v] = point(h, horizontal, flip);
        return {
          h,
          d: Math.hypot((u * box.width) / 100 - x, (v * box.height) / 100 - y),
        };
      })
      .reverse()
      .filter((p) => p.d <= 19)
      .sort((a, b) => a.d - b.d);
    return { x: (x * 100) / box.width, y: (y * 100) / box.height, near };
  }
  function cancel() {
    active.current = undefined;
    setTrail(undefined);
  }
  function down(e: PointerEvent<HTMLElement>) {
    blocked.current = false;
    if (!commit || !e.isPrimary) {
      cancel();
      return;
    }
    const { x, y, near } = coords(e),
      from = near[0]?.h;
    if (!from || from.mate != null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    active.current = { id: e.pointerId, x, y, from, started: false };
  }
  function move(e: PointerEvent<HTMLElement>) {
    const d = active.current;
    if (!d || d.id !== e.pointerId) return;
    const b = e.currentTarget.getBoundingClientRect(),
      x = e.clientX - b.x,
      y = e.clientY - b.y;
    if (
      !d.started &&
      Math.hypot(x - (d.x * b.width) / 100, y - (d.y * b.height) / 100) < 9
    )
      return;
    d.started = true;
    setTrail({ ...d, x: (x * 100) / b.width, y: (y * 100) / b.height });
  }
  function up(e: PointerEvent<HTMLElement>) {
    const d = active.current;
    cancel();
    if (!d?.started || d.id !== e.pointerId) return false;
    blocked.current = true;
    const to = coords(e).near.find((p) => compatible(d.from, p.h))?.h;
    if (to) commit?.({ type: "link", from: d.from.id!, to: to.id! });
    return true;
  }
  const start = trail && point(trail.from, horizontal, flip);
  return {
    down,
    move,
    up,
    cancel,
    blocked,
    trail,
    overlay: trail && start && (
      <svg className="linkOverlay">
        {hits
          .filter((h) => compatible(trail.from, h))
          .map((h) => {
            const [x, y] = point(h, horizontal, flip);
            return (
              <circle
                key={h.id}
                cx={x + "%"}
                cy={y + "%"}
                r="15"
                stroke="#e0fc09"
                strokeWidth="3"
                fill="none"
              />
            );
          })}
        <line
          x1={start[0] + "%"}
          y1={start[1] + "%"}
          x2={trail.x + "%"}
          y2={trail.y + "%"}
          stroke="white"
          strokeWidth="3"
          strokeDasharray="6 4"
        />
      </svg>
    ),
  };
}

export function Moment({ s, h }: { s: State; h: Hit }) {
  const teams = teamLabels(s);
  return (
    <div className="moment">
      <strong>
        <i className="dot" style={{ background: colors[h.c] }} />
        {player(s, h.p)} · {teams[h.p >> 1]}
      </strong>
      <p>
        {h.killer
          ? "Killer Point · "
          : h.important
            ? "Punto importante · "
            : ""}
        {h.shot || "Solo evento"} · {zones[h.z]}
      </p>
      <small>
        {["Vincente", "Forzato", "Non forzato"][h.c]} · Set {h.set + 1} ·{" "}
        {isTieBreak(s.fmt) ? "Punto" : "Game"} {h.game + 1}
      </small>
      {h.before && (
        <p>
          {teams[0]} <b>{h.before.join(" – ")}</b> {teams[1]}
        </p>
      )}
      {h.elapsed != null && (
        <small>
          Tempo set {duration(h.elapsed)}
          {h.totalTime != null ? " · Totale " + duration(h.totalTime) : ""}
        </small>
      )}
    </div>
  );
}
