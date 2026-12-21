import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height] of [
    [1180, 820],
    [820, 1180],
    [390, 844],
  ]) {
    for (const horizontal of [false, true]) {
      const p = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
      });
      p.setDefaultTimeout(5000);
      const button = (name) => p.getByRole("button", { name, exact: true });
      await p.goto("http://127.0.0.1:4173");
      await p.waitForFunction(() => navigator.serviceWorker.controller);
      if (horizontal) {
        await button("Impostazioni").tap();
        await button("Campo").last().tap();
        await p.getByLabel("Orientamento").selectOption("1");
        await button("Chiudi").tap();
      }
      const court = button("Campo");
      const b = await court.boundingBox();
      for (const flipped of [false, true]) {
        if (flipped) {
          await button("Cambio campo").tap();
          const first = await p
            .locator(".markers circle")
            .first()
            .boundingBox();
          assert.ok(
            Math.abs(first.x + first.width / 2 - b.x - b.width * 0.75) < 6,
          );
          assert.ok(
            Math.abs(first.y + first.height / 2 - b.y - b.height * 0.7) < 6,
          );
        }
        const x = Math.round(b.width * 0.25),
          y = Math.round(b.height * 0.3);
        await court.tap({ position: { x, y } });
        await button("Rosso").click({ delay: 500 });
        await p.getByRole("option", { name: "Bandeja", exact: true }).tap();
        await button("Conferma").tap();
        const dots = p.locator(".markers circle");
        assert.equal(await dots.count(), flipped ? 2 : 1);
        const d = await dots.last().boundingBox();
        const delta = Math.hypot(
          d.x + d.width / 2 - b.x - x - 2,
          d.y + d.height / 2 - b.y - y - 2,
        );
        console.log(width, horizontal, flipped, delta.toFixed(1));
        assert.ok(delta < 6, "Pallino distante dal tocco");
      }
      await p.close();
    }
  }
} finally {
  await browser.close();
}
