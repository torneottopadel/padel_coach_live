export const zones = ["Attacco", "Transizione", "Difesa"];
export const formats = [
  "Al meglio dei 3 set",
  "1 set a 6",
  "1 set a 4",
  "1 set a 9",
  "Tie-break",
  "Super tie-break",
  "Allenamento libero",
];
export const rules = ["Tie-break", "Super tie-break", "Senza tie-break"];
export const defaultTeams = ["Home", "Away"];
export const teamLabels = (s: State) =>
  defaultTeams.map((fallback, i) => s.teamNames?.[i]?.trim() || fallback);
export const colors = ["#16c878", "#ffbf22", "#ff414b"];
const legacy = [
  "Servizio",
  "Risposta al servizio",
  "Dritto",
  "Rovescio",
  "Pallonetto",
  "Volée",
  "Smorzata",
  "Stop volley",
  "Smash",
  "Víbora",
  "Bandeja",
  "Rullo",
  "Gancio",
  "Uscita di Parete",
  "Controparete",
  "Altro",
];
export const catalog = [
  "Bandeja",
  "Palla sui piedi",
  "Pallonetto",
  "Servizio",
  "Uscita di Parete",
  "Vibora",
  "Volee",
];
export const service = (n: string) => n.toLowerCase() === "servizio";
export function variants(n: string) {
  return service(n) ? ["Primo", "Secondo"] : [];
}
export const isTieBreak = (fmt: number) => fmt === 4 || fmt === 5;
export const defaultShot = (n: string) => ({
  n,
  on: [!service(n), !service(n), true],
});
export type Hit = {
  x: number;
  y: number;
  p: number;
  z: number;
  c: number;
  shot: string;
  set: number;
  game: number;
  elapsed?: number;
  change?: number;
  killer?: boolean;
  important?: boolean;
  // Replay metadata. IDs count original hit actions, including removed ones.
  id?: number;
  mate?: number;
  before?: number[];
  totalTime?: number;
};
export type Action =
  | { type: "link"; from: number; to: number }
  | { type: "unlink"; from: number }
  | { type: "subtract"; team: number }
  | { type: "remove"; index: number }
  | { type: "start" | "pause" | "resume" | "stop"; at: number }
  | { type: "set"; at?: number }
  | { type: "game" | "swap"; team?: number }
  | { type: "hit"; hit: Hit }
  | { type: "edit"; index: number; hit: Hit };
export const initial = {
  teamNames: ["", ""],
  names: ["", "", "", ""],
  notes: "",
  visibleMode: 0,
  lastN: 10,
  dotSize: 1,
  awake: true,
  haptic: true,
  report: {
    teams: true,
    sets: true,
    zones: true,
    shots: true,
    score: true,
    individual: true,
    maps: true,
    advice: true,
    history: false,
    special: true,
    notes: false,
  },
  observedTeam: -1,
  orientation: 0,
  fmt: 0,
  rule: 0,
  attack: 4,
  defense: 3,
  terrain: 0,
  theme: 0,
  catalogVersion: 3,
  shots: catalog.map(defaultShot),
  actions: [] as Action[],
};
export type State = typeof initial;
// Normalize the old presets without rewriting any recorded shot.
export function loadSession(data?: Partial<State>): State {
  const state = {
    ...initial,
    ...data,
    report: { ...initial.report, ...data?.report },
  };
  const key = (n: string) =>
    n
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  if (data?.shots && (data.catalogVersion ?? 0) < 2) {
    const kept = data.shots.filter(
      ({ n, on }) =>
        !legacy.includes(n) ||
        on.some((x) => !x) ||
        catalog.some((c) => key(c) === key(n)),
    );
    if (!kept.some((x) => key(x.n) === "palla sui piedi"))
      kept.push(defaultShot("Palla sui piedi"));
    state.shots = kept.map((x) => ({
      ...x,
      n: catalog.find((c) => key(c) === key(x.n)) ?? x.n,
    }));
  }
  if (
    (data?.catalogVersion ?? 0) < 3 &&
    !state.shots.some((x) => key(x.n.trim()) === "uscita di parete")
  )
    state.shots = [...state.shots, defaultShot("Uscita di Parete")];
  state.catalogVersion = 3;
  state.shots = state.shots
    .map((x) => (service(x.n) ? { n: x.n, on: [false, false, x.on[2]] } : x))
    .sort((a, b) => a.n.localeCompare(b.n, "it"));
  return state;
}
export const point = (h: Hit, horizontal: boolean, flip = false) => {
  const x = flip ? 10 - h.x : h.x,
    y = flip ? 20 - h.y : h.y;
  return horizontal ? [y * 5, 100 - x * 10] : [x * 10, y * 5];
};
// Keep corrections in the undo log. Ignore only the last matching award in the same set.
export function correctedActions(s: State) {
  const ignored = new Set<number>();
  const awards: number[][] = [[], []];
  s.actions.forEach((a, i) => {
    if (a.type === "set") {
      awards[0] = [];
      awards[1] = [];
    }
    if (a.type === "game") awards[a.team!].push(i);
    if (a.type === "subtract") {
      const last = awards[a.team].pop();
      if (last !== undefined) ignored.add(last);
      ignored.add(i);
    }
  });
  return ignored.size ? s.actions.filter((_, i) => !ignored.has(i)) : s.actions;
}
export function compatible(a: Hit, b: Hit) {
  return (
    a.id != null &&
    b.id != null &&
    a.mate == null &&
    b.mate == null &&
    a.set === b.set &&
    a.game === b.game &&
    a.p >> 1 !== b.p >> 1 &&
    (a.c === 0) !== (b.c === 0)
  );
}
export const dotColor = (h: Hit) => (h.killer ? "#080b10" : colors[h.c]);
export const exchanges = (hits: Hit[]) =>
  new Set(hits.map((h) => Math.min(h.id!, h.mate ?? Infinity))).size;
