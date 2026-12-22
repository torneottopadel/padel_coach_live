import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1114, height: 1040 },
    colorScheme: "dark",
    hasTouch: true,
  });
  p.setDefaultTimeout(7500);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  await p.addInitScript(() => {
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined });
    Object.defineProperty(navigator, "canShare", { value: undefined });
  });
  await p.goto("http://127.0.0.1:4173/");
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.context().setOffline(true);
  await btn("Avvia set").waitFor();
  for (const [width, height] of [
    [1114, 1040],
    [820, 1180],
    [390, 844],
    [320, 640],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.screenshot({
      path: "/tmp/pc-header-" + width + ".png",
      clip: { x: 0, y: 0, width, height: 160 },
    });
    for (const el of await p.locator("header button, footer button").all()) {
      assert.ok(
        await el.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
        await el.innerText(),
      );
    }
  }
  await p.setViewportSize({ width: 820, height: 1180 });
  await p.screenshot({ path: "anteprime/Avvio-set.png" });
  await p.getByLabel("Nome 1").fill("Andrea");
  await btn("Modifica squadra Home").tap();
  await p.getByLabel("Home", { exact: true }).fill("Padel Roma");
  await p.getByLabel("Away", { exact: true }).fill("Milano");
  await btn("Salva nomi").tap();
  await btn("Avvia set").tap();
  await btn("Campo").tap({ position: { x: 50, y: 75 } });
  await btn("Rosso").tap();
  await btn("Game").tap();
  await p.locator("dialog .row").filter({ hasText: "Padel Roma" }).tap();
  await btn("Cambio campo").tap();
  assert.match(await p.locator(".pos0 small").textContent(), /Milano/);
  await btn("Annulla").tap();
  await btn("Impostazioni").tap();
  await btn("Analisi IA").tap();
  await p.getByLabel("Chiave API OpenAI").fill("test-key-excluded");
  await btn("File").tap();
  const event = p.waitForEvent("download");
  await btn("Salva partita").tap();
  const file = await (await event).path();
  const json = await fs.readFile(file, "utf8");
  assert.deepEqual(JSON.parse(json).data.teamNames, ["Padel Roma", "Milano"]);
  assert.ok(!json.includes("test-key-excluded"));
  assert.equal(JSON.parse(json).data.actions.length, 3);
  await btn("Chiudi").tap();
  await btn("Modifica squadra Milano").tap();
  await p.getByLabel("Away", { exact: true }).fill("");
  await btn("Salva nomi").tap();
  await btn("Modifica squadra Away").waitFor();
  await p.getByLabel("Nome 1").fill("Nuovo");
  await btn("Annulla").tap();
  await btn("Impostazioni").tap();
  const input = p.locator("input[type=file]");
  await input.setInputFiles({
    name: "corrotto.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await p.getByText(/File non valido/).waitFor();
  assert.equal(
    await p.locator('input[aria-label="Nome 1"]').inputValue(),
    "Nuovo",
  );
  await input.setInputFiles(file);
  await btn("Conferma ripristino").waitFor();
  await p.screenshot({ path: "anteprime/Ripristino.png" });
  await btn("Conferma ripristino").tap();
  await p.reload();
  await btn("Modifica squadra Milano").waitFor();
  await btn("Modifica squadra Padel Roma").waitFor();
  assert.equal(await p.getByLabel("Nome 1").inputValue(), "Andrea");
  assert.equal(await p.locator(".markers circle").count(), 1);
  assert.equal(await p.locator(".team0 strong").innerText(), "1");
  await p.getByRole("timer").waitFor();
  await btn("Pausa").tap();
  const frozen = await p.getByRole("timer").innerText();
  await btn("Stop").tap();
  const stoppedFile = p.waitForEvent("download");
  await btn("Sì, salva").tap();
  const saved = await (await stoppedFile).path();
  await btn("Riprendi attività").waitFor();
  await btn("Impostazioni").tap();
  await btn("File").tap();
  await input.setInputFiles(saved);
  await btn("Conferma ripristino").tap();
  assert.ok((await btn("Riprendi attività").innerText()).includes(frozen));
  await btn("Riprendi attività").tap();
  await btn("Report PDF").tap();
  const reportFile = p.waitForEvent("download");
  await btn("Sì, salva").tap();
  await reportFile;
  await btn("Salva PDF").waitFor();
  console.log("Backup offline, stop e report OK");
} finally {
  await browser.close();
}
