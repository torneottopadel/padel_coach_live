import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 820, height: 1180 },
    hasTouch: true,
    colorScheme: "dark",
  });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => p.getByRole("button", { name, exact: true });
  const tap = (name) => button(name).tap();
  await p.goto(process.env.APP_URL || "http://127.0.0.1:4173");
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, {
    timeout: 35000,
  });
  await p.context().setOffline(true);
  await p.reload();
  console.log(await p.locator(".release").first().textContent());
  await tap("Avvia set");
  await tap("Aggiungi game a Home");
  const hit = async (x, y) => {
    const b = await button("Campo").boundingBox();
    await p.touchscreen.tap(b.x + b.width * x, b.y + b.height * y);
  };
  await hit(0.22, 0.4);
  await button("Verde").click({ delay: 500 });
  const wheel = p.getByRole("listbox", { name: "Colpo", exact: true });
  await wheel.press("End");
  await p
    .getByRole("listbox", { name: "Colpo del Killer Point" })
    .getByRole("option", { name: "Bandeja" })
    .tap();
  await p.screenshot({ path: "/tmp/pc18-wheel.png" });
  await tap("Conferma");
  await tap("Punto importante");
  await hit(0.7, 0.82);
  await tap("Rosso");
  assert.equal(
    await button("Punto importante").getAttribute("aria-pressed"),
    "false",
  );
  const client = await p.context().newCDPSession(p);
  async function drag(markers) {
    const [a, b] = await markers.evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
      }),
    );
    for (let i = 0; i <= 12; i++)
      await client.send("Input.dispatchTouchEvent", {
        type: i === 0 ? "touchStart" : "touchMove",
        touchPoints: [
          {
            x: a[0] + ((b[0] - a[0]) * i) / 12,
            y: a[1] + ((b[1] - a[1]) * i) / 12,
          },
        ],
      });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }
  const black = p.locator('.markers circle[fill="#080b10"]');
  assert.equal(await black.count(), 1);
  await drag(p.locator(".markers circle"));
  await p.getByText("Eventi collegati", { exact: true }).waitFor();
  assert.equal(await black.count(), 2);
  assert.deepEqual(await p.locator(".team strong").allTextContents(), [
    "1",
    "0",
  ]);
  await tap("Annulla");
  assert.equal(await black.count(), 1);
  await drag(p.locator(".markers circle"));
  await p.waitForTimeout(300);
  await p.reload();
  await tap("Report Live");
  await tap("Genera Report Live");
  await tap("Collegati · 1");
  await tap("Killer Point · 1");
  assert.equal(await p.locator(".eventDot").count(), 2);
  const r = await p.locator(".eventDot").first().boundingBox();
  await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  const detail = await p.locator(".eventDetail").innerText();
  console.log(detail);
  assert.match(detail, /Bandeja/);
  assert.match(detail, /1 – 0/);
  await tap("Chiudi dettaglio");
  await tap("Killer Point · 1");
  await tap("Collega");
  await p.waitForTimeout(350);
  const pos = await p.locator(".eventDot").first().boundingBox();
  await p.touchscreen.tap(pos.x + pos.width / 2, pos.y + pos.height / 2);
  await tap("Scollega eventi");
  await drag(p.locator(".eventDot"));
  await button("Collegati · 1").waitFor();
  await tap("Fine modifica");
  await tap("Cronologia");
  await tap("Riproduci");
  await p.waitForTimeout(1350);
  assert.equal(await p.locator(".eventDot").count(), 2);
  await tap("Torna al campo");
  assert.deepEqual(errors, []);
  console.log("Killer Point, drag touch, undo, offline, timeline OK");
} finally {
  await browser.close();
}
