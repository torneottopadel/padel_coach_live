import { createServer } from "vite";
import assert from "node:assert/strict";
import test from "node:test";
test("Coaching: associazioni esplicite, zone e variazioni a parità di errori", async () => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  });
  try {
    const { initial } = await vite.ssrLoadModule("/src/model.ts");
    const { coaching, opponentPattern } =
      await vite.ssrLoadModule("/src/coaching.ts");
    const s = { ...initial, names: ["A", "B", "Luca", "D"] };
    const a = Array.from({ length: 10 }, (_, i) => ({
      id: i,
      p: 0,
      set: 0,
      game: i,
      z: 2,
      c: [0, 1, 6, 7].includes(i) ? 2 : 0,
      elapsed: i * 60000,
      shot: "Pallonetto",
    }));
    a[5].elapsed = 260000;
    assert.equal(opponentPattern(s, a, a), "");
    const rivals = a
      .filter((h) => h.c === 2)
      .map((h) => ({
        ...h,
        id: 10 + h.id,
        p: 2,
        c: 0,
        mate: h.id,
        shot: h.id === 7 ? "Volée" : "Bandeja",
      }));
    for (const h of rivals) a[h.mate].mate = h.id;
    const result = coaching(s, a, [[6, 4]], [0], true, [...a, ...rivals]);
    assert.match(
      result.targets[0].text,
      /3 su 4 errori collegati in difesa in scambi con bandeja di Luca/,
    );
    assert.match(
      result.sets[0].text,
      /stesso numero di errori. La quota sale da 2\/6 .* a 2\/4/,
    );
    assert.match(result.targets[0].text, /limitare gli errori in difesa/);
    assert.equal(
      opponentPattern({ ...s, report: { special: false } }, a, [
        ...a,
        ...rivals,
      ]),
      "",
    );
  } finally {
    await vite.close();
  }
});
