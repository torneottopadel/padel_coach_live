import { counts, series, type Period } from "./insights";
import { coaching, groupBy, shotName, advice, trend, byZone } from "./coaching";
import { duration } from "./SetClock";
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
  exchanges,
  dotColor,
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
  const opt = selection
    ? {
        ...s.report,
        individual: true,
        teams: false,
        sets: true,
        zones: true,
        shots: true,
        maps: true,
        advice: true,
        history: false,
        notes: false,
      }
    : s.report;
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
    { sets, games, hits: all, over, start } = replay(s);
  const width = doc.internal.pageSize.getWidth(),
    height = doc.internal.pageSize.getHeight();
  const ids = selection?.chosen ?? reportPlayers(s, all);
  const hits = selection
    ? all.filter(
        (h) =>
          ids.includes(h.p) && (selection.zone < 0 || selection.zone === h.z),
      )
    : all;
  const current =
    games.some(Boolean) ||
    hits.some((h) => h.set === sets.length) ||
    start !== null;
  const pages = over || (sets.length && !current) ? sets : [...sets, games];
  const wide = !!s.orientation,
    m = 12,
    W = width - 2 * m,
    R = width - m,
    F = height - 12;
  const ink = "#102844",
    blue = "#075aca",
    muted = "#4a6481",
    soft = "#edf4fb",
    line = "#d6e3f0";
  const palette = ["#05855b", "#996000", "#ce3446"];
  const scores = pages.map((g) => g.join("-")).join("    ");
  const match = teams.join("  /  ");
  let pageNo = 0;
  const font = (size: number, bold = false, color = ink) =>
    doc
      .setFont("helvetica", bold ? "bold" : "normal")
      .setFontSize(size)
      .setTextColor(color);
  function txt(
    t: string,
    x: number,
    y: number,
    size = 10,
    bold = false,
    color = ink,
    max = W,
    align: "left" | "right" | "center" = "left",
  ) {
    font(size, bold, color);
    const cap = Math.min(
      size,
      (size * max) / Math.max(0.1, doc.getTextWidth(t)),
    );
    doc.setFontSize(Math.max(7, cap));
    if (cap < 7) t = doc.splitTextToSize(t, max - 4)[0] + "…";
    doc.text(t, x, y, { align });
  }
  function block(
    t: string,
    x: number,
    y: number,
    w: number,
    h: number,
    size = 11,
    bold = false,
    color = ink,
  ) {
    let lines: string[] = [];
    do {
      font(size, bold, color);
      lines = doc.splitTextToSize(t, w);
      if (lines.length * size * 0.455 <= h || size <= 7) break;
      size -= 0.25;
    } while (true);
    const limit = Math.max(1, Math.floor(h / (size * 0.455)));
    if (lines.length > limit) {
      lines.length = limit;
      lines[limit - 1] = lines[limit - 1].slice(0, -3) + "…";
    }
    doc.text(lines, x, y + size * 0.34, { lineHeightFactor: 1.28 });
  }
  function rule(x: number, y: number, w: number) {
    doc
      .setDrawColor(line)
      .setLineWidth(0.3)
      .line(x, y, x + w, y);
  }
  function box(x: number, y: number, w: number, h: number, c = soft) {
    doc.setFillColor(c).roundedRect(x, y, w, h, 2.4, 2.4, "F");
  }
  function page(label: string, title: string, sub: string) {
    if (pageNo++) doc.addPage();
    doc.addImage(logo, "PNG", m, 6, 51, 0, "logo");
    txt(label.toUpperCase(), R, 13, 9, true, blue, W - 60, "right");
    rule(m, 18, W);
    txt(title, m, 30, 22, true, ink, W * 0.66);
    if (opt.score) txt(scores, R, 29, 14, true, blue, W * 0.33, "right");
    txt(sub, m, 37, 10, false, muted);
    rule(m, F, W);
    txt(
      "Solo eventi annotati. Il giallo include le note. Tempi dal via del set.",
      m,
      F + 6,
      8,
      false,
      muted,
      W - 24,
    );
    txt(String(pageNo).padStart(2, "0"), R, F + 6, 9, true, blue, 16, "right");
  }
  function court(a: Hit[], x: number, y: number, w: number, h: number) {
    const pos = (u: number, v: number) =>
      wide ? [x + w * v, y + h * (1 - u)] : [x + w * u, y + h * v];
    function stripe(v: number, to: number, c: string) {
      const [x0, y0] = pos(0, v),
        [x1, y1] = pos(1, to);
      doc
        .setFillColor(c)
        .rect(
          Math.min(x0, x1),
          Math.min(y0, y1),
          Math.abs(x1 - x0),
          Math.abs(y1 - y0),
          "F",
        );
    }
    stripe(0, 1, "#1265b8");
    stripe(s.defense / 20, 1 - s.defense / 20, "#2479c9");
    stripe(0.5 - s.attack / 20, 0.5 + s.attack / 20, "#398ddb");
    doc.setDrawColor("#ffffff");
    for (const d of [0.15, 0.5, 0.85]) {
      const [x0, y0] = pos(0, d),
        [x1, y1] = pos(1, d);
      doc.setLineWidth(d === 0.5 ? 0.7 : 0.3).line(x0, y0, x1, y1);
    }
    const [l, t] = pos(0.5, 0.15),
      [r, b] = pos(0.5, 0.85);
    doc.setLineWidth(0.3).line(l, t, r, b);
    for (const hit of a) {
      const [u, v] = point(hit, wide);
      doc
        .setFillColor(dotColor(hit))
        .circle(
          x + (u * w) / 100,
          y + (v * h) / 100,
          hit.killer ? 1.8 : 1.32,
          "FD",
        );
    }
    const labels = wide ? [1, 3, 0, 2] : [0, 1, 2, 3];
    labels.forEach((id, j) => {
      if (!ids.includes(id)) return;
      txt(
        player(s, id),
        x + (j % 2 ? 0.75 : 0.25) * w,
        j < 2 ? y - 2 : y + h + 5,
        9,
        true,
        ink,
        w * 0.48,
        "center",
      );
    });
  }
  function table(
    title: string,
    rows: [string, Hit[]][],
    x: number,
    y: number,
    w: number,
    h: number,
  ) {
    if (!rows.length) return;
    const cols = [0.54, 0.68, 0.82, 0.96];
    txt(title, x, y, 10, true, blue, w * 0.5);
    ["Tot.", "V", "F", "NF"].forEach((n, i) =>
      txt(
        n,
        x + w * cols[i],
        y,
        8,
        true,
        i ? palette[i - 1] : muted,
        w * 0.12,
        "right",
      ),
    );
    const step = Math.min(11, (h - 3) / rows.length);
    rows.forEach(([n, g], i) => {
      const top = y + 2 + i * step;
      rule(x, top, w);
      txt(
        n,
        x,
        top + step * 0.67,
        Math.min(10, step * 1.6),
        false,
        ink,
        w * 0.42,
      );
      [g.length, ...counts(g)].forEach((v, j) =>
        txt(
          String(v),
          x + w * cols[j],
          top + step * 0.67,
          10,
          true,
          j ? palette[j - 1] : ink,
          w * 0.12,
          "right",
        ),
      );
    });
  }
  function stats(a: Hit[], title: string, subtitle: string, team: boolean) {
    page(team ? "Squadra" : "Giocatore", title, subtitle);
    const metrics = [
      ["Eventi", a.length],
      ["Vincenti", counts(a)[0]],
      ["Forzati", counts(a)[1]],
      ["Non forzati", counts(a)[2]],
    ];
    if (opt.special)
      metrics.push(
        ["Killer Point", exchanges(a.filter((h) => h.killer))],
        ["Collegati¹", exchanges(a.filter((h) => h.mate != null))],
      );
    const step = (W + 2) / metrics.length;
    metrics.forEach(([k, v], i) => {
      box(m + i * step, 42, step - 2, 18);
      txt(String(k), m + 3 + i * step, 48, 8, true, muted, step - 6);
      txt(String(v), m + 3 + i * step, 56.5, 16, true, palette[i - 1] ?? ink);
    });
    const cw = wide ? 130 : 68,
      ch = wide ? 65 : 136;
    const right = opt.maps ? m + cw + 9 : m,
      rw = R - right;
    if (opt.maps) court(a, m, 71, cw, ch);
    let zoneY = 72;
    if (opt.zones) {
      zones.forEach((zone, i) => {
        const g = byZone(a, i),
          v = counts(g),
          y = zoneY + i * 9;
        txt(zone, right, y, 9, true, ink, rw * 0.27);
        let x = right + rw * 0.29;
        const span = rw * 0.41;
        doc.setFillColor(soft).rect(x, y - 2.9, span, 3, "F");
        v.forEach((n, j) => {
          if (n) {
            const l = (n * span) / g.length;
            doc.setFillColor(colors[j]).rect(x, y - 2.9, l, 3, "F");
            x += l;
          }
        });
        txt(v.join("  /  "), R, y, 9, true, ink, rw * 0.28, "right");
      });
      zoneY += 32;
    }
    const setRows: [string, Hit[]][] = pages.map((_, i) => [
      "Set " + (i + 1),
      a.filter((h) => h.set === i),
    ]);
    const combine = (
      rows: [string, Hit[]][],
      max: number,
      label: string,
    ): [string, Hit[]][] =>
      rows.length <= max
        ? rows
        : [
            ...rows.slice(0, max - 1),
            [label, rows.slice(max - 1).flatMap((r) => r[1])],
          ];
    const unit = selection?.unit;
    const periodRows: [string, Hit[]][] =
      unit && unit !== "Set"
        ? series(s, a, unit)
            .filter((r) => r.hits.length)
            .map((r) => [r.label, r.hits])
        : setRows;
    if (opt.sets)
      table(
        unit ?? "Per set",
        combine(periodRows, wide ? 5 : 6, "Altri periodi"),
        right,
        zoneY,
        rw,
        wide ? 39 : 45,
      );
    const sy = wide ? 149 : 157;
    const shots = combine(groupBy(a, shotName), 7, "Altri colpi");
    if (opt.shots)
      table(
        "Colpi",
        shots,
        wide ? m : right,
        sy,
        wide ? cw : rw,
        wide ? 42 : 59,
      );
    const tx = wide ? right : m,
      tw = wide ? rw : W,
      ty = wide ? 147 : 221;
    const intro = trend(a);
    const cue = advice(s, a, all, !team);
    const decisive = a.filter((h) => h.important || (opt.special && h.killer));
    const extra = decisive.length
      ? "Punti importanti" +
        (opt.special && decisive.some((h) => h.killer)
          ? " (inclusi Killer Point)"
          : "") +
        " · Vinti: " +
        decisive.filter((h) => !h.c).length +
        " · Persi: " +
        decisive.filter((h) => h.c).length +
        "."
      : "";
    if (opt.advice) {
      box(tx, ty, tw, F - ty - 9, "#e7f2ff");
      txt("Indicazione tecnica", tx + 4, ty + 7, 10, true, blue);
      block(
        cue + "\n" + intro + " " + extra,
        tx + 4,
        ty + 10,
        tw - 8,
        F - ty - 22,
        wide ? 10.5 : 12,
      );
    }
    txt(
      "V = vincenti    F = forzati    NF = non forzati" +
        (opt.special
          ? "     Nero = Killer Point    ¹ Scambi collegati, contati una volta."
          : ""),
      m,
      F - 3,
      8,
      false,
      muted,
    );
  }
  const heading =
    match +
    (selection ? "    /    " + (zones[selection.zone] ?? "Tutte le zone") : "");
  if (opt.advice) {
    page(
      "Coaching   /   " + formats[s.fmt],
      "Lettura della partita",
      heading +
        "     ·     " +
        hits.length +
        " eventi annotati" +
        (over ? "" : "     ·     Parziale"),
    );
    const story = coaching(s, hits, pages, ids, !!selection, all);
    const leftW = wide ? W * 0.53 : W;
    const yEnd = wide ? F - 23 : 143;
    const row = (yEnd - 46) / story.sets.length;
    story.sets.forEach(({ title, text }, i) => {
      const y = 46 + i * row;
      txt(title, m, y + 3, 12, true, blue);
      block(text, m, y + 6, leftW, row - 10, wide ? 11.2 : 11);
      if (i < story.sets.length - 1) rule(m, y + row - 3, leftW);
    });
    const x = wide ? m + leftW + 9 : m,
      y = wide ? 43 : 146,
      w = R - x;
    const step = (F - y - 19) / story.targets.length;
    story.targets.forEach(({ title, text }, i) => {
      const top = y + i * step;
      box(x, top, w, step - 4);
      txt(
        title + "   /   In allenamento",
        x + 5,
        top + 9,
        12,
        true,
        blue,
        w - 10,
      );
      block(text, x + 5, top + 13, w - 10, step - 21, 11);
    });
    rule(m, F - 18, W);
    block(
      story.special ||
        "F = forzati, NF = non forzati. Quote sugli eventi annotati. Il confronto divide a metà il tempo fino all’ultima annotazione del set o, senza tempi utili, i game osservati. Pochi eventi rendono instabili le percentuali.",
      m,
      F - 15,
      W,
      12,
      10,
      false,
      muted,
    );
  }
  if (opt.teams)
    for (const t of [0, 1]) {
      if (!ids.includes(t * 2)) continue;
      const a = hits.filter((h) => h.p >> 1 === t);
      stats(
        a,
        teams[t],
        player(s, t * 2) +
          "   /   " +
          player(s, t * 2 + 1) +
          "      ·      " +
          match,
        true,
      );
    }
  if (opt.individual)
    for (const i of ids)
      stats(
        hits.filter((h) => h.p === i),
        player(s, i),
        teams[i >> 1] + "     /     " + heading,
        false,
      );
  function appendix(title: string, paragraphs: string[]) {
    let y = F;
    for (const p of paragraphs) {
      font(11);
      for (const l of doc.splitTextToSize(p, W)) {
        if (y + 7 > F) {
          page("Approfondimento", title, heading);
          y = 48;
        }
        txt(l, m, y, 11);
        y += 5.5;
      }
      y += 2;
    }
  }
  if (opt.notes && s.notes.trim()) appendix("Note del coach", [s.notes]);
  if (ai)
    appendix("Analisi IA", [
      ...ids.map((i) => "Giocatore " + (i + 1) + " · " + player(s, i)),
      ai,
    ]);
  if (opt.history)
    appendix(
      "Cronologia degli eventi",
      hits.map((h) =>
        [
          "Set " + (h.set + 1),
          (isTieBreak(s.fmt) ? "Punto " : "Game ") + (h.game + 1),
          h.before?.join("-"),
          h.elapsed != null ? duration(h.elapsed) : "",
          player(s, h.p),
          zones[h.z],
          shotName(h),
          ["Vincente", "Forzato", "Non forzato"][h.c],
          h.killer ? "Killer Point" : h.important ? "Punto importante" : "",
          h.mate != null
            ? "Collegato a " + player(s, all.find((v) => v.id === h.mate)!.p)
            : "",
        ]
          .filter(Boolean)
          .join("   ·   "),
      ),
    );
  if (!pageNo) stats(hits, "Riepilogo", heading, true);
  doc.save(selection ? "Padel-Coach-Live-Schede.pdf" : "Padel-Coach-Live.pdf");
}
