import { correctedActions, zones, type Hit, type State } from "./model";
export type Period = "Game" | "Set" | "10 minuti";
export const counts = (a: Hit[]) =>
  [0, 1, 2].map((c) => a.filter((h) => h.c === c).length);
const errors = (a: Hit[]) => a.filter((h) => h.c !== 0);
export function series(s: State, a: Hit[], unit: Period) {
  const rows: { label: string; hits: Hit[]; winner?: number }[] = [];
  let set = 0,
    game = 0;
  function push(winner?: number) {
    const hits = a.filter(
      (h) => h.set === set && (unit !== "Game" || h.game === game),
    );
    if (unit === "10 minuti") {
      const timed = hits.filter((h) => h.elapsed != null);
      const buckets = new Map<number, Hit[]>();
      for (const h of timed) {
        const i = Math.floor(h.elapsed! / 600000);
        if (!buckets.has(i)) buckets.set(i, []);
        buckets.get(i)!.push(h);
      }
      let prev = -1;
      for (const i of [...buckets.keys()].sort((a, b) => a - b)) {
        if (i > prev + 1) rows.push({ label: "…", hits: [] });
        rows.push({
          label: "S" + (set + 1) + "·" + i * 10 + "′",
          hits: buckets.get(i)!,
        });
        prev = i;
      }
    } else
      rows.push({
        label: "S" + (set + 1) + (unit === "Game" ? " G" + (game + 1) : ""),
        hits,
        winner,
      });
  }
  for (const action of correctedActions(s)) {
    if (action.type === "game") {
      if (unit === "Game") push(action.team);
      game++;
    }
    if (action.type === "set") {
      if (unit !== "Game" || a.some((h) => h.set === set && h.game === game))
        push();
      set++;
      game = 0;
    }
  }
  if (a.some((h) => h.set === set && (unit !== "Game" || h.game === game)))
    push();
  return rows;
}
export function observations(a: Hit[], rows: ReturnType<typeof series>) {
  const notes: string[] = [];
  const valid = rows.filter((r) => r.hits.length);
  const first = valid[0],
    last = valid.at(-1);
  function describe(r: typeof first) {
    const [, f, u] = counts(r.hits);
    const outcome =
      r.winner == null
        ? ""
        : r.winner === Math.floor(r.hits[0].p / 2)
          ? " (game vinto)"
          : " (game perso)";
    return (
      r.label +
      outcome +
      " — " +
      (f + u) +
      " errori su " +
      r.hits.length +
      " eventi (" +
      f +
      " forzati, " +
      u +
      " non forzati)."
    );
  }
  if (first && last && first !== last) {
    const delta = Math.round(
      100 *
        (errors(last.hits).length / last.hits.length -
          errors(first.hits).length / first.hits.length),
    );
    notes.push(
      describe(first) +
        " " +
        describe(last) +
        " Quota errori " +
        (delta === 0
          ? "invariata"
          : (delta > 0 ? "+" : "") + delta + " punti percentuali") +
        ".",
    );
    const shifts = zones
      .map((name, i) => {
        const share = (b: Hit[]) =>
          Math.round((100 * b.filter((h) => h.z === i).length) / b.length);
        return { name, before: share(first.hits), after: share(last.hits) };
      })
      .sort(
        (a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before),
      );
    const { name, before, after } = shifts[0];
    if (before !== after)
      notes.push(
        name +
          " — la quota di eventi annotati passa dal " +
          before +
          "% al " +
          after +
          "%.",
      );
    if (Math.min(first.hits.length, last.hits.length) < 5)
      notes.push(
        "Poche annotazioni agli estremi del confronto. Verifica la tendenza nei prossimi game.",
      );
  }
  const groups = zones.map((name, i) => ({
    name,
    i,
    hits: a.filter((h) => h.z === i),
  }));
  const sorted = groups.sort(
    (x, y) => errors(y.hits).length - errors(x.hits).length,
  );
  const top = sorted[0],
    [, f, u] = counts(top.hits);
  if (f + u) {
    const shot = errors(top.hits)
      .map((h) => h.shot)
      .filter(Boolean);
    const frequent = [...new Set(shot)]
      .map((n) => ({ n, k: shot.filter((v) => v === n).length }))
      .sort((x, y) => y.k - x.k)[0];
    notes.push(
      top.name +
        " — " +
        (f + u) +
        " errori su " +
        top.hits.length +
        " eventi (" +
        f +
        " forzati, " +
        u +
        " non forzati). " +
        (frequent?.k >= 2
          ? frequent.n + " ricorre in " + frequent.k + " errori. "
          : "") +
        [
          "Prova volée su bersagli ampi prima della chiusura.",
          "Verifica lo split step prima di avanzare.",
          "Prova uscite profonde e recupero della posizione.",
        ][top.i],
    );
  } else if (a.length)
    notes.push("Nessun errore tra i " + a.length + " eventi annotati.");
  return notes;
}
