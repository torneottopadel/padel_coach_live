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
  await p.getByLabel("Nome 1").fill("Marco");
  await p.screenshot({ path: "/tmp/padel-tablet.png" });
  await button("Campo").tap({ position: { x: 50, y: 80 } });
  await button("Verde").tap();
  await button("Cambio campo").tap();
  const b = await button("Campo").boundingBox();
  await button("Campo").tap({
    position: { x: b.width - 50, y: b.height - 80 },
  });
  assert.equal(await p.locator("h2").innerText(), "Marco");
  await button("Rosso").click({ delay: 500 });
  await p.screenshot({ path: "/tmp/padel-grid.png" });
  await button("Bandeja").click();
  await button("Game").tap();
  await p.locator("dialog .row").first().tap();
  await button("Fine set").tap();
  await button("Conferma risultato").tap();
  await p.reload();
  await button("Report").tap();
  assert.equal(await p.locator(".map circle").count(), 2);
  const download = p.waitForEvent("download");
  await button("Salva PDF completo").tap();
  await (await download).saveAs("/tmp/padel-test.pdf");
  await button("Chiudi").tap();
  await button("Annulla").tap();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "/tmp/padel-phone.png" });
  await button("Impostazioni").tap();
  await p.screenshot({ path: "/tmp/padel-settings.png" });
  console.log("OK");
} finally {
  await browser.close();
}
