import { useLinkDrag } from "./Links";
import { dotColor } from "./model";
import { ShotPicker } from "./ShotPicker";
import { Insights } from "./PlayerCards";
import { BackupPanel, saveActivity } from "./Backup";
import { SetClock } from "./SetClock";
import { version } from "../package.json";
import { useDevice } from "./device";
import { analyze } from "./analysis";
import React, { useLayoutEffect, useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import Dexie from "dexie";
import {
  Star,
  Scan,
  Settings,
  FileText,
  Undo2,
  RefreshCw,
  X,
  Plus,
  Minus,
  Trash2,
  Flag,
  ChevronDown,
  Download,
  Play,
} from "lucide-react";
import {
  sections,
  zones,
  formats,
  rules,
  colors,
  teamLabels,
  defaultTeams,
  initial,
  replay,
  reportPlayers,
  player,
  type State,
  type Hit,
  type Action,
} from "./model";
import "./style.css";
import "./live.css";
import { Live, type Selection } from "./Live";
import { EventCourt } from "./EventCourt";
import { loadSession, isTieBreak, service, defaultShot } from "./model";
const release = version.endsWith("-beta")
  ? "Beta " + version.split(".").slice(0, 2).join(".")
  : version;
const db = new Dexie("PadelCoachManager");
db.version(1).stores({ session: "id" });
// Recover the latest action if a reload interrupted the IndexedDB transaction.
const pendingKey = "padel.pending-session";
function restorePending(): State | undefined {
  try {
    return (
      JSON.parse(sessionStorage.getItem(pendingKey) || "null") || undefined
    );
  } catch {
    return undefined;
  }
}
const root = createRoot(document.getElementById("root")!);
db.table("session")
  .get(1)
  .then((row) =>
    root.render(<App start={loadSession(restorePending() ?? row?.data)} />),
  )
  .catch(() =>
    root.render(
      <p>
        Impossibile aprire il salvataggio locale. Verifica lo spazio e i
        permessi del browser, poi ricarica.
      </p>,
    ),
  );
const terrains = ["Blu", "Verde", "Terra"];
const options = (a: string[]) =>
  a.map((v, i) => (
    <option key={v} value={i}>
      {v}
    </option>
  ));
function App({ start }: { start: State }) {
  const [s, set] = useState(start),
    [modal, open] = useState(""),
    [note, tell] = useState(""),
    [error, fail] = useState(false);
  const [important, arm] = useState(false);
  const [pending, pick] = useState<Hit>(),
    [custom, write] = useState("");
  const [who, filter] = useState(-1),
    [period, subset] = useState(-1),
    [kind, outcome] = useState(-1),
    [shot, choose] = useState("");
  const dlg = useRef<HTMLDialogElement>(null),
    timer = useRef(0),
    hold = useRef(0),
    held = useRef(false);
  const {
    games,
    score,
    sets,
    flipped,
    hits,
    over,
    start: startedAt,
    pausedAt,
    stopped,
    last,
  } = replay(s);
  const [focus, setFocus] = useState(false),
    [editing, edit] = useState(-1),
    [tab, setTab] = useState("Partita");
  const [key, setKey] = useState(""),
    [busy, setBusy] = useState(false),
    [message, notify] = useState("");
  const [cutoff, stopAt] = useState(0);
  const anchor = useRef({ x: 0, y: 0 });

  const [writing, setWriting] = useState(false);
  const device = useDevice(
    (s.awake || focus) && !over && !stopped,
    error || busy || writing || (!!modal && modal !== "settings"),
  );

  const count = focus ? 3 : [Infinity, 3, 5, s.lastN, 0][s.visibleMode];
  const radius = [1.15, 1.65, 2.4][s.dotSize];
  const markers = hits
    .map((h, index) => ({ h, index }))
    .filter(
      ({ h }) =>
        h.set === sets.length - Number(over) &&
        (s.observedTeam < 0 || Math.floor(h.p / 2) === s.observedTeam),
    );
  const visible = count ? markers.slice(-count) : [];
  const horizontal = s.orientation === 1;
  const ids = reportPlayers(s, hits);
  const update = (patch: Partial<State>) => {
    if (
      patch.actions &&
      (!patch.actions.length || patch.actions.at(-1)?.type === "stop")
    )
      arm(false);
    set((old) => ({ ...old, ...patch }));
  };
  useLayoutEffect(() => {
    let current = true;
    const clear = () => {
      try {
        sessionStorage.removeItem(pendingKey);
      } catch {}
    };
    const backup = () => {
      try {
        sessionStorage.setItem(pendingKey, JSON.stringify(s));
      } catch {
        clear();
      }
    };
    window.addEventListener("pagehide", backup);
    db.table("session")
      .put({ id: 1, data: s })
      .then(() => {
        if (current) {
          window.removeEventListener("pagehide", backup);
          clear();
          fail(false);
        }
      })
      .catch(() => {
        if (current) fail(true);
      });
    return () => {
      current = false;
      window.removeEventListener("pagehide", backup);
    };
  }, [s]);
  useEffect(() => {
    if (modal) {
      dlg.current?.showModal();
      dlg.current?.scrollTo(0, 0);
    } else dlg.current?.close();
    return () => clearTimeout(hold.current);
  }, [modal]);
  useLayoutEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (modal !== "light") {
      d.style.removeProperty("left");
      d.style.removeProperty("top");
      return;
    }
    const place = () => {
      if (!d.open) return;
      const { x, y } = anchor.current,
        w = d.offsetWidth,
        h = d.offsetHeight;
      d.style.left =
        Math.max(6, Math.min(innerWidth - w - 6, x - w / 2)) + "px";
      d.style.top =
        Math.max(
          6,
          Math.min(innerHeight - h - 6, y > h + 20 ? y - h - 14 : y + 14),
        ) + "px";
    };
    const observer = new ResizeObserver(place);
    observer.observe(d);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [modal]);
  function toast(t: string) {
    tell(t);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => tell(""), 1700);
  }
  function add(a: Action) {
    if (["game", "set", "stop", "hit", "subtract"].includes(a.type)) arm(false);
    update({ actions: [...s.actions, a] });
    open("");
  }
  function linkAction(a: Action) {
    update({ actions: [...s.actions, a] });
    if (s.haptic) navigator.vibrate?.(22);
    toast(a.type === "link" ? "Eventi collegati" : "Eventi scollegati");
  }
  const linking = useLinkDrag(
    visible.map((m) => m.h),
    horizontal,
    flipped,
    pausedAt === null ? linkAction : undefined,
  );
  function record(c: number, name = "", killer = !!pending?.killer) {
    const { x, y, p, z, game, set, elapsed } = pending!;
    const hit = {
      x,
      y,
      p,
      z,
      game,
      set,
      elapsed,
      c,
      shot: name,
      killer,
      important: editing < 0 ? important : pending?.important,
    };
    add(
      editing < 0
        ? { type: "hit", hit }
        : { type: "edit", index: editing, hit },
    );
    if (s.haptic) navigator.vibrate?.(22);
    toast(player(s, pending!.p) + " · " + (name || "Evento registrato"));
  }
  function confirmStop(report: boolean) {
    stopAt(Date.now());
    notify("");
    open(report ? "beforeReport" : "stop");
  }
  async function finish(save: boolean) {
    const actions: Action[] =
      over || stopped
        ? s.actions
        : [...s.actions, { type: "stop", at: cutoff }];
    if (save) {
      setBusy(true);
      try {
        toast(await saveActivity({ ...s, actions }, "pick"));
      } catch (e) {
        notify(
          e instanceof Error && e.name === "AbortError"
            ? "Salvataggio annullato."
            : "Salvataggio non riuscito. Riprova.",
        );
        return;
      } finally {
        setBusy(false);
      }
    }
    update({ actions });
    notify("");
    open(modal === "beforeReport" ? "report" : "");
  }
  function tap(e: React.MouseEvent<HTMLButtonElement>) {
    if (pausedAt !== null) {
      toast(stopped ? "Premi Riprendi per annotare" : "Cronometro in pausa");
      return;
    }
    const b = e.currentTarget.getBoundingClientRect();
    const u = (e.clientX - b.left) / b.width,
      v = (e.clientY - b.top) / b.height,
      x = 10 * (horizontal ? 1 - v : u),
      y = 20 * (horizontal ? u : v),
      d = Math.abs(10 - y);
    anchor.current = { x: e.clientX, y: e.clientY };
    const px = flipped ? 10 - x : x,
      py = flipped ? 20 - y : y;
    const team = Number(y >= 10) ^ Number(flipped);
    if (s.observedTeam >= 0 && team !== s.observedTeam) return;
    const scale = (horizontal ? b.height : b.width) / 10;
    const near = visible
      .map((m) => ({ ...m, d: Math.hypot(m.h.x - px, m.h.y - py) * scale }))
      .reverse()
      .sort((a, b) => a.d - b.d)[0];
    if (near && near.d <= Math.max(12, radius * scale * 0.13)) {
      edit(near.index);
      pick(near.h);
      open("light");
      return;
    }
    if (over) {
      toast("Partita conclusa");
      return;
    }
    edit(-1);
    const p = team * 2 + (Number(x >= 5) ^ Number(flipped));
    pick({
      p,
      x: flipped ? 10 - x : x,
      y: flipped ? 20 - y : y,
      z: d < s.attack ? 0 : d > 10 - s.defense ? 2 : 1,
      set: sets.length,
      elapsed:
        startedAt === null
          ? undefined
          : Math.max(0, (pausedAt ?? Date.now()) - startedAt),
      game: games[0] + games[1],
      c: 0,
      shot: "",
    });
    open("light");
  }
  const available = s.shots.filter((v) => v.on[pending?.z || 0]);
  const selected = hits.filter(
    (h) =>
      (who < 0 || who === h.p) &&
      (period < 0 || period === h.set) &&
      (kind < 0 || kind === h.c) &&
      (!shot || h.shot === shot),
  );
  const [teamIndex, chooseTeam] = useState(0);
  const teams = teamLabels(s);
  const short = isTieBreak(s.fmt);
  const order = flipped ? [1, 0] : [0, 1];
  const [lastSelection, remember] = useState<Selection>();
  const locked = s.actions.some((a) =>
    ["hit", "start", "game", "set"].includes(a.type),
  );
  const totalSets = s.fmt === 6 ? sets.length + 1 : s.fmt ? 1 : 3;
  function adjustScore(team: number, subtract = false) {
    if (over || pausedAt !== null || (subtract && !games[team])) return;
    add(subtract ? { type: "subtract", team } : { type: "game", team });
    if (s.haptic) navigator.vibrate?.(22);
  }
  const title: Record<string, string> = {
    rename: "Nomi delle squadre",
    stop: "Interrompi attività",
    beforeReport: "Report partita",
    settings: "Impostazioni",
    game: short ? "Chi ha vinto il punto?" : "Chi ha vinto il game?",
    set: "Chiudi set",
    reset: "Nuova partita",
    report: "Report partita",
    insights: "Scheda giocatore",
    shots: "Scegli il colpo",
    light: pending
      ? (editing >= 0 ? "Modifica · " : "") + player(s, pending.p)
      : "",
  };
  function label(i: number) {
    const id = flipped ? 3 - i : i;
    return (
      <label className={"name pos" + i} key={i}>
        <small>
          <i className={"dot t" + Math.floor(id / 2)} />
          {teams[Math.floor(id / 2)]}
        </small>
        <input
          readOnly={focus}
          maxLength={44}
          aria-label={"Nome " + (id + 1)}
          placeholder={player({ ...s, names: initial.names }, id)}
          value={s.names[id]}
          onChange={(e) =>
            update({
              names: s.names.map((n, j) => (j === id ? e.target.value : n)),
            })
          }
        />
      </label>
    );
  }
  function setting(
    text: string,
    key:
      | "fmt"
      | "rule"
      | "theme"
      | "terrain"
      | "orientation"
      | "dotSize"
      | "visibleMode",
    values: string[],
    disabled = false,
  ) {
    return (
      <label className="row">
        {text}
        <select
          disabled={disabled}
          value={s[key]}
          onChange={(e) => update({ [key]: +e.target.value })}
        >
          {options(values)}
        </select>
      </label>
    );
  }
  return (
    <main
      onFocus={(e) => {
        if (e.target.matches("input,textarea")) setWriting(true);
      }}
      onBlur={() => setWriting(false)}
      className={
        ["auto", "day", "night"][s.theme] +
        " turf" +
        s.terrain +
        (focus ? " focus" : "")
      }
    >
      <header>
        <span className="brand" role="img" aria-label="Padel Coach Live" />
        <small className="release">{release}</small>
        <SetClock
          start={startedAt}
          pausedAt={
            pausedAt ??
            (["stop", "beforeReport"].includes(modal) ? cutoff : null)
          }
          stopped={stopped}
          onPause={() =>
            add({
              type: pausedAt === null ? "pause" : "resume",
              at: Date.now(),
            })
          }
          onStop={() => confirmStop(false)}
          last={last}
          over={over}
          onStart={() => add({ type: "start", at: Date.now() })}
        />
        <button
          className="focusToggle"
          aria-pressed={focus}
          aria-label={focus ? "Esci da Focus" : "Focus"}
          onClick={() => {
            setFocus(!focus);
            if (
              !focus &&
              document.fullscreenEnabled &&
              !document.fullscreenElement
            )
              document.documentElement.requestFullscreen().catch(() => {});
            if (focus && document.fullscreenElement)
              document.exitFullscreen().catch(() => {});
          }}
        >
          <Scan size={19} />
          {focus ? "Esci" : "Focus"}
        </button>
        {!focus && (
          <button aria-label="Impostazioni" onClick={() => open("settings")}>
            <Settings />
            {device.ready && <i className="dot t0" />}
          </button>
        )}
      </header>
      <section className="score">
        {order.map((t, position) => (
          <div key={t} className={"team team" + position}>
            <div className="scoreAdjust">
              <button
                disabled={over || pausedAt !== null}
                aria-label={
                  "Aggiungi " + (short ? "punto" : "game") + " a " + teams[t]
                }
                onClick={() => adjustScore(t)}
              >
                <Plus />
              </button>
              <button
                disabled={over || pausedAt !== null || !games[t]}
                aria-label={
                  "Sottrai " + (short ? "punto" : "game") + " a " + teams[t]
                }
                onClick={() => adjustScore(t, true)}
              >
                <Minus />
              </button>
            </div>
            <strong>{score[t]}</strong>
            <button
              type="button"
              className="teamLabel"
              aria-label={"Modifica squadra " + teams[t]}
              onClick={() => {
                chooseTeam(t);
                open("rename");
              }}
            >
              <i className={"dot t" + t} />
              <b>{teams[t]}</b>
            </button>
          </div>
        ))}
        <div className="sets">
          {Array.from(
            { length: Math.min(3, totalSets) },
            (_, i) => totalSets - Math.min(3, totalSets) + i,
          ).map((j) => (
            <div key={j} className={j === sets.length ? "active" : ""}>
              <small>{short ? "Punti" : "Set " + (j + 1)}</small>
              <b>
                {sets[j]
                  ? order.map((t) => sets[j][t]).join(" – ")
                  : j === sets.length
                    ? "In corso"
                    : "–"}
              </b>
            </div>
          ))}
        </div>
      </section>
      <button
        className="importantPoint"
        aria-pressed={important}
        disabled={over || pausedAt !== null}
        onClick={() => arm(!important)}
      >
        <Star size={14} fill={important ? "currentColor" : "none"} />
        Punto importante
      </button>
      <div className="stage">
        <div className={horizontal ? "wrap horizontal" : "wrap"}>
          <button
            className="court"
            aria-label="Campo"
            onPointerDown={linking.down}
            onPointerMove={linking.move}
            onPointerUp={linking.up}
            onPointerCancel={linking.cancel}
            onClick={(e) => {
              if (!linking.blocked.current) tap(e);
            }}
          >
            <svg
              viewBox={horizontal ? "0 0 200 100" : "0 0 100 200"}
              preserveAspectRatio="none"
            >
              <defs>
                <filter id="grain">
                  <feTurbulence
                    baseFrequency="1.8"
                    numOctaves="3"
                    stitchTiles="stitch"
                  />
                </filter>
                <pattern
                  id="mesh"
                  width="1"
                  height="1"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M0 1V0H1"
                    stroke="#001934"
                    strokeWidth=".24"
                    fill="none"
                  />
                </pattern>
              </defs>
              <g
                transform={
                  horizontal ? "translate(0 100) rotate(-90)" : undefined
                }
              >
                {[0, 1].map((side) => {
                  const limits = [0, s.defense, 10 - s.attack, 10];
                  return (
                    <g key={side}>
                      {[0, 1, 2].map((j) => {
                        const h = (limits[j + 1] - limits[j]) * 10,
                          y = side ? 200 - limits[j + 1] * 10 : limits[j] * 10;
                        return (
                          <g key={j}>
                            <rect
                              width="100"
                              y={y}
                              height={h}
                              fill="white"
                              opacity={j * 0.095}
                            />
                            <text
                              transform={
                                horizontal && h >= 25
                                  ? `translate(7 0) rotate(90 50 ${y + h / 2})`
                                  : undefined
                              }
                              x="50"
                              y={y + h / 2 + 1}
                              textAnchor="middle"
                            >
                              {zones[2 - j].toUpperCase()}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
                <rect
                  width="100"
                  height="200"
                  filter="url(#grain)"
                  opacity=".15"
                />
                <path
                  d="M0 30.5H100M0 169.5H100M50 28.5V98M50 102V171.5"
                  stroke="white"
                  strokeOpacity=".87"
                  strokeWidth=".65"
                />
                <rect y="98.25" height="3.5" width="100" fill="url(#mesh)" />
                <path d="M0 98.25H100" stroke="white" strokeWidth="1" />
                {s.observedTeam >= 0 && (
                  <g
                    transform={`translate(0 ${s.observedTeam === Number(flipped) ? 100 : 0})`}
                  >
                    <rect
                      width="100"
                      height="100"
                      fill="#081e39"
                      opacity=".52"
                    />
                    <g transform={horizontal ? "rotate(90 50 50)" : undefined}>
                      <rect
                        x="21"
                        y="46"
                        width="58"
                        height="8"
                        rx="4"
                        fill="#10243c"
                      />
                      <text
                        x="50"
                        y="51"
                        textAnchor="middle"
                        style={{
                          fill: "white",
                          opacity: 1,
                          stroke: "none",
                          letterSpacing: ".2px",
                          fontSize: "3px",
                        }}
                      >
                        Non in osservazione
                      </text>
                    </g>
                  </g>
                )}
                <g
                  className="markers"
                  transform={flipped ? "rotate(180 50 100)" : undefined}
                >
                  {visible.map(({ h }) => {
                    const partner =
                      h.mate != null && h.id! < h.mate
                        ? visible.find((m) => m.h.id === h.mate)?.h
                        : undefined;
                    return (
                      partner && (
                        <line
                          key={"link-" + h.id}
                          x1={h.x * 10}
                          y1={h.y * 10}
                          x2={partner.x * 10}
                          y2={partner.y * 10}
                          stroke="white"
                          strokeOpacity=".55"
                          strokeWidth=".38"
                          strokeDasharray="1.4 1.2"
                        />
                      )
                    );
                  })}
                  {visible.map(({ h, index: i }) => (
                    <circle
                      key={i}
                      cx={h.x * 10}
                      cy={h.y * 10}
                      r={radius * (h.c === 2 ? 1.25 : 1)}
                      stroke="white"
                      strokeWidth=".38"
                      fill={dotColor(h)}
                    />
                  ))}
                </g>
              </g>
            </svg>
            {linking.overlay}
          </button>
          {[0, 1, 2, 3].map(label)}
          <button
            className="swap"
            disabled={over || pausedAt !== null}
            aria-label="Cambio campo"
            onClick={() => {
              add({ type: "swap" });
              toast("Cambio campo");
            }}
          >
            <RefreshCw style={{ transform: flipped ? "rotate(180deg)" : "" }} />
          </button>
        </div>
        {note && <output>{note}</output>}
      </div>
      <div className="mode">
        <button onClick={() => open("settings")}>
          {over
            ? "Partita conclusa"
            : stopped
              ? "Attività interrotta"
              : pausedAt !== null
                ? "In pausa"
                : formats[s.fmt]}{" "}
          · {hits.length} eventi <ChevronDown size={14} />
        </button>
        <button className="quick" onClick={() => open("insights")}>
          Scheda
        </button>
        <button className="quick liveTrigger" onClick={() => open("live")}>
          Report Live
        </button>
      </div>
      <footer>
        <button
          disabled={!s.actions.length}
          onClick={() => {
            update({ actions: s.actions.slice(0, -1) });
            toast("Ultima azione annullata");
          }}
        >
          <Undo2 />
          Annulla
        </button>
        {startedAt === null && !over && !stopped && (
          <button
            className="startSet"
            aria-label={last === null ? "Avvia set" : "Avvia prossimo set"}
            onClick={() => add({ type: "start", at: Date.now() })}
          >
            <Play size={16} fill="currentColor" />
            <span>{last === null ? "Avvia set" : "Avvia prossimo set"}</span>
          </button>
        )}
        {over || stopped ? (
          <button className="primary" onClick={() => open("reset")}>
            <Plus />
            Nuova partita
          </button>
        ) : (
          <>
            <button
              disabled={pausedAt !== null}
              className="primary"
              onClick={() => open("game")}
            >
              <Plus />
              {short ? "Punto" : "Game"}
            </button>
            <button onClick={() => open("set")}>
              <Flag />
              {short ? "Fine" : "Fine set"}
            </button>
          </>
        )}
        <button
          onClick={() => {
            filter(-1);
            subset(-1);
            outcome(-1);
            choose("");
            notify("");
            confirmStop(true);
          }}
        >
          <FileText />
          Report PDF
        </button>
      </footer>
      {error && (
        <aside>
          Salvataggio locale non riuscito. Esporta il PDF prima di uscire.
        </aside>
      )}
      <dialog
        ref={dlg}
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else open("");
        }}
        onClick={(e) => {
          if (!busy && e.target === dlg.current) open("");
        }}
        className={modal}
      >
        <article>
          {modal === "live" ? (
            <Live
              s={s}
              linkAction={linkAction}
              previous={lastSelection}
              save={remember}
              close={() => open("")}
            />
          ) : (
            <div className="top">
              <h2>{title[modal]}</h2>
              <button
                disabled={busy}
                aria-label="Chiudi"
                onClick={() => open("")}
              >
                <X />
              </button>
            </div>
          )}
          {["stop", "beforeReport"].includes(modal) && (
            <>
              <p className="stopQuestion">
                Vuoi interrompere il rilevamento e salvare l'attività?
              </p>
              <p>
                Il file della partita può essere ripristinato. La sessione resta
                disponibile sul dispositivo anche senza esportazione.
              </p>
              {message && <p role="status">{message}</p>}
              <div className="stopChoices">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => finish(true)}
                >
                  Sì, salva
                </button>
                <button disabled={busy} onClick={() => finish(false)}>
                  No, non salvare
                </button>
              </div>
            </>
          )}
          {modal === "light" && pending && (
            <>
              <small>{zones[pending.z]}</small>
              {editing >= 0 && (
                <>
                  <button className="row" onClick={() => open("shots")}>
                    <i
                      className="dot"
                      style={{ background: colors[pending.c] }}
                    />
                    {pending.killer
                      ? "Killer Point · "
                      : pending.important
                        ? "Punto importante · "
                        : ""}
                    {pending.shot || "Scegli colpo"}
                    <ChevronDown size={16} />
                  </button>
                  <button
                    className="row danger"
                    onClick={() => {
                      add({ type: "remove", index: editing });
                      toast("Evento annullato");
                    }}
                  >
                    <Undo2 />
                    Annulla evento
                  </button>
                  {pending.mate != null && (
                    <button
                      className="row"
                      onClick={() => {
                        linkAction({ type: "unlink", from: pending.id! });
                        open("");
                      }}
                    >
                      Scollega ·{" "}
                      {player(s, hits.find((h) => h.id === pending.mate)!.p)}
                    </button>
                  )}
                  {!over && (
                    <button
                      className="row"
                      onClick={() => {
                        edit(-1);
                        pick({
                          ...pending,
                          killer: false,
                          mate: undefined,
                          id: undefined,
                          shot: "",
                          elapsed:
                            startedAt === null
                              ? undefined
                              : Math.max(
                                  0,
                                  (pausedAt ?? Date.now()) - startedAt,
                                ),
                          game: games[0] + games[1],
                        });
                      }}
                    >
                      Nuovo evento qui <Plus />
                    </button>
                  )}
                </>
              )}
              <div className="lights">
                {colors.map((color, c) => (
                  <button
                    key={c}
                    aria-label={["Verde", "Giallo", "Rosso"][c]}
                    style={{ background: color }}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      held.current = false;
                      hold.current = window.setTimeout(() => {
                        {
                          held.current = true;
                          pick({ ...pending, c });
                          open("shots");
                        }
                      }, 380);
                    }}
                    onPointerCancel={() => clearTimeout(hold.current)}
                    onPointerUp={() => clearTimeout(hold.current)}
                    onPointerLeave={() => clearTimeout(hold.current)}
                    onContextMenu={(e) => e.preventDefault()}
                    onClick={() => {
                      if (!held.current)
                        record(c, editing >= 0 ? pending.shot : "");
                    }}
                  />
                ))}
              </div>
              <p>
                {editing >= 0
                  ? "Tocca per cambiare colore."
                  : "Tocca per registrare."}
                Tieni premuto per scegliere il colpo.
              </p>
            </>
          )}
          {modal === "shots" && pending && (
            <>
              <div className="shotContext">
                <i className="dot" style={{ background: colors[pending.c] }} />
                {player(s, pending.p)} · {zones[pending.z]}
              </div>
              <ShotPicker
                names={available
                  .map((v) => v.n)
                  .sort((a, b) => a.localeCompare(b, "it"))}
                all={s.shots
                  .filter((v) => !service(v.n) || pending.z === 2)
                  .map((v) => v.n)}
                killer={pending.killer}
                previous={pending.shot}
                confirm={(shot, killer) => record(pending.c, shot, killer)}
              />
            </>
          )}
          {modal === "rename" && (
            <form
              className="teamForm"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                update({
                  teamNames: defaultTeams.map((n) =>
                    String(data.get(n) ?? "").trim(),
                  ),
                });
                open("");
              }}
            >
              {defaultTeams.map((n, i) => (
                <label className="row" key={n}>
                  <i className={"dot t" + i} />
                  {n}
                  <input
                    name={n}
                    autoFocus={teamIndex === i}
                    defaultValue={s.teamNames[i]}
                    maxLength={20}
                    placeholder={n}
                    onFocus={(e) => e.target.select()}
                  />
                </label>
              ))}
              <p>Lascia vuoto un campo per ripristinare il nome originale.</p>
              <button type="submit" className="primary">
                Salva nomi
              </button>
            </form>
          )}
          {modal === "game" &&
            order.map((t) => (
              <button key={t} className="row" onClick={() => adjustScore(t)}>
                <i className={"dot t" + t} />
                {teams[t]}
                <b>
                  {order.map((i) => games[i] + Number(i === t)).join(" – ")}
                </b>
              </button>
            ))}
          {modal === "set" && (
            <>
              <h2>
                {teams[order[0]]} {games[order[0]]} – {games[order[1]]}{" "}
                {teams[order[1]]}
              </h2>
              {games[0] === games[1] && (
                <p>Parità. Nessuna vittoria assegnata.</p>
              )}
              <button
                className="primary"
                onClick={() => add({ type: "set", at: Date.now() })}
              >
                Conferma risultato
              </button>
            </>
          )}
          {modal === "reset" && (
            <>
              <p>
                La sessione attuale verrà sostituita. Salva il report prima di
                procedere.
              </p>
              <button
                className="row"
                onClick={() => {
                  remember(undefined);
                  update({ notes: "", actions: [] });
                  open("");
                }}
              >
                Mantieni i nomi
              </button>
              <button
                className="row danger"
                onClick={() => {
                  remember(undefined);
                  update({
                    notes: "",
                    actions: [],
                    teamNames: initial.teamNames,
                    names: initial.names,
                  });
                  open("");
                }}
              >
                Ricomincia senza nomi
              </button>
            </>
          )}
          {modal === "settings" && (
            <>
              <nav className="categories">
                {[
                  "Partita",
                  "Campo",
                  "Pallini",
                  "Colpi",
                  "Dispositivo",
                  "Analisi IA",
                  "File",
                ].map((n) => (
                  <button
                    key={n}
                    aria-pressed={tab === n}
                    onClick={() => setTab(n)}
                  >
                    {n}
                  </button>
                ))}
              </nav>
              {tab === "File" && (
                <BackupPanel
                  state={s}
                  restore={(snapshot) => {
                    remember(undefined);
                    arm(false);
                    set(snapshot);
                    edit(-1);
                    pick(undefined);
                    open("");
                    toast("Partita ripristinata");
                  }}
                />
              )}
              {tab === "Partita" && (
                <>
                  <label className="row">
                    Lati da registrare
                    <select
                      value={s.observedTeam}
                      onChange={(e) => {
                        remember(undefined);
                        update({ observedTeam: Number(e.target.value) });
                      }}
                    >
                      <option value="-1">Entrambi i lati</option>
                      <option value="0">Solo {teams[0]}</option>
                      <option value="1">Solo {teams[1]}</option>
                    </select>
                  </label>
                  <p>
                    Al cambio campo la registrazione segue la squadra scelta. Il
                    punteggio resta manuale per entrambe.
                  </p>
                  {setting("Formato", "fmt", formats, !!s.actions.length)}
                  {s.fmt < 4 &&
                    setting("Spareggio", "rule", rules, !!s.actions.length)}
                  {!!s.actions.length && (
                    <p>Per cambiare formato inizia una nuova partita.</p>
                  )}
                  <button className="row danger" onClick={() => open("reset")}>
                    Nuova partita <Plus />
                  </button>
                </>
              )}
              {tab === "Campo" && (
                <>
                  {setting(
                    "Orientamento",
                    "orientation",
                    ["Verticale", "Orizzontale"],
                    locked,
                  )}
                  {locked && (
                    <p>Orientamento fissato per la sessione in corso.</p>
                  )}
                  {setting("Aspetto", "theme", ["Sistema", "Chiaro", "Scuro"])}
                  {setting("Terreno", "terrain", terrains)}
                  {(["attack", "defense"] as const).map((k, i) => (
                    <label className="row" key={k}>
                      {zones[i * 2]}
                      <input
                        type="range"
                        min="1"
                        step=".5"
                        max={9 - s[i ? "attack" : "defense"]}
                        value={s[k]}
                        onChange={(e) => update({ [k]: +e.target.value })}
                      />
                      {s[k]} m
                    </label>
                  ))}
                  <div className="row">
                    Transizione <b>{10 - s.attack - s.defense} m</b>
                  </div>
                </>
              )}
              {tab === "Pallini" && (
                <>
                  {setting("Mostra", "visibleMode", [
                    "Tutti nel set",
                    "Ultimi 3",
                    "Ultimi 5",
                    "Personalizza",
                    "Nascondi pallini",
                  ])}
                  {s.visibleMode === 3 && (
                    <label className="row">
                      Ultimi eventi
                      <input
                        type="number"
                        min="1"
                        step="1"
                        defaultValue={s.lastN}
                        onChange={(e) => {
                          const n = e.target.valueAsNumber;
                          if (Number.isSafeInteger(n) && n > 0)
                            update({ lastN: n });
                        }}
                        onBlur={(e) => (e.target.value = String(s.lastN))}
                      />
                    </label>
                  )}
                  {setting("Dimensione", "dotSize", [
                    "Piccola",
                    "Media",
                    "Grande",
                  ])}
                  <p>
                    Tocca un pallino per correggerlo o annullarlo. Focus mostra
                    gli ultimi tre del set. Il report conserva tutti gli eventi.
                  </p>
                </>
              )}
              {tab === "Colpi" && (
                <>
                  <h3>Colpi per zona</h3>
                  <p>
                    Le scelte valgono per entrambe le squadre. Deseleziona una
                    colonna per usare solo il semaforo.
                  </p>
                  <div className="config">
                    <b>Colpo</b>
                    {zones.map((z) => (
                      <small key={z}>{z}</small>
                    ))}
                    <span />
                    {s.shots.map(({ n, on }, i) => (
                      <React.Fragment key={n}>
                        <span>{n}</span>
                        {on.map((v, j) => (
                          <input
                            key={j}
                            type="checkbox"
                            aria-label={n + " " + zones[j]}
                            checked={v}
                            disabled={service(n) && j !== 2}
                            onChange={() =>
                              update({
                                shots: s.shots.map((a, l) =>
                                  l === i
                                    ? {
                                        n,
                                        on: on.map((b, m) =>
                                          m === j ? !b : b,
                                        ),
                                      }
                                    : a,
                                ),
                              })
                            }
                          />
                        ))}
                        <button
                          aria-label={"Rimuovi " + n}
                          onClick={() =>
                            update({ shots: s.shots.filter((a) => a.n !== n) })
                          }
                        >
                          <Trash2 size={17} />
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = custom.trim();
                      if (n.toLowerCase() === "killer point") return;
                      if (
                        n &&
                        !s.shots.some(
                          (a) => a.n.toLowerCase() === n.toLowerCase(),
                        )
                      ) {
                        update({
                          shots: [...s.shots, defaultShot(n)].sort((a, b) =>
                            a.n.localeCompare(b.n, "it"),
                          ),
                        });
                        write("");
                      }
                    }}
                  >
                    <input
                      maxLength={30}
                      placeholder="Nuovo colpo"
                      value={custom}
                      onChange={(e) => write(e.target.value)}
                    />
                    <button>
                      <Plus />
                      Aggiungi
                    </button>
                  </form>
                  <button
                    className="row"
                    onClick={() => update({ shots: initial.shots })}
                  >
                    Ripristina catalogo originale
                  </button>
                </>
              )}
              {tab === "Dispositivo" && (
                <>
                  <label className="row">
                    Schermo sempre acceso
                    <input
                      type="checkbox"
                      checked={s.awake}
                      onChange={() => update({ awake: !s.awake })}
                    />
                  </label>
                  <p>
                    {device.wake
                      ? "Schermo attivo"
                      : over
                        ? "Partita terminata"
                        : s.awake
                          ? "Blocco automatico ancora possibile su questo dispositivo."
                          : "In Focus lo schermo resta attivo se supportato."}
                  </p>
                  <label className="row">
                    Feedback aptico
                    <input
                      type="checkbox"
                      disabled={!navigator.vibrate}
                      checked={s.haptic && !!navigator.vibrate}
                      onChange={() => update({ haptic: !s.haptic })}
                    />
                  </label>
                  {!navigator.vibrate && (
                    <p>Vibrazione non disponibile in questo browser.</p>
                  )}
                  <button
                    className="row"
                    disabled={error || device.checking}
                    onClick={device.check}
                  >
                    {device.checking ? "Aggiornamento…" : "Forza aggiornamento"}
                    <RefreshCw size={17} />
                  </button>
                  <p>
                    {device.ready
                      ? "Aggiornamento pronto. Ricaricamento appena possibile."
                      : device.status}
                  </p>
                  <p>
                    Su iPad, in Safari scegli Condividi e Aggiungi alla
                    schermata Home per aprire l’app a tutto schermo.
                  </p>
                </>
              )}
              {tab === "Analisi IA" && (
                <>
                  <h3>OpenAI · facoltativa</h3>
                  <input
                    className="api"
                    type="password"
                    autoComplete="off"
                    placeholder="Incolla la chiave API OpenAI"
                    aria-label="Chiave API OpenAI"
                    value={key}
                    onChange={(e) => setKey(e.target.value.trim())}
                  />
                  {key && (
                    <button className="row danger" onClick={() => setKey("")}>
                      Rimuovi chiave
                    </button>
                  )}
                  <p>
                    La chiave resta in memoria fino al ricaricamento. Esportando
                    con IA, il server dell’app inoltra a OpenAI la chiave e i
                    conteggi per numero giocatore, zona, colore e colpo. Nomi,
                    note e testi personalizzati restano sul dispositivo.
                    Possibili costi API.
                  </p>
                </>
              )}
              <small>Padel Coach Live · {release}</small>
            </>
          )}
          {modal === "insights" && <Insights s={s} ids={ids} hits={hits} />}
          {modal === "report" && (
            <>
              <details>
                <summary>Scheda e PDF individuale</summary>
                <Insights s={s} ids={ids} hits={hits} />
              </details>
              <div className="filters">
                <select value={who} onChange={(e) => filter(+e.target.value)}>
                  <option value="-1">Tutti i giocatori</option>
                  {ids.map((i) => (
                    <option key={i} value={i}>
                      {player(s, i)}
                    </option>
                  ))}
                </select>
                <select
                  value={period}
                  onChange={(e) => subset(+e.target.value)}
                >
                  <option value="-1">Tutti i set</option>
                  {Array.from(
                    { length: sets.length + Number(!over) },
                    (_, i) => (
                      <option key={i} value={i}>
                        Set {i + 1}
                      </option>
                    ),
                  )}
                </select>
                <select value={kind} onChange={(e) => outcome(+e.target.value)}>
                  <option value="-1">Tutti i colori</option>
                  {options(["Verde", "Giallo", "Rosso"])}
                </select>
                <select value={shot} onChange={(e) => choose(e.target.value)}>
                  <option value="">Tutti i colpi</option>
                  {Array.from(
                    new Set(hits.map((h) => h.shot).filter(Boolean)),
                  ).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </div>
              <EventCourt s={s} hits={selected} />
              <p>
                {selected.length} eventi · Posizioni iniziali. I filtri agiscono
                solo sulla mappa.
              </p>
              <fieldset disabled={busy}>
                <legend>Contenuto PDF</legend>
                <button
                  type="button"
                  onClick={() => update({ report: { ...initial.report } })}
                >
                  Report essenziale
                </button>
                <p>
                  Una pagina di coaching e una scheda per squadra e giocatore.
                  Note e cronologia sono appendici facoltative.
                </p>
                {Object.entries(sections).map(([k, n]) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={s.report[k as keyof State["report"]]}
                      onChange={(e) =>
                        update({
                          report: { ...s.report, [k]: e.target.checked },
                        })
                      }
                    />
                    {n}
                  </label>
                ))}
              </fieldset>
              {s.report.notes && (
                <textarea
                  placeholder="Note dell’allenatore"
                  value={s.notes}
                  maxLength={2500}
                  onChange={(e) => update({ notes: e.target.value })}
                />
              )}
              {message && <p role="status">{message}</p>}
              <button
                className="primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  notify("");
                  let ai = "";
                  try {
                    if (key && hits.length && s.report.advice) {
                      try {
                        ai = await analyze(hits, key);
                      } catch (e) {
                        notify(
                          (e instanceof Error
                            ? e.message
                            : "IA non disponibile") +
                            " · PDF generato con analisi locale.",
                        );
                      }
                    }
                    await (await import("./report")).pdf(s, ai);
                  } catch {
                    notify("Esportazione non riuscita. Riprova.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Download />
                {busy
                  ? "Preparazione…"
                  : key && hits.length && s.report.advice
                    ? "Salva PDF con IA"
                    : "Salva PDF"}
              </button>
            </>
          )}
        </article>
      </dialog>
    </main>
  );
}
