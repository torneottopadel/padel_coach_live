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
  await button("Avvia set").tap();
  const clock = p.locator("header .clock");
  await p.waitForFunction(() =>
    document.querySelector("[role=timer]")?.textContent?.match(/00:0[1-9]/),
  );
  await p.reload();
  await p.getByRole("timer").waitFor();
  assert.notEqual(await clock.innerText(), "00:00");
  await button("Pausa").tap();
  const frozen = await clock.innerText();
  await p.reload();
  await button("Riprendi").waitFor();
  assert.equal(await clock.innerText(), frozen);
  await button("Riprendi").tap();
  await button("Stop").tap();
  await button("Chiudi").tap();
  await button("Pausa").waitFor();
  await p.getByLabel("Nome 1").fill("Marco");
  await p.screenshot({ path: "/tmp/padel-tablet.png" });
  await button("Campo").tap({ position: { x: 50, y: 80 } });
  await button("Verde").tap();
  await button("Cambio campo").tap();
  const b = await button("Campo").boundingBox();
  await button("Campo").tap({
    position: { x: b.width - 95, y: b.height - 130 },
  });
  assert.equal(await p.locator("h2").innerText(), "Marco");
  await button("Rosso").click({ delay: 500 });
  await p.screenshot({ path: "/tmp/padel-rotella.png" });
  await p.getByRole("option", { name: "Bandeja", exact: true }).tap();
  await button("Conferma").tap();
  await button("Aggiungi game a Home").tap();
  await button("Aggiungi game a Away").tap();
  await button("Sottrai game a Home").tap();
  assert.deepEqual(await p.locator(".team strong").allTextContents(), [
    "1",
    "0",
  ]);
  assert.ok(await button("Sottrai game a Home").isDisabled());
  assert.equal(await p.locator(".markers circle").count(), 2);
  await button("Annulla").tap();
  assert.deepEqual(await p.locator(".team strong").allTextContents(), [
    "1",
    "1",
  ]);
  await button("Annulla").tap();
  await button("Annulla").tap();
  await button("Scheda").tap();
  await button("Chiudi").tap();
  await button("Aggiungi game a Home").tap();
  await button("Fine set").tap();
  await button("Conferma risultato").tap();
  const stopped = await button("Avvia prossimo set").innerText();
  assert.ok(!stopped.startsWith("00:00"));
  await button("Avvia prossimo set").tap();
  assert.equal(await clock.innerText(), "00:00");
  await button("Annulla").tap();
  await button("Avvia prossimo set").waitFor();
  await p.reload();
  assert.equal(await button("Avvia prossimo set").innerText(), stopped);
  await button("Report PDF").tap();
  await button("No, non salvare").tap();
  assert.equal(
    await p.locator("dialog.report > article > .eventCourt .eventDot").count(),
    2,
  );
  const download = p.waitForEvent("download");
  await button("Salva PDF").tap();
  await (await download).saveAs("/tmp/padel-test.pdf");
  await button("Chiudi").tap();
  await button("Annulla").tap();
  await button("Annulla").tap();
  await p.getByRole("timer").waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "/tmp/padel-phone.png" });
  await button("Impostazioni").tap();
  await p.screenshot({ path: "/tmp/padel-settings.png" });
  await p.setViewportSize({ width: 1180, height: 820 });
  await button("Campo").last().tap();
  assert.ok(await p.getByLabel("Orientamento").isDisabled());
  await button("Partita").tap();
  await button("Nuova partita").tap();
  await button("Mantieni i nomi").tap();
  await button("Impostazioni").tap();
  await button("Campo").last().tap();
  await p.getByLabel("Orientamento").selectOption("1");
  await button("Partita").tap();
  await p.getByLabel("Lati da registrare").selectOption("0");
  await button("Chiudi").tap();
  await p.reload();
  await button("Cambio campo").tap();
  const court = button("Campo");
  const box = await court.boundingBox();
  assert.ok(box.width > box.height);
  const touch = async (x, y) =>
    court.tap({ position: { x: box.width * x, y: box.height * y } });
  await touch(0.2, 0.25);
  assert.equal(await p.locator("dialog[open]").count(), 0);
  await touch(0.8, 0.25);
  assert.equal(await p.locator("h2").innerText(), "Marco");
  await button("Giallo").tap();
  await button("Cambio campo").tap();
  await p.locator("output").waitFor({ state: "hidden" });
  await p.screenshot({ path: "anteprime/iPad-orizzontale.png" });
  await touch(0.8, 0.75);
  assert.equal(await p.locator("dialog[open]").count(), 0);
  await touch(0.2, 0.75);
  assert.equal(await p.locator("h2").innerText(), "Modifica · Marco");
  await button("Chiudi").tap();
  await button("Impostazioni").tap();
  await button("Partita").tap();
  await p.getByLabel("Lati da registrare").selectOption("1");
  await button("Chiudi").tap();
  await touch(0.8, 0.25);
  assert.equal(await p.locator("h2").innerText(), "Giocatore 4");
  await button("Verde").tap();
  await touch(0.8, 0.25);
  await button("Rosso").tap();
  assert.equal(await p.locator(".markers circle").count(), 1);
  await touch(0.8, 0.25);
  await button("Annulla evento").tap();
  assert.equal(await p.locator(".markers circle").count(), 0);
  await button("Annulla").tap();
  assert.equal(await p.locator(".markers circle").count(), 1);
  for (const x of [0.55, 0.63, 0.74, 0.92]) {
    await touch(x, 0.62);
    await button("Verde").tap();
  }
  await button("Impostazioni").tap();
  await button("Pallini").tap();
  await p.getByLabel("Mostra", { exact: false }).selectOption("3");
  await p.getByLabel("Ultimi eventi").fill("2");
  await button("Chiudi").tap();
  assert.equal(await p.locator(".markers circle").count(), 2);
  await button("Focus").tap();
  assert.equal(await p.locator(".markers circle").count(), 3);
  await p.locator("output").waitFor({ state: "hidden" });
  await p.screenshot({ path: "anteprime/Focus.png" });
  await button("Esci da Focus").tap();
  assert.equal(await p.locator(".markers circle").count(), 2);
  await button("Impostazioni").tap();
  await p.getByLabel("Mostra").selectOption("4");
  await button("Chiudi").tap();
  assert.equal(await p.locator(".markers circle").count(), 0);
  await button("Report PDF").tap();
  await button("No, non salvare").tap();
  assert.equal(
    await p.locator("dialog.report > article > .eventCourt .eventDot").count(),
    6,
  );
  for (const el of await p
    .locator("fieldset input:checked")
    .all()
    .then((a) => a.reverse()))
    await el.uncheck();
  await p.getByLabel("Cronologia degli eventi").check();
  const dl = p.waitForEvent("download");
  await button("Salva PDF").tap();
  await (await dl).saveAs("/tmp/pc08-selected.pdf");
  await button("Chiudi").tap();
  await button("Impostazioni").tap();
  await button("Analisi IA").tap();
  await p.getByLabel("Chiave API OpenAI").fill("sk-TEST_DUMMY_VALUE");
  await button("Chiudi").tap();
  await button("Report PDF").tap();
  await button("No, non salvare").tap();
  await p.getByLabel("Suggerimenti tecnici").check();
  const fallback = p.waitForEvent("download");
  await button("Salva PDF con IA").tap();
  await fallback;
  assert.match(await p.locator("dialog [role=status]").innerText(), /locale/);
  await p.reload();
  await button("Impostazioni").tap();
  await button("Analisi IA").tap();
  assert.equal(await p.getByLabel("Chiave API OpenAI").inputValue(), "");
  console.log("OK");
} finally {
  await browser.close();
}
