import { jsPDF } from "jspdf";
import {
  colors,
  reportPlayers,
  player,
  formats,
  rules,
  replay,
  teams,
  zones,
  type State,
  type Hit,
} from "./model";
export async function pdf(s: State, ai = "") {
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
  const doc = new jsPDF(),
    { sets, games, hits, over } = replay(s);
  const ids = reportPlayers(s, hits);
  const pages = over ? sets : [...sets, games];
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
    doc.setDrawColor("#dcecff").line(14, 32, 196, 32);
    doc.addImage(logo, "PNG", 14, 5, 68, 0, "brand");
    text(title, 14, 28, 15, true, "#102b4b");
    text(stamp, 172, 12, 9, false, "#102b4b");
    text(
      "Osservazioni selettive   /   " + doc.getNumberOfPages(),
      14,
      289,
      9,
      false,
      "#537290",
    );
    y = 40;
  }
  function room(n: number) {
    if (y + n > 281) page("Analisi · continua");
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
  page("Report partita");
  line(
    formats[s.fmt] +
      (s.fmt < 4 ? " · " + rules[s.rule] : "") +
      "   /   " +
      (over ? "Conclusa" : "Parziale"),
    true,
  );
  line(
    "Home - Away     " +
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
  if (opt.score && s.actions.some((a) => a.type === "game")) {
    page("Andamento manuale · Home - Away");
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
            (s.fmt >= 4 ? "punti" : "game") +
            " consecutivi: Home " +
            best[0] +
            ", Away " +
            best[1],
        );
      }
    };
    for (const a of s.actions) {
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
          (s.fmt < 4 ? " · Game " + (h.game + 1) : "") +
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
    const tips = opt.advice && !ai && a.some((h) => h.c === 2);
    if (!opt.individual && !opt.maps && !tips) continue;
    page(teams[Math.floor(i / 2)] + "  /  " + player(s, i).slice(0, 32));
    if (opt.maps) {
      doc
        .setFillColor("#136bb5")
        .rect(14, 38, 55, 110, "F")
        .setDrawColor("#ffffff");
      for (const d of [30.5, 100, 169.5])
        doc.line(14, 38 + d * 0.55, 69, 38 + d * 0.55);
      doc.line(41.5, 55, 41.5, 131);
      for (const h of a)
        doc
          .setFillColor(colors[h.c])
          .circle(14 + h.x * 5.5, 38 + h.y * 5.5, h.c === 2 ? 1.35 : 1, "FD");
      text("Posizioni iniziali · Home in alto", 77, 45, 11, true);
      ["Vincenti", "Errori forzati", "Errori non forzati"].forEach((n, j) => {
        doc.setFillColor(colors[j]).circle(79, 57 + j * 9, 2, "F");
        text(n + "   " + a.filter((h) => h.c === j).length, 85, 58 + j * 9);
      });
      y = 154;
    }
    if (tips) {
      const errors = a.filter((h) => h.c === 2);
      const key = (h: Hit) => zones[h.z] + (h.shot ? " · " + h.shot : "");
      const worst = errors
        .map(key)
        .sort(
          (a, b) =>
            errors.filter((h) => key(h) === b).length -
            errors.filter((h) => key(h) === a).length,
        )[0];
      if (worst) {
        line("Priorità di lavoro", true);
        const message =
          worst +
          " (" +
          errors.filter((h) => key(h) === worst).length +
          " errori non forzati). " +
          [
            "Prova volée controllate con bersagli ampi prima di cercare la chiusura.",
            "Allena lo split step e la scelta del momento per avanzare.",
            "Lavora sulla profondità e sul recupero della posizione dopo il colpo.",
          ][errors.find((h) => key(h) === worst)!.z];
        line(message);
      }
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
