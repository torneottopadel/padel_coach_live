import { tactics } from "./tactics";
import {
  type State,
  type Hit,
  zones,
  player,
  teamLabels,
  exchanges,
} from "./model";
import { counts } from "./insights";
import { duration } from "./SetClock";

export const won = (a: Hit[]) => a.filter((h) => h.c === 0);
export const byZone = (a: Hit[], z: number) => a.filter((h) => h.z === z);
export const pct = (n: number, d: number) =>
  d ? Math.round((n * 100) / d) + "%" : "–";
const phrase = (n: number, singular: string, plural: string) =>
  n + " " + (n === 1 ? singular : plural);
export const winners = (n: number) => phrase(n, "vincente", "vincenti");
const mistakes = (n: number) => phrase(n, "errore", "errori");
export function groupBy(a: Hit[], key: (h: Hit) => string) {
  const groups = new Map<string, Hit[]>();
  for (const h of a) {
    const k = key(h);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(h);
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length);
}
export const shotName = (h: Hit) =>
  h.shot === "Volee"
    ? "Volée"
    : h.shot === "Vibora"
      ? "Víbora"
      : h.shot || "Non indicato";
export function run(a: Hit[]) {
  // Compare equal-length windows within a set, never across a clock reset.
  const windows = groupBy(a, (h) => String(h.set)).flatMap(([, g]) => {
    const games = new Map<number, Hit[]>();
    for (const h of g) {
      if (!games.has(h.game)) games.set(h.game, []);
      games.get(h.game)!.push(h);
    }
    return [...games.keys()]
      .filter((i) => games.has(i + 1) && games.has(i + 2))
      .map((i) => [
        ...games.get(i)!,
        ...games.get(i + 1)!,
        ...games.get(i + 2)!,
      ]);
  });
  const best = windows
    .map((v) => ({ v, w: won(v) }))
    .filter((b) => b.w.length >= 3 && b.v.length >= 5)
    .sort((x, y) => y.w.length - x.w.length || x.v.length - y.v.length)[0];
  if (!best) return "";
  const { v, w } = best,
    first = v[0],
    last = v.at(-1)!;
  const interval =
    first.elapsed != null &&
    last.elapsed != null &&
    first.elapsed < last.elapsed
      ? " (" + duration(first.elapsed) + "–" + duration(last.elapsed) + ")"
      : "";
  const [z, g] = groupBy(w, (h) => zones[h.z].toLowerCase())[0];
  const shots = groupBy(
    g.filter((h) => h.shot),
    shotName,
  )[0];
  return (
    "Nel set " +
    (first.set + 1) +
    ", dal game " +
    (first.game + 1) +
    " al " +
    (last.game + 1) +
    interval +
    ", " +
    winners(w.length) +
    " su " +
    v.length +
    " eventi, " +
    g.length +
    " in " +
    z +
    (shots && shots[1].length >= 2
      ? ", di cui " + shots[1].length + " con " + shots[0].toLowerCase()
      : "") +
    "."
  );
}
export function focus(s: State, a: Hit[], individual = false) {
  if (!a.length) return "Nessun evento annotato per questa selezione.";

  const group = a.filter((h) => h.c !== 0);
  if (!group.length)
    return "Nessun errore annotato. Registra anche le situazioni di difficoltà per valutare le priorità tecniche.";
  const ranked = groupBy(group, (h) => zones[h.z].toLowerCase()).sort(
    (a, b) => b[1].length - a[1].length || counts(b[1])[2] - counts(a[1])[2],
  );
  const [name, errors] = ranked[0];
  const [id, part] = groupBy(errors, (h) => String(h.p))[0];
  const shot = groupBy(
    errors.filter((h) => h.shot),
    shotName,
  )[0];
  const [, f, u] = counts(errors);
  const total = byZone(a, errors[0].z).length;
  const who =
    individual || part.length < 2
      ? ""
      : " " + player(s, +id) + " ne registra " + part.length + ".";
  const ties = ranked
    .slice(1)
    .filter(([, g]) => g.length === errors.length)
    .map(([z]) => z);
  const priority =
    (group.length < 3 ? "Da verificare" : "Obiettivo") +
    ": limitare gli errori in " +
    name +
    ". " +
    errors.length +
    " su " +
    group.length +
    " errori totali (" +
    f +
    " F, " +
    u +
    " NF), pari al " +
    pct(errors.length, total) +
    " dei " +
    total +
    " eventi in zona." +
    (ties.length ? " Stesso numero in " + ties.join(" e ") + "." : "");
  const recurring =
    shot && shot[1].length >= 2
      ? " " + shot[0] + ": " + mistakes(shot[1].length) + "."
      : "";
  return priority + who + recurring;
}
export function advice(s: State, a: Hit[], all: Hit[], individual: boolean) {
  const tactical = tactics(s, a, all, individual);
  if (tactical) return tactical;
  const pattern = opponentPattern(s, a, all);
  if (individual && a.length) {
    const errors = a.filter((h) => h.c);
    const top = groupBy(errors, (h) => zones[h.z].toLowerCase())[0];
    if (!top) return shotProfile(a) || run(a) || "Nessun errore annotato.";
    const [zone, g] = top;
    const shot = groupBy(
      g.filter((h) => h.shot),
      shotName,
    )[0];
    if (g.length === 1)
      return (
        pattern ||
        shotProfile(a) ||
        "Set " +
          (g[0].set + 1) +
          ", game " +
          (g[0].game + 1) +
          ". Un solo errore annotato in " +
          zone +
          "."
      );
    const [, f, u] = counts(g);
    const [set, part] = groupBy(g, (h) => String(h.set + 1))[0];
    const where = "in " + zone;
    const detail =
      shot && shot[1].length >= 2
        ? shot[0] + ": " + mistakes(shot[1].length) + ". "
        : "";
    const lead =
      f > u
        ? "In " +
          zone +
          " hai registrato " +
          f +
          " forzati su " +
          g.length +
          " errori. "
        : u === g.length
          ? "Obiettivo: limitare gli errori " +
            where +
            ". Non forzati: " +
            u +
            " su " +
            g.length +
            ". "
          : part.length > g.length / 2
            ? "Nel set " +
              set +
              " si concentrano " +
              part.length +
              " dei tuoi " +
              g.length +
              " errori " +
              where +
              ". "
            : "Obiettivo: limitare gli errori " +
              where +
              " (" +
              g.length +
              " su " +
              errors.length +
              "). ";
    const tip =
      shot?.[0] === "Pallonetto" && shot[1].length >= 2
        ? f > u
          ? "Quando hai poco tempo, cerca prima altezza per superare la rete e recuperare posizione."
          : u === g.length
            ? "Prova dieci pallonetti dal fondo e distingui quelli corti da quelli lunghi."
            : part.length > g.length / 2
              ? "Rivedi il set " +
                set +
                " e verifica se avevi il tempo di preparare il pallonetto."
              : "Controlla la profondità del pallonetto prima di iniziare la salita."
        : "";
    return lead + detail + (pattern || tip || peak(a) || shotProfile(a));
  }
  return [focus(s, a, individual), pattern || peak(a)]
    .filter(Boolean)
    .join("\n");
}
const errorsOf = (g: Hit[]) => g.filter((h) => h.c !== 0);
function rate(g: Hit[]) {
  const n = errorsOf(g).length;
  return n + "/" + g.length + " (" + pct(n, g.length) + ")";
}
export function trend(a: Hit[]) {
  const sets = groupBy(a, (h) => String(h.set)).sort((x, y) => +x[0] - +y[0]);
  if (sets.length < 2) return "";
  return (
    "Errori per set: " +
    sets.map(([i, g]) => "S" + (+i + 1) + " " + rate(g)).join(", ") +
    "."
  );
}
function segment(label: string, g: Hit[], cut: number, timed: boolean) {
  if (!g.length) return label + ": nessuna annotazione.";
  const first = g.filter((h) => (timed ? h.elapsed! : h.game) < cut);
  const last = g.filter((h) => (timed ? h.elapsed! : h.game) >= cut);
  const compare = first.length >= 3 && last.length >= 3;
  const [, f, u] = counts(g);
  let text = label + ": " + rate(g) + " errori (" + f + " F, " + u + " NF). ";
  if (compare) {
    const diff =
      errorsOf(last).length / last.length -
      errorsOf(first).length / first.length;
    const delta = Math.round(diff * 100);
    text =
      label +
      (errorsOf(first).length === errorsOf(last).length
        ? " registra lo stesso numero di errori. La quota "
        : ": la quota di errori ") +
      (delta > 0 ? "sale" : delta < 0 ? "scende" : "resta stabile") +
      " da " +
      rate(first) +
      " a " +
      rate(last) +
      ". " +
      (counts(first)[2] === counts(last)[2]
        ? "Non forzati invariati (" + counts(last)[2] + "). "
        : "Non forzati da " +
          counts(first)[2] +
          " a " +
          counts(last)[2] +
          ". ");
  } else text += "Dati insufficienti per confrontare le due fasi. ";
  const bad = errorsOf(compare ? last : g);
  if (!bad.length)
    return text + (compare ? "Nessun errore nella seconda fase." : "");
  const [zone, items] = groupBy(bad, (h) => zones[h.z].toLowerCase())[0];
  const prior = byZone(first, items[0].z);
  const shot = groupBy(
    items.filter((h) => h.shot),
    shotName,
  )[0];
  const recurring =
    shot && shot[1].length >= 2
      ? " (" + shot[1].length + " con " + shot[0].toLowerCase() + ")"
      : "";
  return (
    text +
    (compare ? "Nella seconda fase " : "") +
    mistakes(items.length) +
    " su " +
    bad.length +
    " in " +
    zone +
    recurring +
    (compare && prior.length >= 3 && errorsOf(first).length > 0
      ? ", contro " +
        errorsOf(prior).length +
        " su " +
        errorsOf(first).length +
        " nella prima fase"
      : "") +
    "."
  );
}
export function shotProfile(a: Hit[]) {
  const options = groupBy(
    a.filter((h) => h.shot),
    shotName,
  ).filter(([, g]) => g.length >= 3);
  const best = options
    .filter(([, g]) => won(g).length >= 2)
    .sort((a, b) => won(b[1]).length - won(a[1]).length)[0];
  if (!best) return "";
  const windows = groupBy(best[1], (h) => String(h.set)).sort(
    (a, b) => +a[0] - +b[0],
  );
  const split =
    windows.length > 1 && windows.length <= 3
      ? " (" +
        windows
          .map(
            ([i, g]) =>
              "set " + (+i + 1) + ": " + won(g).length + "/" + g.length,
          )
          .join(", ") +
        ")"
      : "";
  return (
    "Con " +
    best[0].toLowerCase() +
    " risultano " +
    winners(won(best[1]).length) +
    " su " +
    best[1].length +
    " eventi" +
    split +
    "."
  );
}
// A timestamp alone cannot establish that two observations belong to one rally.
export function opponentPattern(s: State, a: Hit[], all: Hit[]) {
  if (!s.report.special) return "";
  const byId = new Map(all.map((h) => [h.id, h]));
  const linked = errorsOf(a).filter(
    (h) => h.mate != null && byId.get(h.mate)?.c === 0,
  );
  const patterns = groupBy(
    linked.filter((h) => byId.get(h.mate)?.shot),
    (h) => {
      const opponent = byId.get(h.mate)!;
      return JSON.stringify([opponent.p, opponent.shot, h.z]);
    },
  );
  if (!patterns.length) return "";
  const g = patterns[0][1];
  const opponent = byId.get(g[0].mate)!;
  const zone = g[0].z;
  const [set, part] = groupBy(g, (h) => String(h.set + 1))[0];
  const kp = g.filter((h) => h.killer).length;
  const response = groupBy(
    g.filter((h) => h.shot),
    shotName,
  )[0];
  const detail =
    response && response[1].length >= 2
      ? " Risposta annotata: " + response[0] + " (" + response[1].length + ")."
      : "";
  const when =
    part.length >= 2
      ? " Di questi, " + part.length + " nel set " + set + "."
      : "";
  return (
    (g.length === 1 ? "Un episodio da verificare: " : "Attenzione: ") +
    g.length +
    " su " +
    byZone(linked, zone).length +
    " errori collegati in " +
    zones[zone].toLowerCase() +
    " in scambi con " +
    shotName(opponent).toLowerCase() +
    " di " +
    player(s, opponent.p) +
    "." +
    when +
    detail +
    (kp ? " Killer Point: " + kp + "." : "")
  );
}
function peak(a: Hit[]) {
  const windows = groupBy(
    a.filter((h) => h.elapsed != null),
    (h) => h.set + "-" + Math.floor(h.elapsed! / 600000),
  )
    .map(([, g]) => ({ g, bad: errorsOf(g) }))
    .filter(({ g, bad }) => g.length >= 4 && bad.length >= 3)
    .sort((a, b) => b.bad.length - a.bad.length || a.g.length - b.g.length);
  if (windows.length < 1) return "";
  const { g, bad } = windows[0];
  const [zone, items] = groupBy(bad, (h) => zones[h.z].toLowerCase())[0];
  const start = Math.floor(g[0].elapsed! / 600000) * 600000;
  return (
    "Set " +
    (g[0].set + 1) +
    ", " +
    duration(start) +
    "–" +
    duration(start + 600000) +
    ": " +
    mistakes(bad.length) +
    " su " +
    g.length +
    " eventi, " +
    items.length +
    " in " +
    zone +
    "."
  );
}
function links(a: Hit[]) {
  const pairs = a.filter((h) => h.mate != null);
  const kp = a.filter((h) => h.killer);
  if (!pairs.length && !kp.length) return "";
  return (
    "Scambi collegati: " +
    exchanges(pairs) +
    ". Killer Point: " +
    exchanges(kp) +
    ". Le associazioni si basano sui collegamenti manuali. Le quote descrivono gli eventi annotati."
  );
}
export function coaching(
  s: State,
  hits: Hit[],
  scores: number[][],
  ids: number[],
  personal = false,
  all = hits,
) {
  const teams = teamLabels(s);
  const groups = personal
    ? ids.map((i) => ({
        label: player(s, i),
        a: hits.filter((h) => h.p === i),
      }))
    : [0, 1]
        .filter((t) => ids.includes(t * 2))
        .map((t) => ({
          label: teams[t],
          a: hits.filter((h) => h.p >> 1 === t),
        }));
  const indices =
    scores.length <= 3
      ? scores.map((_, i) => i)
      : [0, scores.length - 2, scores.length - 1];
  const sets = indices.map((i) => {
    const data = hits.filter((h) => h.set === i);
    const last = data.at(-1);
    const timed =
      !!last &&
      data.every(
        (h, j) => h.elapsed != null && h.elapsed >= (data[j - 1]?.elapsed ?? 0),
      ) &&
      (last.elapsed ?? 0) >= 60000;
    const cut = timed
      ? Math.floor(last!.elapsed! / 2000) * 1000
      : Math.ceil(((last?.game ?? 0) + 1) / 2);
    const split = timed ? duration(cut) : "game " + (cut + 1);
    const compare = groups.some(({ a }) => {
      const g = a.filter((h) => h.set === i);
      const n = g.filter((h) => (timed ? h.elapsed! : h.game) < cut).length;
      return n >= 3 && g.length - n >= 3;
    });
    const title =
      "Set " +
      (i + 1) +
      (s.report.score ? "    " + scores[i].join(" – ") : "") +
      (compare
        ? "    /    Prima e dopo " + (timed ? split : "l’inizio del " + split)
        : "");
    return {
      title,
      text: groups
        .map(({ label, a }) =>
          segment(
            label,
            a.filter((h) => h.set === i),
            cut,
            timed,
          ),
        )
        .join("\n"),
    };
  });
  const targets = groups.map(({ label, a }) => ({
    title: label,
    text: [trend(a), advice(s, a, all, personal), run(a)]
      .filter(Boolean)
      .join("\n"),
  }));
  return { sets, targets, special: s.report.special ? links(hits) : "" };
}
