import { useRef, useState } from "react";
import { Download, Upload, Share } from "lucide-react";
import { loadSession, initial, teamLabels, replay, type State } from "./model";

function valid(condition: unknown): asserts condition {
  if (!condition) throw Error("File non valido");
}
const int = (n: number, max: number) =>
  Number.isInteger(n) && n >= 0 && n <= max;
const text = (x: unknown, max: number) =>
  typeof x === "string" && x.length <= max;
type Backup = {
  format: "padel-coach-live";
  schema: 1;
  saved: number;
  data: State;
};
function readBackup(raw: string): Backup {
  const b: Backup = JSON.parse(raw);
  valid(
    b.format === "padel-coach-live" &&
      b.schema === 1 &&
      int(b.saved, 8640000000000000),
  );
  const s = b.data;
  if (s.report.special === undefined) s.report.special = true;
  if (s.teamNames === undefined) s.teamNames = initial.teamNames;
  valid(
    Array.isArray(s.teamNames) &&
      s.teamNames.length === 2 &&
      s.teamNames.every((n) => text(n, 20)),
  );
  valid(
    Array.isArray(s.names) &&
      s.names.length === 4 &&
      s.names.every((n) => text(n, 44)) &&
      text(s.notes, 2500),
  );
  valid(
    int(s.visibleMode, 4) &&
      int(s.lastN, Number.MAX_SAFE_INTEGER) &&
      s.lastN > 0 &&
      int(s.dotSize, 2) &&
      [-1, 0, 1].includes(s.observedTeam),
  );
  valid(
    int(s.orientation, 1) &&
      int(s.fmt, 6) &&
      int(s.rule, 2) &&
      int(s.terrain, 2) &&
      int(s.theme, 2),
  );
  valid(
    [s.attack, s.defense].every((n) => int(n * 2, 16) && n >= 1) &&
      s.attack + s.defense <= 9,
  );
  valid(
    typeof s.awake === "boolean" &&
      typeof s.haptic === "boolean" &&
      Object.keys(initial.report).every(
        (k) => typeof s.report[k as keyof State["report"]] === "boolean",
      ),
  );
  valid(
    Array.isArray(s.shots) &&
      s.shots.every(
        (x) =>
          text(x.n, 40) &&
          Array.isArray(x.on) &&
          x.on.length === 3 &&
          x.on.every((f) => typeof f === "boolean"),
      ),
  );
  valid(Array.isArray(s.actions));
  let count = 0,
    serial = 0;
  const games = [0, 0];
  for (const a of s.actions) {
    switch (a.type) {
      case "pause":
      case "resume":
      case "stop":
      case "start":
        valid(int(a.at, b.saved));
        break;
      case "swap":
        break;
      case "set":
        games.fill(0);
        valid(a.at === undefined || int(a.at, b.saved));
        break;
      case "subtract":
      case "game":
        valid(a.team === 0 || a.team === 1);
        games[a.team] += a.type === "game" ? 1 : -1;
        valid(games[a.team] >= 0);
        break;
      case "link":
        valid(
          int(a.to, serial - 1) && int(a.from, serial - 1) && a.to !== a.from,
        );
        break;
      case "unlink":
        valid(int(a.from, serial - 1));
        break;
      case "remove":
        valid(int(a.index, count - 1));
        count--;
        break;
      case "hit":
      case "edit": {
        if (a.type === "edit") valid(int(a.index, count - 1));
        else {
          count++;
          serial++;
        }
        const h = a.hit;
        valid(
          (h.important === undefined || typeof h.important === "boolean") &&
            (h.killer === undefined || typeof h.killer === "boolean") &&
            Number.isFinite(h.x) &&
            h.x >= 0 &&
            h.x <= 10 &&
            Number.isFinite(h.y) &&
            h.y >= 0 &&
            h.y <= 20 &&
            int(h.p, 3) &&
            int(h.c, 2) &&
            int(h.z, 2) &&
            (h.elapsed === undefined ||
              int(h.elapsed, Number.MAX_SAFE_INTEGER)) &&
            text(h.shot, 100) &&
            int(h.set, s.actions.length) &&
            int(h.game, s.actions.length),
        );
        break;
      }
      default:
        throw Error("Azione sconosciuta");
    }
  }
  b.data = loadSession(s);
  return b;
}
type Picker = (options: {
  suggestedName: string;
  types: { description: string; accept: Record<string, string[]> }[];
}) => Promise<{
  createWritable(): Promise<{
    write(data: Blob): Promise<void>;
    close(): Promise<void>;
  }>;
}>;
export async function saveActivity(state: State, share: boolean | "pick") {
  const saved = Date.now();
  const data = Object.fromEntries(
    Object.keys(initial).map((k) => [k, state[k as keyof State]]),
  );
  const name =
    "PadelCoach-" +
    new Date(saved).toISOString().slice(0, 19).replaceAll(":", "-") +
    ".json";
  const file = new File(
    [
      JSON.stringify({
        format: "padel-coach-live",
        schema: 1,
        saved,
        data,
      }),
    ],
    name,
    { type: "application/json" },
  );
  const picker = (window as Window & { showSaveFilePicker?: Picker })
    .showSaveFilePicker;
  if (
    share === true ||
    (share === "pick" && !picker && navigator.canShare?.({ files: [file] }))
  ) {
    if (!navigator.canShare?.({ files: [file] }))
      throw new Error("Condivisione non disponibile");
    await navigator.share({ files: [file] });
    return "Condivisione completata.";
  } else if (picker) {
    const handle = await picker.call(window, {
      suggestedName: name,
      types: [
        {
          description: "Partita Padel Coach Live",
          accept: { "application/json": [".json"] },
        },
      ],
    });
    const writer = await handle.createWritable();
    await writer.write(file);
    await writer.close();
    return "Partita salvata.";
  } else {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    return "Download avviato.";
  }
}
export function BackupPanel({
  state,
  restore,
}: {
  state: State;
  restore: (s: State) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [backup, show] = useState<Backup>();
  const [message, tell] = useState("");
  const [busy, wait] = useState(false);
  const info = backup && replay(backup.data);
  async function save(share: boolean) {
    wait(true);
    tell("");
    try {
      tell(await saveActivity(state, share));
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError"))
        tell("Salvataggio non riuscito. Controlla la destinazione.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="backup">
      <h3>Salva e ripristina</h3>
      <p>
        Il file JSON contiene nomi, note, eventi, punteggio, cronometro e
        impostazioni. La chiave API è esclusa. Conservalo in una cartella
        privata.
      </p>
      <button className="row" disabled={busy} onClick={() => save(false)}>
        Salva partita
        <Download size={19} />
      </button>
      {typeof navigator.share === "function" && (
        <button className="row" disabled={busy} onClick={() => save(true)}>
          Condividi o salva in File
          <Share size={19} />
        </button>
      )}
      <button
        className="row"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        Ripristina da file
        <Upload size={19} />
      </button>
      <input
        hidden
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="File partita"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          show(undefined);
          tell("");
          wait(true);
          try {
            valid(file.size <= 20 * 1024 * 1024);
            show(readBackup(await file.text()));
          } catch {
            tell(
              "File non valido o superiore a 20 MB. La partita attuale è invariata.",
            );
          } finally {
            wait(false);
          }
        }}
      />
      {message && <p role="status">{message}</p>}
      {backup && info && (
        <section>
          <h3>{new Date(backup.saved).toLocaleString("it-IT")}</h3>
          <strong>
            {backup.data.names.filter(Boolean).join(" · ") ||
              "Partita senza nomi"}
          </strong>
          <p>
            {info.hits.length} eventi · {info.sets.length} set conclusi ·{" "}
            {teamLabels(backup.data)[0]} {info.score[0]} – {info.score[1]}{" "}
            {teamLabels(backup.data)[1]}
          </p>
          <p>
            Il ripristino sostituisce la partita e le impostazioni attuali.
            Salvale prima se vuoi conservarle.{" "}
            {info.start !== null &&
              info.pausedAt === null &&
              "Il cronometro ripartirà dal tempo salvato."}
          </p>
          <button
            className="primary"
            onClick={() => {
              const delta = Date.now() - backup.saved;
              const actions = backup.data.actions.map((a) =>
                "at" in a && a.at !== undefined
                  ? { ...a, at: a.at + delta }
                  : a,
              );
              restore({ ...backup.data, actions });
            }}
          >
            Conferma ripristino
          </button>
          <button onClick={() => show(undefined)}>Annulla</button>
        </section>
      )}
    </div>
  );
}
