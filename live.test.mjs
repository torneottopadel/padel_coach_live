import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const horizontal of [false, true]) {
    const viewport = horizontal
      ? { width: 1180, height: 820 }
      : { width: 820, height: 1180 };
    const p = await browser.newPage({
      viewport,
      hasTouch: true,
      colorScheme: "dark",
    });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const btn = (name) => p.getByRole("button", { name, exact: true });
    const tap = (name) => btn(name).tap();
    await p.goto(process.env.APP_URL || "http://127.0.0.1:4173");
    await p.waitForFunction(() => navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    await btn("Avvia set").waitFor();
    console.log(await p.locator("header .release").textContent(), viewport);
    await tap("Impostazioni");
    await tap("Partita");
    await p.getByLabel("Formato").selectOption("6");
    await btn("Campo").last().tap();
    await p.getByLabel("Orientamento").selectOption(String(+horizontal));
    await tap("Colpi");
    assert.deepEqual(
      await p.locator(".config>span:not(:empty)").allTextContents(),
      [
        "Bandeja",
        "Palla sui piedi",
        "Pallonetto",
        "Servizio",
        "Uscita di Parete",
        "Vibora",
        "Volee",
      ],
    );
    assert.ok(await p.getByLabel("Servizio Attacco").isDisabled());
    await tap("Chiudi");
    for (let i = 0; i < 4; i++) {
      await tap("Fine set");
      await tap("Conferma risultato");
    }
    assert.match(await p.locator(".sets").innerText(), /SET 5/i);
    await p.evaluate(async () => {
      const actions = [];
      for (let i = 0; i < 36; i++) {
        const x = 1 + ((i * 3.721) % 8),
          y = 1 + ((i * 5.7) % 18);
        const p = Number(x >= 5) + 2 * Number(y >= 10);
        actions.push({
          type: "hit",
          hit: {
            x,
            y,
            p,
            c: i % 3,
            z: Math.abs(10 - y) < 4 ? 0 : Math.abs(10 - y) > 7 ? 2 : 1,
            game: Math.floor(i / 6),
            set: 0,
            shot: "Pallonetto",
            elapsed: i * 40000,
          },
        });
        if (i === 0) actions.push(actions[0]);
        if (i % 6 === 5)
          actions.push({ type: "game", team: i % 18 === 5 ? 0 : 1 });
        if (i === 23) actions.push({ type: "swap" });
      }
      actions.push({ type: "start", at: Date.now() - 1490000 });
      await new Promise((ok, fail) => {
        const db = indexedDB.open("PadelCoachManager");
        db.onsuccess = () => {
          const t = db.result.transaction("session", "readwrite"),
            store = t.objectStore("session"),
            r = store.get(1);
          r.onsuccess = () =>
            store.put({
              id: 1,
              data: {
                ...r.result.data,
                actions,
                names: ["Marco", "Luca", "Andrea", "Paolo"],
                teamNames: ["Roma", "Milano"],
                visibleMode: 4,
              },
            });
          t.oncomplete = ok;
          t.onerror = fail;
        };
      });
    });
    await p.reload();
    await tap("Report Live");
    await tap("Paolo");
    assert.ok(await btn("Di squadra").isDisabled());
    await tap("Paolo");
    await tap("Genera Report Live");
    assert.equal(await p.locator(".eventDot").count(), 37);
    assert.match(
      await p.locator(".liveScore").innerText(),
      /Milano\s*4\s*SET 1\s*2\s*Roma/i,
    );
    await p.screenshot({ path: "/tmp/pc17-" + viewport.width + ".png" });
    const box = await p.locator(".eventDot").first().boundingBox();
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    assert.ok((await p.locator(".eventDetail strong").count()) >= 2);
    await tap("Chiudi dettaglio");
    await tap("Dal cambio");
    assert.equal(await p.locator(".eventDot").count(), 12);
    assert.equal(await p.locator(".comparison").count(), 2);
    await tap("Ultimi 3 game");
    assert.equal(await p.locator(".eventDot").count(), 18);
    await p.setViewportSize({ width: viewport.height, height: viewport.width });
    const b = await p.locator(".surface").boundingBox();
    assert.equal(b.width > b.height, horizontal);
    await tap("Torna al campo");
    await tap("Report PDF");
    await tap("No, non salvare");
    const download = p.waitForEvent("download");
    await tap("Salva PDF");
    const file = await download;
    await file.saveAs("/tmp/pc17-" + viewport.width + ".pdf");
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
