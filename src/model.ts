export const zones = ["Attacco", "Transizione", "Difesa"];
export const formats = [
  "Al meglio dei 3 set",
  "1 set a 6",
  "1 set a 4",
  "1 set a 9",
  "Tie-break",
  "Super tie-break",
];
export const rules = ["Tie-break", "Super tie-break", "Senza tie-break"];
export const teams = ["Home", "Away"];
export const colors = ["#16c878", "#ffbf22", "#ff414b"];
export const catalog = [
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
  "Uscita di parete",
  "Controparete",
  "Altro",
];
export function variants(n: string) {
  const i = catalog.indexOf(n);
  return i === 8
    ? ["x3", "x4", "Dinamico"]
    : [4, 5, 6, 7, 13, 14].includes(i)
      ? ["Dritto", "Rovescio"]
      : [];
}
export type Hit = {
  x: number;
  y: number;
  p: number;
  z: number;
  c: number;
  shot: string;
  set: number;
  game: number;
};
export type Action =
  { type: "game" | "swap" | "set"; team?: number } | { type: "hit"; hit: Hit };
export const initial = {
  names: ["", "", "", ""],
  count: 4,
  fmt: 0,
  rule: 0,
  attack: 4,
  defense: 3,
  terrain: 0,
  theme: 0,
  shots: catalog.map((n) => ({ n, on: [true, true, true] })),
  actions: [] as Action[],
};
export type State = typeof initial;
export function replay(s: State) {
  let games = [0, 0],
    flipped = false;
  const sets: number[][] = [],
    hits: Hit[] = [],
    wins = [0, 0];
  for (const a of s.actions) {
    if (a.type === "swap") flipped = !flipped;
    if (a.type === "game") games[a.team!]++;
    if (a.type === "hit") hits.push(a.hit);
    if (a.type === "set") {
      sets.push(games);
      wins[Number(games[1] > games[0])]++;
      games = [0, 0];
    }
  }
  const over = sets.length > 0 && (s.fmt !== 0 || Math.max(...wins) === 2);
  return {
    games,
    flipped,
    sets,
    hits,
    over,
    score: over ? sets.at(-1)! : games,
  };
}
export const player = (s: State, i: number) =>
  s.names[i].trim() || "Giocatore " + (s.count === 2 ? i / 2 + 1 : i + 1);
