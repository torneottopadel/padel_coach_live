import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 820, height: 1180 },
    hasTouch: true,
  });
  p.setDefaultTimeout(10000);
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  await p.goto("http://127.0.0.1:4173");
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.context().setOffline(true);
  await p.reload();
  await button("Avvia set").waitFor();
  await p.evaluate(async () => {
    const actions = [];
    for (let set = 0; set < 2; set++) {
      for (let game = 0; game < 5; game++) {
        for (let k = 0; k < 10; k++) {
          const z = (k + game) % 3;
          const c = k < 7 - game - set ? (k % 2) + 1 : 0;
          actions.push({
            type: "hit",
            hit: {
              p: 0,
              x: 1 + ((k * 1.1 + game) % 3),
              y: [7, 4.7, 1][z] + k * 0.12,
              c,
              z,
              shot: ["Volée · Dritto", "Dritto", "Rovescio"][z],
              game,
              set,
              elapsed: game * 212000 + k * 17000,
            },
          });
        }
        actions.push({ type: "game", team: game < 2 ? 1 : 0 });
      }
      if (!set) actions.push({ type: "set" });
    }
    await new Promise((ok, fail) => {
      const db = indexedDB.open("PadelCoachManager");
      db.onsuccess = () => {
        const t = db.result.transaction("session", "readwrite");
        t.objectStore("session").put({
          id: 1,
          data: { names: ["Matteo", "Luca", "Anna", "Sara"], actions },
        });
        t.oncomplete = () => ok();
        t.onerror = fail;
      };
    });
  });
  await p.reload();
  await button("Scheda").tap();
  const panel = p.locator("dialog.insights");
  await panel.locator("img").first().waitFor();
  assert.match(await panel.innerText(), /7 errori su 10/);
  assert.match(await panel.innerText(), /2 errori su 10/);
  await p.screenshot({ path: "anteprime/scheda-ipad.png" });
  const download = p.waitForEvent("download");
  await button("PDF della selezione").tap();
  await (await download).saveAs("anteprime/scheda-esempio.pdf");
  await button("Luca").tap();
  assert.equal(await panel.locator("h3").count(), 2);
  await panel.locator("select").last().selectOption("Set");
  await panel.locator("select").last().selectOption("10 minuti");
  await panel.locator("select").first().selectOption("2");
  assert.match(await panel.innerText(), /Esclusi 0 eventi/);
  console.log("Scheda OK");
} finally {
  await browser.close();
}
