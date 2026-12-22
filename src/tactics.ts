import { type State, type Hit, player, zones } from "./model";

function key(h: Hit) {
  return h.shot
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
const overhead = (h: Hit) => ["bandeja", "vibora"].includes(key(h));
const name = (h: Hit) => (key(h) === "vibora" ? "víbora" : key(h));
const when = (h: Hit) => "Set " + (h.set + 1) + ", game " + (h.game + 1);
export function tactics(s: State, a: Hit[], all: Hit[], individual: boolean) {
  const index = new Map(all.map((h) => [h.id, h]));
  const groups = new Map<string, { h: Hit; other?: Hit; rank: number }[]>();
  const heavy = (h: Hit) =>
    !!(
      h.important ||
      (h.mate != null && index.get(h.mate)?.important) ||
      (s.report.special && h.killer)
    );
  for (const h of a) {
    const other =
      s.report.special && h.mate != null ? index.get(h.mate) : undefined;
    let kind = "",
      rank = 0;
    if (
      h.c &&
      h.z === 1 &&
      key(h) === "palla sui piedi" &&
      other?.c === 0 &&
      overhead(other)
    ) {
      kind = "feet";
      rank = 120;
    } else if (
      !h.c &&
      overhead(h) &&
      other?.c &&
      other.z === 1 &&
      key(other) === "palla sui piedi"
    ) {
      kind = "target";
      rank = 55;
    } else if (h.c && overhead(h) && (h.z !== 0 || heavy(h))) {
      kind = "high";
      rank = 70 + h.z;
    } else if (h.c && key(h) === "uscita di parete") {
      kind = "wall";
      rank = heavy(h) ? 70 : 40;
    } else continue;
    const group = [kind, name(h), h.z, other ? name(other) : "", other?.p].join(
      "|",
    );
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push({ h, other, rank: rank + (heavy(h) ? 35 : 0) });
  }
  const cues = [...groups]
    .map(([group, list]) => {
      const kind = group.split("|")[0];
      list.sort((a, b) => b.rank - a.rank);
      const { h, other, rank } = list[0];
      const n = list.length,
        k = list.filter((x) => heavy(x.h)).length;
      const actor = individual ? "" : player(s, h.p) + " · ";
      const start =
        actor +
        when(h) +
        (heavy(h)
          ? h.killer && s.report.special
            ? " · Killer Point"
            : " · Punto importante"
          : "") +
        ". ";
      const repeat =
        n > 1
          ? " " +
            n +
            " episodi di questo tipo" +
            (k ? ", di cui " + k + " su punti importanti" : "") +
            "."
          : "";
      let advice = "";
      if (kind === "feet") {
        advice =
          "Palla sui piedi in transizione sulla " +
          name(other!) +
          " di " +
          player(s, other!.p) +
          ". " +
          (individual
            ? "Completa la salita prima dell’impatto o resta dietro. Fermati in split step per non ricevere in corsa."
            : "Allenate la salita insieme. Se il pallonetto è corto, arrestatevi prima del colpo avversario.");
      } else if (kind === "target") {
        advice =
          "La " +
          name(h) +
          " sui piedi di " +
          player(s, other!.p) +
          " in transizione ha portato al punto. " +
          (individual
            ? "Ripeti la direzione quando vedi l’avversario in avanzamento. Privilegia la precisione."
            : "Cercate chi sta avanzando e coprite insieme la risposta corta.");
      } else if (kind === "wall") {
        advice =
          "Errore sull’uscita di parete. " +
          (heavy(h)
            ? "La priorità sul punto decisivo è restare nello scambio. "
            : "") +
          (individual
            ? "Se la palla esce bassa, scegli un pallonetto alto e profondo. Accelera solo se puoi colpire in equilibrio."
            : "Se il rimbalzo non offre spazio, usate il pallonetto per recuperare posizione insieme.");
      } else {
        advice =
          "Errore sulla " +
          name(h) +
          " in " +
          zones[h.z].toLowerCase() +
          ". " +
          (h.z === 2
            ? individual
              ? "Da così dietro, se puoi, lascia rimbalzare e ricostruisci con un pallonetto."
              : "Da fondo campo datevi tempo con un pallonetto prima di risalire."
            : h.z === 1
              ? individual
                ? "Sistema prima i piedi. Cerca profondità con margine e completa la salita dopo il colpo."
                : "Rallentate la palla e avanzate insieme solo dopo un colpo profondo."
              : individual
                ? "Per tenere la rete, riduci la velocità e cerca profondità con margine."
                : "Conservate la rete giocando profondo e coprite il centro.");
      }
      return {
        kind,
        rank: rank + Math.min(n - 1, 8),
        text: start + advice + repeat,
      };
    })
    .sort((a, b) => b.rank - a.rank);
  const totals = zones.map((_, z) => a.filter((h) => h.z === z).length);
  const middle = totals[1];
  const transition =
    middle > Math.max(totals[0], totals[2]) && a.length >= 3
      ? "Transizione: " +
        middle +
        " su " +
        a.length +
        " annotazioni (" +
        Math.round((100 * middle) / a.length) +
        "%), contro " +
        totals[0] +
        " in attacco e " +
        totals[2] +
        " in difesa. " +
        (individual
          ? "Con un buon pallonetto arriva fino a rete. Se è corto, resta dietro."
          : "Concordate la salita in base alla profondità del pallonetto.")
      : "";
  return [
    cues[0]?.text,
    cues.find((c) => c.kind !== cues[0]?.kind)?.text,
    transition,
  ]
    .filter(Boolean)
    .join("\n");
}
