import { EventCourt } from "./EventCourt";
import { useState, useMemo } from "react";
import { colors, replay, player, zones, type State, type Hit } from "./model";
import { series, observations, type Period, counts } from "./insights";
import { chart } from "./chart";
function Card({
  s,
  i,
  a,
  unit,
}: {
  s: State;
  i: number;
  a: Hit[];
  unit: Period;
}) {
  const rows = series(s, a, unit);
  const [back, setBack] = useState(0);
  const end = rows.length - back;
  const visible = rows.slice(Math.max(0, end - 10), end);
  const src = useMemo(() => chart(a, visible).toDataURL(), [a, back, unit]);
  return (
    <section>
      <h3>
        {player(s, i)} · {a.length} eventi
      </h3>
      {!a.length ? (
        <p>Nessun evento annotato per questa selezione.</p>
      ) : (
        <>
          <EventCourt s={s} hits={a} flip={replay(s).flipped} />
          <img
            src={src}
            alt={"Vincenti, forzati e non forzati: " + counts(a).join(", ")}
          />
          {rows.length > 10 && (
            <div className="row">
              <button disabled={end <= 10} onClick={() => setBack(back + 10)}>
                ← Precedenti
              </button>
              <button disabled={!back} onClick={() => setBack(back - 10)}>
                Successivi →
              </button>
            </div>
          )}
          {unit === "10 minuti" && (
            <p>
              Minuti dall’avvio del set. Esclusi{" "}
              {a.filter((h) => h.elapsed == null).length} eventi senza orario.
            </p>
          )}
          {observations(a, rows).map((n) => (
            <p key={n}>{n}</p>
          ))}
          <details>
            <summary>Dettaglio per periodo</summary>
            {rows.map((r, j) => (
              <p key={j}>
                {r.label} ·{" "}
                {r.hits.length
                  ? counts(r.hits).join(" / ")
                  : "Nessuna annotazione"}
              </p>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
export function Insights({
  s,
  hits,
  ids,
}: {
  s: State;
  hits: Hit[];
  ids: number[];
}) {
  const [chosen, select] = useState([hits.at(-1)?.p ?? ids[0]]);
  const [zone, setZone] = useState(-1),
    [unit, setUnit] = useState<Period>("Game"),
    [status, message] = useState("");
  const a = hits.filter((h) => zone === -1 || zone === h.z);
  return (
    <div className="analysis">
      <div className="choices">
        {ids.map((i) => (
          <button
            key={i}
            aria-pressed={chosen.includes(i)}
            onClick={() =>
              select(
                chosen.includes(i)
                  ? chosen.length === 1
                    ? chosen
                    : chosen.filter((j) => j !== i)
                  : [...chosen.slice(-1), i],
              )
            }
          >
            {player(s, i)}
          </button>
        ))}
      </div>
      <div className="choices">
        <select
          aria-label="Zona della scheda"
          value={zone}
          onChange={(e) => setZone(+e.target.value)}
        >
          <option value="-1">Tutte le zone</option>
          {zones.map((z, i) => (
            <option key={i} value={i}>
              {z}
            </option>
          ))}
        </select>
        <select
          aria-label="Periodo"
          value={unit}
          onChange={(e) => setUnit(e.target.value as Period)}
        >
          {["Game", "Set", "10 minuti"].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </div>
      {chosen.length === 2 ? (
        <div className="versus">
          {chosen.map((i) => {
            const list = a.filter((h) => h.p === i);
            return (
              <section key={i}>
                <h3>
                  {player(s, i)} · {list.length} eventi
                </h3>
                <EventCourt s={s} hits={list} flip={replay(s).flipped} />
                {["Totale", ...zones].map((n, j) => (
                  <div className="vsRow" key={j}>
                    <span>{n}</span>
                    <div>
                      {counts(list.filter((h) => !j || h.z === j - 1)).map(
                        (v, c) => (
                          <b key={c}>
                            <i
                              className="dot"
                              style={{ background: colors[c] }}
                            />
                            {v}
                          </b>
                        ),
                      )}
                    </div>
                  </div>
                ))}
                {unit === "10 minuti" && (
                  <p>
                    Esclusi {list.filter((h) => h.elapsed == null).length}{" "}
                    eventi senza orario.
                  </p>
                )}
                <details>
                  <summary>Andamento</summary>
                  {series(s, list, unit).map((r, j) => (
                    <p key={j}>
                      {r.label} ·{" "}
                      {r.hits.length ? counts(r.hits).join(" / ") : "–"}
                    </p>
                  ))}
                </details>
              </section>
            );
          })}
        </div>
      ) : (
        chosen.map((i) => (
          <Card
            key={i + "-" + unit + "-" + zone}
            s={s}
            i={i}
            unit={unit}
            a={a.filter((h) => h.p === i)}
          />
        ))
      )}
      <p>
        Solo eventi annotati. Il giallo include le note. Tocca un pallino per
        vedere i dettagli. I vuoti indicano periodi senza dati.
      </p>
      <button
        className="quick"
        disabled={
          !a.some((h) => chosen.includes(h.p)) || status === "Preparazione…"
        }
        onClick={async () => {
          message("Preparazione…");
          try {
            await (await import("./report")).pdf(s, "", { chosen, zone, unit });
            message("");
          } catch {
            message("Esportazione non riuscita");
          }
        }}
      >
        PDF della selezione
      </button>{" "}
      {status}
    </div>
  );
}
