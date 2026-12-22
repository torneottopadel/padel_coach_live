import { zones, type Hit } from "./model";
import { counts, type series } from "./insights";
const colors = ["#078451", "#e8a000", "#dc3548"];
export function chart(
  a: Hit[],
  rows: ReturnType<typeof series>,

  showZones = true,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 720;
  const c = canvas.getContext("2d")!;
  c.scale(2, 2);
  const label = (t: string, x: number, y: number, size = 14, bold = false) => {
    c.font = (bold ? "bold " : "") + size + "px Arial";
    c.fillStyle = "#113255";
    c.fillText(t, x, y);
  };
  c.fillStyle = "white";
  c.fillRect(0, 0, 620, 360);
  ["Vincenti", "Forzati", "Non forzati"].forEach((n, j) => {
    c.fillStyle = colors[j];
    c.fillRect(14 + j * 194, 12, 12, 12);
    label(n, 33 + j * 194, 24, 16, true);
  });
  (showZones ? zones : ["Totale"]).forEach((n, i) => {
    const b = showZones ? a.filter((h) => h.z === i) : a;
    const y = 49 + i * 39;
    label(n, 14, y + 10, 15, true);
    let x = 114;
    c.fillStyle = "#edf3fb";
    c.fillRect(x, y, 320, 11);
    counts(b).forEach((v, j) => {
      const w = (320 * v) / (b.length || 1);
      c.fillStyle = colors[j];
      c.fillRect(x, y, w, 11);
      x += w;
    });
    label(
      b.length
        ? counts(b).join(" / ") +
            "   ·   " +
            Math.round((b.length / a.length) * 100) +
            "%"
        : "—",
      448,
      y + 11,
      15,
    );
  });
  label("Conteggi per colore e quota degli eventi", 14, 164, 14);
  label("Eventi annotati", 14, 195, 16, true);
  if (!rows.length) {
    label("Nessun evento con orario disponibile", 14, 260);
    return canvas;
  }
  const values = rows.map((r) => counts(r.hits));
  const max = Math.max(2, ...values.flat());
  const X = (i: number) =>
    rows.length === 1 ? 310 : 52 + (i * 514) / (rows.length - 1);
  const Y = (v: number) => 309 - (v * 95) / max;
  for (const v of [0, Math.floor(max / 2), max]) {
    label(String(v), 10, Y(v) + 5);
    c.fillStyle = "#dbe5ed";
    c.fillRect(39, Y(v), 559, 1);
  }
  rows.forEach((r, i) => {
    c.textAlign = "center";
    label(r.label, X(i), 335, 13);
    if (!r.hits.length) label("—", X(i), 266);
  });
  c.textAlign = "left";
  colors.forEach((color, j) => {
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = 2.5;
    rows.forEach((r, i) => {
      if (!r.hits.length) return;
      const x = X(i) + (j - 1) * 7,
        y = Y(values[i][j]);
      if (rows[i - 1]?.hits.length) {
        c.beginPath();
        c.moveTo(X(i - 1) + (j - 1) * 7, Y(values[i - 1][j]));
        c.lineTo(x, y);
        c.stroke();
      }
      c.beginPath();
      c.arc(x, y, 4, 0, Math.PI * 2);
      c.fill();
    });
  });
  return canvas;
}
