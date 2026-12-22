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
  await p.emulateMedia({ colorScheme: "light" });
  for (const [j, n] of ["Marco", "Luca", "Paolo", "Andrea"].entries())
    await p.getByLabel("Nome " + (j + 1)).fill(n);
  await button("Avvia set").tap();
  for (const t of [0, 1, 1, 0, 0]) {
    await button("Game").tap();
    await p.locator("dialog .row").nth(t).tap();
  }
  for (const [x, y, c] of [
    [85, 68, "Giallo"],
    [356, 257, "Rosso"],
    [134, 380, "Verde"],
    [292, 815, "Giallo"],
    [95, 619, "Verde"],
  ]) {
    await button("Campo").tap({ position: { x, y } });
    await button(c).tap();
  }
  await p.locator("output").waitFor({ state: "hidden" });
  async function shot(n) {
    await p.screenshot({
      path: "anteprime/iPad-" + n + ".png",
      animations: "disabled",
    });
  }
  await shot("tonalita");
  await p.emulateMedia({ colorScheme: "dark" });
  await p.waitForTimeout(300);
  await shot("scuro");
  await button("Campo").tap({ position: { x: 120, y: 310 } });
  await shot("semaforo");
  await button("Rosso").click({ delay: 500 });
  await shot("colpi");
  await p.getByRole("option", { name: "Bandeja", exact: true }).tap();
  await button("Conferma").tap();
  await button("Report PDF").tap();
  await shot("stop");
  await button("No, non salvare").tap();
  const download = p.waitForEvent("download");
  await button("Salva PDF").tap();
  await (await download).saveAs("anteprime/Report-esempio.pdf");
} finally {
  await browser.close();
}
