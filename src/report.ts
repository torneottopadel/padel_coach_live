import { series, observations, type Period } from "./insights";
import { chart } from "./chart";
import { jsPDF } from "jspdf";
import {
  point,
  isTieBreak,
  colors,
  reportPlayers,
  player,
  formats,
  rules,
  replay,
  correctedActions,
  teamLabels,
  zones,
  type State,
  type Hit,
} from "./model";
export async function pdf(
  s: State,
  ai = "",
  selection?: { chosen: number[]; zone: number; unit: Period },
) {
  const teams = teamLabels(s);
  const opt = s.report;
  // Normalize the 16-bit brand PNG before jsPDF decodes its color channels.
  const image = new Image();
  image.src = "/Logo-Light.png";
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Impossibile preparare il logo PDF");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0);
  const logo = canvas.toDataURL("image/png");
  const doc = new jsPDF({
      orientation: s.orientation ? "landscape" : "portrait",
    }),
    { sets, games, hits, over, start } = replay(s);
  const width = doc.internal.pageSize.getWidth(),
    height = doc.internal.pageSize.getHeight();
  const ids = reportPlayers(s, hits);
  const current =
    games.some(Boolean) ||
    hits.some((h) => h.set === sets.length) ||
    start !== null;
  const pages = over || (sets.length && !current) ? sets : [...sets, games];
  const stamp = new Date().toLocaleDateString("it-IT");
  let y = 0;
  function text(
    t: string,
    x: number,
    top: number,
    size = 10,
    bold = false,
    color = "#152c47",
  ) {
    doc
      .setTextColor(color)
      .setFont("helvetica", bold ? "bold" : "normal")
      .setFontSize(size)
      .text(t, x, top);
  }
  function page(title: string) {
    if (y) doc.addPage();
    doc.setDrawColor("#dcecff").line(14, 32, width - 14, 32);
    doc.addImage(logo, "PNG", 14, 5, 68, 0, "brand");
    doc.setFont("helvetica", "bold").setFontSize(15);
    text(
      title,
      14,
      28,
      Math.min(15, (15 * 180) / doc.getTextWidth(title)),
      true,
      "#102b4b",
    );
    text(stamp, width - 38, 12, 9, false, "#102b4b");
    text(
      "Osservazioni selettive   /   " + doc.getNumberOfPages(),
      14,
      height - 8,
      9,
      false,
      "#537290",
    );
    y = 40;
  }
  function room(n: number) {
    if (y + n > height - 16) page("Analisi · continua");
  }
  function line(t: string, b = false) {
    doc.setFont("helvetica", b ? "bold" : "normal").setFontSize(b ? 12 : 10);
    for (const l of doc.splitTextToSize(t, 180)) {
      room(8);
      text(l, 14, y, b ? 12 : 10, b, b ? "#075ab4" : "#19344e");
      y += b ? 8 : 6;
    }
  }
  function head(t: string) {
    room(24);
    y += 4;
    line(t, true);
    row("Eventi", [], true);
  }
  function row(n: string, a: Hit[], header = false) {
    room(8);
    const counts = colors.map((_, c) => a.filter((h) => h.c === c).length);
    const cells = header
      ? [n, "Totali", "Vincenti", "Forzati", "Non forzati", "Saldo"]
      : [n, a.length, ...counts, counts[0] - counts[1] - counts[2]];
    doc
      .setFillColor(header ? "#dcecff" : "#f3f7fa")
      .rect(14, y - 5, 182, 7, "F");
    cells.forEach((v, i) =>
      text(
        String(v).slice(0, 48),
        [16, 87, 105, 127, 148, 177][i],
        y,
        i === 0 && n.length > 32 ? 7 : 9,
        header,
      ),
    );
    y += 8;
  }
  function groups(a: Hit[], key: (h: Hit) => string) {
    for (const n of new Set(a.map(key)))
      row(
        n,
        a.filter((h) => key(h) === n),
      );
  }

  function court(a: Hit[], personal = false) {
    const wide = !!s.orientation;
    const w = wide ? 176 : 68,
      h = wide ? 88 : 136;
    room(h + 16);
    const x = 14,
      top = y + 2;
    doc.setFillColor("#126ac1").rect(x, top, w, h, "F").setDrawColor("#ffffff");
    const edge = (u: number, v: number) =>
      wide ? [x + w * v, top + h * (1 - u)] : [x + w * u, top + h * v];
    function stripe(v: number, to: number, color: string) {
      const [x0, y0] = edge(0, v),
        [x1, y1] = edge(1, to);
      doc
        .setFillColor(color)
        .rect(
          Math.min(x0, x1),
          Math.min(y0, y1),
          Math.abs(x1 - x0),
          Math.abs(y1 - y0),
          "F",
        );
    }
    stripe(s.defense / 20, 1 - s.defense / 20, "#2479c9");
    stripe(0.5 - s.attack / 20, 0.5 + s.attack / 20, "#3589d8");
    for (const d of [0.15, 0.5, 0.85]) {
      const [x0, y0] = edge(0, d),
        [x1, y1] = edge(1, d);
      doc.setLineWidth(d === 0.5 ? 0.7 : 0.3).line(x0, y0, x1, y1);
    }
    const [l, t] = edge(0.5, 0.15),
      [r, b] = edge(0.5, 0.85);
    doc.setLineWidth(0.3).line(l, t, r, b);
    for (const hit of a) {
      const [u, v] = point(hit, wide);
      doc
        .setFillColor(colors[hit.c])
        .circle(
          x + (u * w) / 100,
          top + (v * h) / 100,
          wide ? 1.8 : 1.35,
          "FD",
        );
    }
    const left = x + w + 7;
    text("Posizioni iniziali", left, top + 6, 11, true);
    if (!personal) {
      text(teams[0] + (wide ? " a sinistra" : " in alto"), left, top + 14, 9);
      text(teams[1] + (wide ? " a destra" : " in basso"), left, top + 21, 9);
    }
    ["Vincenti", "Forzati", "Non forzati"].forEach((n, j) => {
      doc.setFillColor(colors[j]).circle(left + 2, top + 32 + j * 9, 2, "F");
      text(
        n + "   " + a.filter((h) => h.c === j).length,
        left + 8,
        top + 33 + j * 9,
      );
    });
    if (!personal) {
      const ids = wide ? [1, 0, 3, 2] : [0, 1, 2, 3];
      const positions = wide
        ? [
            "Sinistra in alto",
            "Sinistra in basso",
            "Destra in alto",
            "Destra in basso",
          ]
        : [
            "Alto a sinistra",
            "Alto a destra",
            "Basso a sinistra",
            "Basso a destra",
          ];
      ids.forEach((id, j) => {
        const label = positions[j] + " · " + player(s, id);
        doc.setFont("helvetica", "normal").setFontSize(9);
        text(
          label,
          left,
          top + 62 + j * 7,
          Math.min(9, (9 * (width - left - 12)) / doc.getTextWidth(label)),
        );
      });
    }
    y += h + 12;
  }
  function visual(
    a: Hit[],
    unit: Period,

    showZones: boolean,
  ) {
    const rows = series(s, a, unit);
    for (let j = 0; j < Math.max(1, rows.length); j += 10) {
      room(123);
      line(player(s, a[0].p).slice(0, 30) + " / " + unit, true);
      const pic = chart(a, rows.slice(j, j + 10), showZones);
      doc.addImage(pic.toDataURL(), "PNG", 14, y, 182, 106, undefined, "FAST");
      y += 114;
    }
    if (unit === "10 minuti")
      line(
        "Minuti dall’avvio del set. Eventi senza orario esclusi dalla curva: " +
          a.filter((h) => h.elapsed == null).length,
      );
    return rows;
  }
  if (selection) {
    for (const i of selection.chosen) {
      const a = hits.filter(
        (h) => h.p === i && (selection.zone < 0 || h.z === selection.zone),
      );
      page(
        player(s, i).slice(0, 32) +
          " / " +
          (zones[selection.zone] ?? "Tutte le zone"),
      );
      if (!a.length) {
        line("Nessuna annotazione.");
        continue;
      }
      court(a, true);
      const rows = visual(a, selection.unit, true);
      line(
        "Solo eventi annotati. Il giallo include le note. I vuoti indicano periodi senza dati.",
      );
      for (const note of observations(a, rows)) line(note);
      head("Zone");
      groups(a, (h) => zones[h.z]);
    }
    doc.save("Padel-Coach-Live-Schede.pdf");
    return;
  }
  page("Report partita");
  line(
    formats[s.fmt] +
      (s.fmt < 4 ? " · " + rules[s.rule] : "") +
      "   /   " +
      (over ? "Conclusa" : "Parziale"),
    true,
  );
  line(
    teams.join(" - ") +
      "     " +
      pages
        .map((g, i) => "Set " + (i + 1) + "   " + g.join(" - "))
        .join("      "),
  );
  line(
    "Solo eventi annotati. Il saldo sottrae entrambi i tipi di errore ai vincenti. Le note gialle sono conteggiate come errori forzati.",
  );
  if (ids.length === 2) line("Squadra osservata: " + teams[s.observedTeam]);
  if (opt.teams) {
    head("Squadre e giocatori");
    for (let t = 0; t < 2; t++) {
      if (!ids.includes(t * 2)) continue;
      row(
        teams[t],
        hits.filter((h) => Math.floor(h.p / 2) === t),
      );
      for (const i of ids.filter((i) => Math.floor(i / 2) === t))
        row(
          player(s, i),
          hits.filter((h) => h.p === i),
        );
    }
  }
  if (opt.maps && hits.length) {
    page("Campo completo");
    court(hits);
  }
  if (opt.teams && opt.zones) {
    for (const t of [0, 1]) {
      const teamHits = hits.filter((h) => h.p >> 1 === t);
      if (!teamHits.length) continue;
      room(52);
      head(teams[t] + " · Zone");
      groups(teamHits, (h) => zones[h.z]);
    }
  }
  if (opt.sets) {
    head("Per set");
    pages.forEach((_, i) =>
      row(
        "Set " + (i + 1),
        hits.filter((h) => h.set === i),
      ),
    );
  }
  if (opt.zones) {
    head("Zone");
    groups(hits, (h) => zones[h.z]);
  }
  if (opt.shots) {
    head("Colpi · inclusi servizio e risposta se annotati");
    groups(hits, (h) => h.shot || "Non specificato");
  }
  if (opt.score && correctedActions(s).some((a) => a.type === "game")) {
    page("Andamento manuale");
    line(teams.join(" - "), true);
    let set = 1,
      g = [0, 0],
      prev = -1,
      run = 0,
      best = [0, 0],
      seq: string[] = [];
    const flush = () => {
      if (seq.length) {
        line("Set " + set, true);
        line(seq.join("   /   "));
        line(
          "Serie massima " +
            (isTieBreak(s.fmt) ? "punti" : "game") +
            " consecutivi: " +
            teams[0] +
            " " +
            best[0] +
            ", " +
            teams[1] +
            " " +
            best[1],
        );
      }
    };
    for (const a of correctedActions(s)) {
      if (a.type === "set") {
        flush();
        set++;
        g = [0, 0];
        prev = -1;
        best = [0, 0];
        seq = [];
      }
      if (a.type === "game") {
        const t = a.team!;
        g[t]++;
        seq.push(g.join("-"));
        run = t === prev ? run + 1 : 1;
        best[t] = Math.max(best[t], run);
        prev = t;
      }
    }
    flush();
  }
  if (opt.notes && s.notes.trim()) {
    line("Note dell’allenatore", true);
    line(s.notes);
  }
  if (opt.history && hits.length) {
    page("Cronologia degli eventi");
    hits.forEach((h, i) =>
      line(
        i +
          1 +
          ". Set " +
          (h.set + 1) +
          (!isTieBreak(s.fmt) ? " · Game " + (h.game + 1) : "") +
          " · " +
          player(s, h.p) +
          " · " +
          zones[h.z] +
          " · " +
          ["Vincente", "Forzato", "Non forzato"][h.c] +
          " · " +
          (h.shot || "Colpo non indicato"),
      ),
    );
  }
  if (opt.advice && ai) {
    page("Analisi IA · OpenAI");
    for (const i of ids) line("Giocatore " + (i + 1) + " · " + player(s, i));
    line(ai.replace(/[–—]/g, "-").replace(/[^\x20-\x7e\xa0-\xff\n]/g, " "));
  }
  for (const i of ids) {
    const a = hits.filter((h) => h.p === i);
    if (!a.length) continue;
    const tips = opt.advice;
    if (!opt.individual && !opt.maps && !tips) continue;
    page(teams[Math.floor(i / 2)] + "  /  " + player(s, i).slice(0, 32));
    if (opt.maps) court(a);
    if (opt.individual) {
      visual(a, "Game", opt.zones);
      if (opt.sets && new Set(a.map((h) => h.set)).size > 1)
        visual(a, "Set", opt.zones);
    }
    if (tips) {
      room(28);
      line("Osservazioni · " + player(s, i), true);
      for (const note of observations(a, series(s, a, "Game"))) line(note);
    }
    if (opt.individual) {
      head("Riepilogo individuale");
      row(player(s, i), a);
      if (opt.zones) {
        head("Zone");
        groups(a, (h) => zones[h.z]);
      }
      if (opt.sets) {
        head("Set");
        groups(a, (h) => "Set " + (h.set + 1));
      }
      if (opt.shots) {
        head("Colpi");
        groups(a, (h) => h.shot || "Non specificato");
      }
    }
  }
  doc.save("Padel-Coach-Live-" + stamp.replaceAll("/", "-") + ".pdf");
}
