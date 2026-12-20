import { version } from "../package.json";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import Dexie from "dexie";
import {
  Settings,
  FileText,
  Undo2,
  RefreshCw,
  X,
  Plus,
  Trash2,
  Flag,
  ChevronDown,
  Download,
} from "lucide-react";
import {
  zones,
  formats,
  rules,
  colors,
  teams,
  variants,
  initial,
  replay,
  player,
  type State,
  type Hit,
  type Action,
} from "./model";
import "./style.css";
const release = version.endsWith("-beta")
  ? "Beta " + version.split(".").slice(0, 2).join(".")
  : version;
const db = new Dexie("PadelCoachManager");
db.version(1).stores({ session: "id" });
const root = createRoot(document.getElementById("root")!);
db.table("session")
  .get(1)
  .then((row) => root.render(<App start={row?.data || initial} />))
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
  const { games, score, sets, flipped, hits, over } = replay(s);
  const ids = s.count === 4 ? [0, 1, 2, 3] : [0, 2];
  const update = (patch: Partial<State>) =>
    set((old) => ({ ...old, ...patch }));
  useEffect(() => {
    db.table("session")
      .put({ id: 1, data: s })
      .then(() => fail(false))
      .catch(() => fail(true));
  }, [s]);
  useEffect(() => {
    if (modal) {
      dlg.current?.showModal();
      dlg.current?.scrollTo(0, 0);
    } else dlg.current?.close();
    return () => clearTimeout(hold.current);
  }, [modal]);
  function toast(t: string) {
    tell(t);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => tell(""), 1700);
  }
  function add(a: Action) {
    update({ actions: [...s.actions, a] });
    open("");
  }
  function record(c: number, name = "") {
    add({ type: "hit", hit: { ...pending!, c, shot: name } });
    toast(player(s, pending!.p) + " · " + (name || "Evento registrato"));
  }
  function tap(e: React.MouseEvent<HTMLButtonElement>) {
    if (over) return;
    const b = e.currentTarget.getBoundingClientRect();
    const x = (10 * (e.clientX - b.left)) / b.width,
      y = (20 * (e.clientY - b.top)) / b.height,
      d = Math.abs(10 - y);
    const p =
      (Number(y >= 10) ^ Number(flipped)) * 2 +
      (s.count === 4 ? Number(x >= 5) ^ Number(flipped) : 0);
    pick({
      p,
      x: flipped ? 10 - x : x,
      y: flipped ? 20 - y : y,
      z: d < s.attack ? 0 : d > 10 - s.defense ? 2 : 1,
      set: sets.length,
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
  const short = s.fmt >= 4;
  const title: Record<string, string> = {
    settings: "Impostazioni",
    game: short ? "Chi ha vinto il punto?" : "Chi ha vinto il game?",
    set: "Chiudi set",
    reset: "Nuova partita",
    report: "Report partita",
    shots: "Scegli il colpo",
    light: pending ? player(s, pending.p) : "",
  };
  function label(i: number) {
    const p = flipped ? 3 - i : i;
    const id = s.count === 2 ? p - (p % 2) : p;
    if (s.count === 2 && i % 2) return null;
    return (
      <label className={"name pos" + i} key={i}>
        <small>
          <i className={"dot t" + Math.floor(id / 2)} />
          {teams[Math.floor(id / 2)]}
        </small>
        <input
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
    key: "fmt" | "rule" | "theme" | "terrain",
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
    <main className={["auto", "day", "night"][s.theme] + " turf" + s.terrain}>
      <header>
        <span className="brand" role="img" aria-label="Padel Coach Live" />
        <small className="release">{release}</small>
        <button aria-label="Impostazioni" onClick={() => open("settings")}>
          <Settings />
        </button>
      </header>
      <section className="score">
        {[0, 1].map((t) => (
          <div key={t} className={"team team" + t}>
            <span>
              <i className={"dot t" + t} />
              {teams[t]}
            </span>
            <strong>{score[t]}</strong>
          </div>
        ))}
        <div className="sets">
          {Array.from({ length: s.fmt ? 1 : 3 }, (_, j) => (
            <div key={j} className={j === sets.length ? "active" : ""}>
              <small>{short ? "Punti" : "Set " + (j + 1)}</small>
              <b>
                {sets[j]?.join(" – ") ?? (j === sets.length ? "In corso" : "–")}
              </b>
            </div>
          ))}
        </div>
      </section>
      <div className="stage">
        <div className="wrap">
          <button
            className="court"
            disabled={over}
            aria-label="Campo"
            onClick={tap}
          >
            <svg viewBox="0 0 100 200" preserveAspectRatio="none">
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
                          <text x="50" y={y + h / 2 + 1} textAnchor="middle">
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
              <rect y="99" height="3" width="100" fill="url(#mesh)" />
              <path d="M0 99H100" stroke="white" strokeWidth="1" />
              <g
                className="markers"
                style={{ transform: flipped ? "rotate(180deg)" : "none" }}
              >
                {hits
                  .filter((h) => h.set === sets.length - Number(over))
                  .map((h, i) => (
                    <circle
                      key={i}
                      cx={h.x * 10}
                      cy={h.y * 10}
                      r={h.c === 2 ? 2 : 1.55}
                      stroke="white"
                      strokeWidth=".38"
                      fill={colors[h.c]}
                    />
                  ))}
              </g>
            </svg>
          </button>
          {[0, 1, 2, 3].map(label)}
          <button
            className="swap"
            disabled={over}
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
      <button className="mode" onClick={() => open("settings")}>
        {over ? "Partita conclusa" : formats[s.fmt]} · {hits.length} eventi{" "}
        <ChevronDown size={14} />
      </button>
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
        {over ? (
          <button className="primary" onClick={() => open("reset")}>
            <Plus />
            Nuova partita
          </button>
        ) : (
          <>
            <button className="primary" onClick={() => open("game")}>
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
            open("report");
          }}
        >
          <FileText />
          Report
        </button>
      </footer>
      {error && (
        <aside>
          Salvataggio locale non riuscito. Esporta il PDF prima di uscire.
        </aside>
      )}
      <dialog
        ref={dlg}
        onCancel={() => open("")}
        onClick={(e) => {
          if (e.target === dlg.current) open("");
        }}
        className={modal}
      >
        <article>
          <div className="top">
            <h2>{title[modal]}</h2>
            <button aria-label="Chiudi" onClick={() => open("")}>
              <X />
            </button>
          </div>
          {modal === "light" && pending && (
            <>
              <small>{zones[pending.z]}</small>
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
                        if (available.length) {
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
                      if (!held.current) record(c);
                    }}
                  />
                ))}
              </div>
              <p>
                Tocca per registrare.
                {available.length > 0 &&
                  " Tieni premuto per scegliere il colpo."}
              </p>
            </>
          )}
          {modal === "shots" && pending && (
            <>
              <button className="row" onClick={() => record(pending.c)}>
                <i className="dot" style={{ background: colors[pending.c] }} />
                {player(s, pending.p)} · Solo evento
              </button>
              <div className="grid">
                {available.map(({ n }) =>
                  variants(n).length ? (
                    <div key={n}>
                      {n}
                      <section>
                        {variants(n).map((v) => (
                          <button
                            key={v}
                            onClick={() => record(pending.c, n + " · " + v)}
                          >
                            {v}
                          </button>
                        ))}
                      </section>
                    </div>
                  ) : (
                    <button key={n} onClick={() => record(pending.c, n)}>
                      {n}
                    </button>
                  ),
                )}
              </div>
            </>
          )}
          {modal === "game" &&
            teams.map((n, t) => (
              <button
                key={t}
                className="row"
                onClick={() => add({ type: "game", team: t })}
              >
                <i className={"dot t" + t} />
                {n}
                <b>
                  {games[0] + Number(t === 0)} – {games[1] + Number(t === 1)}
                </b>
              </button>
            ))}
          {modal === "set" && (
            <>
              <h2>
                Home {games[0]} – {games[1]} Away
              </h2>
              {games[0] === games[1] ? (
                <p>Il risultato è in parità. Registra prima il vincitore.</p>
              ) : (
                <button
                  className="primary"
                  onClick={() => add({ type: "set" })}
                >
                  Conferma risultato
                </button>
              )}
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
                  update({ actions: [] });
                  open("");
                }}
              >
                Mantieni i nomi
              </button>
              <button
                className="row danger"
                onClick={() => {
                  update({ actions: [], names: initial.names });
                  open("");
                }}
              >
                Ricomincia senza nomi
              </button>
            </>
          )}
          {modal === "settings" && (
            <>
              <h3>Partita</h3>
              <label className="row">
                Giocatori
                <select
                  disabled={!!s.actions.length}
                  value={s.count}
                  onChange={(e) => update({ count: +e.target.value })}
                >
                  <option value="4">4 · Doppio</option>
                  <option value="2">2 · Singolare</option>
                </select>
              </label>
              {setting("Formato", "fmt", formats, !!s.actions.length)}
              {!short &&
                setting("Spareggio", "rule", rules, !!s.actions.length)}
              {!!s.actions.length && (
                <p>
                  Per cambiare formato o numero di giocatori inizia una nuova
                  partita.
                </p>
              )}
              <button className="row danger" onClick={() => open("reset")}>
                Nuova partita <Plus />
              </button>
              <h3>Campo</h3>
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
                        onChange={() =>
                          update({
                            shots: s.shots.map((a, l) =>
                              l === i
                                ? {
                                    n,
                                    on: on.map((b, m) => (m === j ? !b : b)),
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
                  if (
                    n &&
                    !s.shots.some((a) => a.n.toLowerCase() === n.toLowerCase())
                  ) {
                    update({
                      shots: [...s.shots, { n, on: [true, true, true] }],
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
              <h3>Analisi IA · futura</h3>
              <p>Integrazione API non attiva. Nessuna chiave richiesta.</p>
              <small>Padel Coach Live · {release}</small>
            </>
          )}
          {modal === "report" && (
            <>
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
              <svg className="map" viewBox="0 0 100 200">
                <path
                  stroke="white"
                  fill="none"
                  d="M0 30H100M0 100H100M0 170H100M50 30V170"
                />
                {selected.map((h, i) => (
                  <circle
                    key={i}
                    cx={h.x * 10}
                    cy={h.y * 10}
                    r="2"
                    fill={colors[h.c]}
                    stroke="white"
                    strokeWidth=".4"
                  />
                ))}
              </svg>
              <p>
                {selected.length} eventi · Campo iniziale, Home in alto. I
                filtri agiscono solo sulla mappa.
              </p>
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await (await import("./report")).pdf(s);
                  } catch (err) {
                    console.error(err);
                    alert("Esportazione non riuscita. Riprova.");
                  }
                }}
              >
                <Download />
                Salva PDF completo
              </button>
            </>
          )}
        </article>
      </dialog>
    </main>
  );
}