export function replay(s: State) {
  let serial = 0,
    previousMs: number | undefined = 0;
  const byId = new Map<number, Hit>();
  function unlink(h?: Hit) {
    if (h?.mate == null) return;
    const partner = byId.get(h.mate);
    if (partner) delete partner.mate;
    delete h.mate;
  }

  let start: number | null = null,
    last: number | null = null;
  let pausedAt: number | null = null,
    stopped = false;
  let change = 0;
  const segments = [{ games: [0, 0] }];
  let games = [0, 0],
    flipped = false;
  const sets: number[][] = [],
    hits: Hit[] = [],
    wins = [0, 0];
  for (const a of correctedActions(s)) {
    if (a.type === "start") start = a.at;
    if (a.type === "pause" || a.type === "stop") {
      pausedAt ??= a.at;
      stopped = a.type === "stop";
    }
    if (a.type === "resume" && pausedAt !== null) {
      if (start !== null) start += Math.max(0, a.at - pausedAt);
      pausedAt = null;
      stopped = false;
    }
    if (a.type === "swap") {
      flipped = !flipped;
      change++;
      segments.push({ games: [0, 0] });
    }
    if (a.type === "game") {
      games[a.team!]++;
      segments[change].games[a.team!]++;
    }
    if (a.type === "hit") {
      const h: Hit = {
        ...a.hit,
        id: serial++,
        mate: undefined,
        set: sets.length,
        change,
        game: games[0] + games[1],
        before: [...games],
        totalTime:
          previousMs != null && a.hit.elapsed != null
            ? previousMs + a.hit.elapsed
            : undefined,
      };
      hits.push(h);
      byId.set(h.id!, h);
    }
    if (a.type === "link") {
      const first = byId.get(a.from),
        second = byId.get(a.to);
      if (first && second && compatible(first, second)) {
        first.mate = a.to;
        second.mate = a.from;
        if (first.killer || second.killer) first.killer = second.killer = true;
      }
    }
    if (a.type === "unlink") unlink(byId.get(a.from));
    if (a.type === "remove") {
      const [removed] = hits.splice(a.index, 1);
      unlink(removed);
      byId.delete(removed.id!);
    }
    if (a.type === "edit") {
      const h = hits[a.index];
      const partner = h.mate == null ? undefined : byId.get(h.mate);
      if (partner && (partner.c === 0) === (a.hit.c === 0)) unlink(h);
      h.c = a.hit.c;
      h.shot = a.hit.shot;
      h.killer = !!a.hit.killer;
      if (partner && h.mate != null) partner.killer = h.killer;
    }
    if (a.type === "set") {
      last =
        start !== null && a.at !== undefined
          ? Math.max(0, (pausedAt ?? a.at) - start)
          : null;
      start = null;
      pausedAt = null;
      stopped = false;
      previousMs =
        last != null && previousMs != null ? previousMs + last : undefined;
      sets.push(games);
      if (games[0] !== games[1]) wins[Number(games[1] > games[0])]++;
      games = [0, 0];
    }
  }
  const over =
    s.fmt !== 6 &&
    sets.length > 0 &&
    (s.fmt !== 0 || sets.length >= 3 || Math.max(...wins) === 2);
  // Derive only after replay so unlinking removes the inherited flag.
  for (const h of hits)
    if (h.mate != null && byId.get(h.mate)?.important) h.important = true;
  return {
    games,
    segments,
    change,
    flipped,
    sets,
    hits,
    over,
    start,
    pausedAt,
    stopped,
    last,
    score: over ? sets.at(-1)! : games,
  };
}
export const player = (s: State, i: number) =>
  s.names[i].trim() || "Giocatore " + (i + 1);

// Keep previously recorded players available when the coach changes sides.
export function reportPlayers(s: State, hits: Hit[]) {
  return [0, 1, 2, 3].filter(
    (i) =>
      s.observedTeam < 0 ||
      Math.floor(i / 2) === s.observedTeam ||
      hits.some((h) => Math.floor(h.p / 2) === Math.floor(i / 2)),
  );
}

export const sections: Record<keyof State["report"], string> = {
  teams: "Schede di squadra",
  sets: "Analisi per set",
  zones: "Zone",
  shots: "Colpi",
  score: "Andamento del punteggio",
  individual: "Schede individuali",
  maps: "Mappe degli eventi",
  advice: "Suggerimenti tecnici",
  history: "Cronologia degli eventi",
  special: "Killer Point e collegamenti",
  notes: "Note dell’allenatore",
};
