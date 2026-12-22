import { useEffect, useState } from "react";
import {
  ChevronLeft,
  UsersRound,
  Timer,
  Maximize2,
  Minimize2,
  Check,
  Eye,
  X,
} from "lucide-react";
import {
  type State,
  type Hit,
  colors,
  teamLabels,
  player,
  zones,
  replay,
  isTieBreak,
} from "./model";
import { counts, series } from "./insights";
import { EventCourt } from "./EventCourt";
import { duration } from "./SetClock";

export type Selection = { ids: number[]; team: boolean };
function Time({ start, pausedAt, last }: ReturnType<typeof replay>) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="liveTime">
      <Timer size={18} />
      {duration(start === null ? (last ?? 0) : (pausedAt ?? now) - start)}
    </span>
  );
}
const tags = ["Vincenti", "Forzati", "Non forzati"];
function Trend({
  rows,
  kind,
}: {
  rows: ReturnType<typeof series>;
  kind: number;
}) {
  const data = rows.slice(-8),
    values = data.map((r) => counts(r.hits)),
    peak = Math.max(1, ...values.flat());
  const x = (i: number) =>
    data.length < 2 ? 150 : 28 + (248 * i) / (data.length - 1);
  const y = (v: number) => 80 - (v * 66) / peak;
  return (
    <div className="liveCard">
      <b>Eventi per game</b>
      {rows.length > 8 && <small> · ultimi 8</small>}
      <svg viewBox="0 0 300 114" width="100%" aria-label="Andamento per game">
        {[0, peak].map((v) => (
          <g key={v}>
            <text x="0" y={y(v) + 4}>
              {v}
            </text>
            <path
              d={"M20 " + y(v) + "h270"}
              stroke="currentColor"
              opacity=".2"
            />
          </g>
        ))}
        {data.map((r, i) => (
          <g key={i}>
            <text x={x(i)} y="98" textAnchor="middle">
              {r.label.split(" ")[1]}
            </text>
            <text x={x(i)} y="112" textAnchor="middle">
              {r.label.split(" ")[0]}
            </text>
            {r.hits.length ? (
              colors.map((c, j) =>
                kind !== -1 && j !== kind ? null : (
                  <g
                    key={j}
                    stroke={c}
                    fill={c}
                    transform={"translate(" + (j - 1) * 4 + " 0)"}
                  >
                    {!!data[i - 1]?.hits.length && (
                      <line
                        x1={x(i - 1)}
                        x2={x(i)}
                        y1={y(values[i - 1][j])}
                        y2={y(values[i][j])}
                        strokeWidth="2"
                      />
                    )}
                    <circle cx={x(i)} cy={y(values[i][j])} r="2.6" />
                  </g>
                ),
              )
            ) : (
              <text x={x(i)} y="60">
                –
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function Live({
  s,
  previous,
  save,
  close,
}: {
  s: State;
  previous?: Selection;
  save: (v: Selection) => void;
  close: () => void;
}) {
  const state = replay(s),
    { hits, score, sets, flipped, change, segments, over } = state;
  const teams = teamLabels(s),
    order = flipped ? [1, 0] : [0, 1];
  const [ids, select] = useState(
    previous?.ids ??
      [0, 1, 2, 3].filter(
        (i) => s.observedTeam < 0 || i >> 1 === s.observedTeam,
      ),
  );
  const [team, group] = useState(previous?.team ?? true);
  const valid =
    ids.length === 4 || (ids.length === 2 && ids[0] >> 1 === ids[1] >> 1);
  const [choosing, choose] = useState(true),
    [period, when] = useState(-1),
    [kind, outcome] = useState(-1),
    [zone, area] = useState(-1),
    [big, expand] = useState(false);
  const paired = valid && team;
  const base = hits.filter(
    (h) => ids.includes(h.p) && (zone < 0 || zone === h.z),
  );
  const all = series(s, hits, "Game");
  const recent = new Set(all.slice(-3).flatMap((r) => r.hits));
  const pool = base.filter(
    (h) =>
      period === -1 ||
      (period === -2
        ? recent.has(h)
        : period === -3
          ? h.change === change
          : h.set === period),
  );
  const filter = (h: Hit) => kind < 0 || kind === h.c;
  const visible = pool.filter(filter);
  const selected = new Set(visible);
  const rows = all
    .filter(
      (r) =>
        period === -1 ||
        period === -2 ||
        (period === -3
          ? r.hits.some((h) => h.change === change)
          : r.label.startsWith("S" + (period + 1) + " ")),
    )
    .map((r) => ({ ...r, hits: r.hits.filter((h) => selected.has(h)) }));
  const groups = order.flatMap((t) =>
    paired
      ? ids.includes(t * 2)
        ? [t]
        : []
      : [2 * t, 2 * t + 1].filter((i) => ids.includes(i)),
  );
  const candidates = ids.flatMap((p) =>
    zones.flatMap((z, i) =>
      [2, 1, 0].map((c) => {
        const a = visible.filter((h) => h.p === p && h.c === c);
        return {
          p,
          z,
          c,
          total: a.length,
          n: a.filter((h) => h.z === i).length,
        };
      }),
    ),
  );
  const best = candidates.sort((a, b) => b.n - a.n)[0];
  const chooser = (
    <div className="liveChoice">
      <div className="liveRow">
        <h2>Report Live</h2>
        <button aria-label="Chiudi" onClick={close}>
          <X />
        </button>
      </div>
      <p>Chi vuoi includere nel report?</p>
      {order.map((t) => (
        <section key={t}>
          <b>
            <i className={"dot t" + t} />
            {teams[t]}
          </b>
          <div>
            {[2 * t, 2 * t + 1].map((i) => (
              <button
                key={i}
                aria-pressed={ids.includes(i)}
                onClick={() =>
                  select(
                    ids.includes(i) ? ids.filter((n) => n !== i) : [...ids, i],
                  )
                }
              >
                {player(s, i)}
                {ids.includes(i) && <Check size={18} />}
              </button>
            ))}
          </div>
        </section>
      ))}
      <small>Tipo di analisi</small>
      <div className="liveSegments">
        <button aria-pressed={!paired} onClick={() => group(false)}>
          Personale
        </button>
        <button
          disabled={!valid}
          aria-pressed={paired}
          onClick={() => group(true)}
        >
          Di squadra
        </button>
      </div>
      {!valid && (
        <p>Per l’analisi di squadra seleziona una o due coppie complete.</p>
      )}
      <button
        className="primary"
        disabled={!ids.length}
        onClick={() => {
          save({ ids, team: paired });
          choose(false);
        }}
      >
        Genera Report Live
      </button>
    </div>
  );
  if (choosing) return chooser;
  const legend = (
    <div className="liveLegend">
      {["Tutti", ...tags].map((n, i) => (
        <button
          key={n}
          aria-pressed={kind === i - 1}
          onClick={() => outcome(i - 1)}
        >
          {i > 0 && <i className="dot" style={{ background: colors[i - 1] }} />}
          {n}{" "}
          <b>{i ? pool.filter((h) => h.c === i - 1).length : pool.length}</b>
        </button>
      ))}
    </div>
  );
  return (
    <div
      className={
        "livePage " +
        (big ? "zoomed " : "") +
        (s.orientation ? "wideLive" : "tallLive")
      }
    >
      <div className="liveTop liveRow">
        <div>
          <button aria-label="Torna al campo" onClick={close}>
            <ChevronLeft />
          </button>
          <h2>Report Live</h2>
          <i />
        </div>
        <div>
          <Time {...state} />
          <button onClick={() => choose(true)}>
            <UsersRound size={20} /> Giocatori · {ids.length}
          </button>
        </div>
      </div>
      <div className="liveLayout">
        <div className="liveScore">
          <b>
            <i className={"dot t" + order[0]} />
            {teams[order[0]]}
          </b>
          <strong>{score[order[0]]}</strong>
          <small>Set {sets.length + Number(!over)}</small>
          <strong>{score[order[1]]}</strong>
          <b>
            {teams[order[1]]} <i className={"dot t" + order[1]} />
          </b>
        </div>
        <div className="liveBoard">
          <div className="liveRow">
            <div className="liveSegments">
              {[
                [-1, "Partita"] as const,
                ...Array.from(
                  { length: sets.length + Number(!over) },
                  (_, i) => [i, "Set " + (i + 1)] as const,
                ),
                [
                  -2,
                  isTieBreak(s.fmt) ? "Ultimi 3 punti" : "Ultimi 3 game",
                ] as const,
                [-3, "Dal cambio"] as const,
              ].map(([i, n]) => (
                <button
                  key={i}
                  aria-pressed={period === i}
                  onClick={() => when(i)}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              aria-label={big ? "Riduci campo" : "Ingrandisci campo"}
              onClick={() => expand(!big)}
            >
              {big ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
          <EventCourt
            key={[zone, kind, period].join()}
            s={s}
            hits={visible}
            flip={flipped}
            live
          />
          <div className="bottomLegend">{legend}</div>
        </div>
        <div className="liveSide">
          <div className="sideLegend">{legend}</div>
          <div className="liveRow">
            <h2>{paired ? "Squadre" : "Giocatori"}</h2>
            <select
              aria-label="Zona del report"
              value={zone}
              onChange={(e) => area(+e.target.value)}
            >
              <option value="-1">Tutte le zone</option>
              {zones.map((n, i) => (
                <option key={i} value={i}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          {groups.map((t) => {
            const belongs = (h: Hit) => (paired ? h.p >> 1 : h.p) === t;
            const a = visible.filter(belongs);
            return (
              <section className="liveCard" key={t}>
                <div className="liveRow">
                  <h2>
                    <i className={"dot t" + (paired ? t : t >> 1)} />
                    {paired ? teams[t] : player(s, t)}
                  </h2>
                  <span>{a.length} eventi</span>
                </div>
                {zones.map((n, i) => {
                  const values = counts(a.filter((h) => h.z === i));
                  return (
                    <div key={n} className="liveBar">
                      {n}
                      <div>
                        {values.map(
                          (v, j) =>
                            v > 0 && (
                              <i
                                key={j}
                                style={{ flex: v, background: colors[j] }}
                              />
                            ),
                        )}
                      </div>
                      {values.map((v, j) => (
                        <b key={j} style={{ color: colors[j] }}>
                          {v}
                        </b>
                      ))}
                    </div>
                  );
                })}
                {paired && (
                  <details className="pairDetails">
                    <summary className="livePeople">
                      {[t * 2, t * 2 + 1].map((i) => (
                        <span key={i}>
                          {player(s, i)}{" "}
                          <b>{a.filter((h) => h.p === i).length}</b>
                        </span>
                      ))}
                    </summary>
                    {[2 * t, 2 * t + 1].map((i) => {
                      const list = a.filter((h) => h.p === i);
                      return (
                        <div key={i}>
                          <strong>{player(s, i)}</strong>
                          {zones.map((z, j) => (
                            <div className="liveRow" key={z}>
                              {z}
                              <span>
                                {counts(list.filter((h) => h.z === j)).map(
                                  (v, c) => (
                                    <b
                                      key={c}
                                      style={{ color: colors[c] }}
                                      aria-label={tags[c] + " " + v}
                                    >
                                      {v}
                                    </b>
                                  ),
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </details>
                )}
                {period === -3 && change > 0 && (
                  <div className="comparison">
                    <small>Prima e dopo il cambio</small>
                    {[change - 1, change].map((k, i) => {
                      const list = base.filter(
                        (h) => belongs(h) && h.change === k && filter(h),
                      );
                      return (
                        <p key={i}>
                          {i ? "Dopo" : "Prima"} · {list.length} eventi ·{" "}
                          {segments[k].games[paired ? t : t >> 1]}{" "}
                          {isTieBreak(s.fmt) ? "punti" : "game"} vinti
                          <br />
                          {counts(list).map((v, c) => (
                            <span key={c}>
                              <i
                                className="dot"
                                style={{ background: colors[c] }}
                              />
                              {v}{" "}
                            </span>
                          ))}
                        </p>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
          <div className="liveTip">
            <b>
              <Eye size={18} /> Osservazione
            </b>
            {best?.n
              ? player(s, best.p) +
                " · " +
                best.n +
                " su " +
                best.total +
                " " +
                ["vincenti", "errori forzati", "errori non forzati"][best.c] +
                " in " +
                best.z.toLowerCase() +
                "."
              : "Nessun evento per questa selezione."}
          </div>
          <Trend rows={period === -2 ? rows.slice(-3) : rows} kind={kind} />
        </div>
      </div>
    </div>
  );
}
