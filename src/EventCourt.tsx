import { useRef, useState } from "react";
import { X } from "lucide-react";
import { colors, point, player, zones, type State, type Hit } from "./model";
import { Moment, useLinkDrag, type LinkEdit } from "./Links";
import { dotColor, replay } from "./model";

export function EventCourt({
  s,
  hits,
  flip = false,
  live = false,
  link,
  highlight,
  inspect,
}: {
  s: State;
  hits: Hit[];
  flip?: boolean;
  live?: boolean;
  link?: LinkEdit;
  highlight?: Hit;
  inspect?: (h: Hit) => void;
}) {
  const horizontal = !!s.orientation;
  const [details, show] = useState<Hit[]>([]);
  const detail = details.flatMap((h) => hits.filter((a) => a.id === h.id));
  const chosen = detail[0] ?? highlight;
  const partner =
    chosen?.mate == null
      ? undefined
      : replay(s).hits.find((h) => h.id === chosen.mate);
  const linking = useLinkDrag(hits, horizontal, flip, link);
  const from = chosen && point(chosen, horizontal, flip),
    to = partner && point(partner, horizontal, flip);

  const [zoom, move] = useState({ k: 1, x: 0, y: 0 });
  const touch = useRef(new Map<number, number[]>());
  const drag = useRef(false),
    last = useRef(0);
  const clamp = (x: number, b: number) => Math.max(-b, Math.min(x, b));
  const reset = () => {
    move({ k: 1, x: 0, y: 0 });
    show([]);
  };
  const names = horizontal
    ? [
        [1, 3],
        [0, 2],
      ]
    : [
        [0, 1],
        [2, 3],
      ];
  const labels = (i: number) => (
    <div className="courtNames">
      {names[i].map((n) => {
        const id = flip ? 3 - n : n;
        return (
          <span key={id}>
            <i className={"dot t" + (id >> 1)} />
            {player(s, id)}
          </span>
        );
      })}
    </div>
  );
  const [d, a] = [s.defense * 10, 100 - s.attack * 10];
  const bounds = [0, d, a, 100, 200 - a, 200 - d, 200];
  return (
    <div
      className={
        "eventCourt " +
        (horizontal ? "wide" : "tall") +
        (live ? " expandedCourt" : "")
      }
    >
      {labels(0)}
      <div
        className="surface"
        onPointerDown={(e) => {
          if (link) {
            linking.down(e);
            return;
          }
          if (!touch.current.size) drag.current = false;
          touch.current.set(e.pointerId, [e.clientX, e.clientY]);
          if (touch.current.size > 1 || zoom.k > 1)
            e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (link) {
            linking.move(e);
            return;
          }
          const pts = touch.current,
            old = pts.get(e.pointerId);
          if (!old) return;
          const dx = e.clientX - old[0],
            dy = e.clientY - old[1];
          if (pts.size === 1 && zoom.k === 1) return;
          const other = [...pts].find(([id]) => id !== e.pointerId)?.[1];
          const ratio = other
            ? Math.hypot(e.clientX - other[0], e.clientY - other[1]) /
              Math.max(1, Math.hypot(old[0] - other[0], old[1] - other[1]))
            : 1;
          drag.current = true;
          pts.set(e.pointerId, [e.clientX, e.clientY]);
          const w = e.currentTarget.clientWidth,
            h = e.currentTarget.clientHeight;
          move((z) => {
            const k = Math.max(1, Math.min(4, z.k * ratio));
            return {
              k,
              x: clamp(z.x + dx, ((k - 1) * w) / 2),
              y: clamp(z.y + dy, ((k - 1) * h) / 2),
            };
          });
        }}
        onPointerCancel={(e) => {
          touch.current.delete(e.pointerId);
          linking.cancel();
        }}
        onPointerUp={(e) => {
          if (link && linking.up(e)) {
            show([]);
            return;
          }
          touch.current.delete(e.pointerId);
          if (drag.current) return;
          if (Date.now() - last.current < 300) {
            reset();
            last.current = 0;
            return;
          }
          last.current = Date.now();
          const r = e.currentTarget.firstElementChild!.getBoundingClientRect();
          const distance = (h: Hit) => {
            const [x, y] = point(h, horizontal, flip);
            return Math.hypot(
              r.left + (x * r.width) / 100 - e.clientX,
              r.top + (y * r.height) / 100 - e.clientY,
            );
          };
          const nearby = hits
            .filter((h) => distance(h) < 19)
            .sort((a, b) => distance(a) - distance(b));
          show(nearby);
          if (nearby[0]) inspect?.(nearby[0]);
        }}
      >
        <div
          className="plane"
          style={{
            transform:
              "translate(" +
              zoom.x +
              "px," +
              zoom.y +
              "px) scale(" +
              zoom.k +
              ")",
          }}
        >
          <svg
            viewBox={horizontal ? "0 0 200 100" : "0 0 100 200"}
            preserveAspectRatio="none"
          >
            <g
              transform={
                horizontal ? "translate(0 100) rotate(-90)" : undefined
              }
            >
              {bounds.slice(0, 6).map((b, j) => (
                <g key={j}>
                  <rect
                    width="100"
                    y={b}
                    height={bounds[j + 1] - b}
                    fill="white"
                    opacity={[0, 0.11, 0.21, 0.21, 0.11, 0][j]}
                  />
                  <text
                    x="50"
                    y={(b + bounds[j + 1]) / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#ffffffcf"
                    fontSize="2.6"
                    fontWeight="700"
                    letterSpacing=".35"
                  >
                    {zones[[2, 1, 0, 0, 1, 2][j]].toUpperCase()}
                  </text>
                </g>
              ))}
              <path
                d="M0 30H100M0 170H100M50 28V172"
                stroke="white"
                strokeWidth=".55"
              />
              <path
                d="M0 100H100"
                stroke="#00193488"
                strokeDasharray=".22 .48"
                strokeWidth="4"
              />
              <path d="M0 100H100" stroke="white" strokeWidth=".95" />
            </g>
          </svg>
          {(() => {
            const pairs = hits.flatMap((h) => {
              const mate =
                h.mate != null && h.id! < h.mate
                  ? hits.find((p) => p.id === h.mate)
                  : undefined;
              if (!mate) return [];
              if (chosen && (chosen.id === h.id || chosen.id === mate.id))
                return [];
              return [
                {
                  id: h.id!,
                  a: point(h, horizontal, flip),
                  b: point(mate, horizontal, flip),
                },
              ];
            });
            if (!pairs.length && !(from && to)) return null;
            return (
              <svg className="linkOverlay">
                {pairs.map(({ id, a, b }) => (
                  <line
                    key={id}
                    x1={a[0] + "%"}
                    y1={a[1] + "%"}
                    x2={b[0] + "%"}
                    y2={b[1] + "%"}
                    stroke="white"
                    strokeOpacity=".45"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                ))}
                {from && to && (
                  <line
                    x1={from[0] + "%"}
                    y1={from[1] + "%"}
                    x2={to[0] + "%"}
                    y2={to[1] + "%"}
                    stroke="white"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                )}
              </svg>
            );
          })()}
          {hits.map((h, i) => {
            const [left, top] = point(h, horizontal, flip);
            return (
              <i
                key={i}
                className={
                  "eventDot" +
                  (chosen && (chosen.id === h.id || chosen.mate === h.id)
                    ? " selectedDot"
                    : "")
                }
                style={{
                  background: dotColor(h),
                  left: left + "%",
                  top: top + "%",
                  transform:
                    "translate(-50%,-50%) scale(" + 1 / Math.sqrt(zoom.k) + ")",
                }}
              />
            );
          })}
        </div>
        {linking.overlay}
      </div>
      {labels(1)}
      {detail.length > 0 && (
        <div className="eventDetail">
          <button aria-label="Chiudi dettaglio" onClick={() => show([])}>
            <X size={19} />
          </button>
          {detail.map((h) => (
            <div key={h.id}>
              <Moment s={s} h={h} />
              {h.mate != null && h.id === chosen?.id && partner && (
                <>
                  <b>Scambio collegato</b>
                  <Moment s={s} h={partner} />
                  {link && (
                    <button
                      className="unlink"
                      onClick={() => {
                        link({ type: "unlink", from: h.id! });
                        show([]);
                      }}
                    >
                      Scollega eventi
                    </button>
                  )}
                </>
              )}
              {detail.length > 1 && h !== chosen && (
                <button
                  className="unlink"
                  onClick={() => {
                    show([h]);
                    inspect?.(h);
                  }}
                >
                  Isola evento
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
