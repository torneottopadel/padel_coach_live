import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 820, height: 1180 },
    hasTouch: true,
    colorScheme: "dark",
  });
  p.setDefaultTimeout(6000);
  await p.goto(process.env.APP_URL || "http://127.0.0.1:4173");
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  console.log(await p.locator("header .release").textContent());
  await p.context().setOffline(true);
  await p.reload();
  const button = (name) => p.getByRole("button", { name, exact: true });
  const wheel = (name) => p.getByRole("listbox", { name, exact: true });
  const touch = () => button("Campo").tap({ position: { x: 80, y: 100 } });
  await button("Aggiungi game a Home").tap();
  await button("Sottrai game a Home").tap();
  assert.ok(await button("Sottrai game a Home").isDisabled());
  await touch();
  await button("Verde").click({ delay: 500 });
  await wheel("Colpo").focus();
  for (const name of ["Smash", "Smorzata"]) {
    const item = wheel("Colpo").getByRole("option", { name, exact: true });
    await item.evaluate(
      (el) =>
        (el.parentElement.scrollTop =
          Array.from(el.parentElement.children).indexOf(el) * el.offsetHeight),
    );
    await wheel("Colpo")
      .getByRole("option", { name, exact: true, selected: true })
      .waitFor();
    assert.equal(
      await wheel("Variante").getByRole("option").count(),
      name === "Smash" ? 3 : 2,
    );
  }
  await wheel("Variante").getByText("Rovescio").tap();
  await button("Conferma").tap();
  await touch();
  await p.getByText("Smorzata · Rovescio", { exact: true }).tap();
  await wheel("Variante")
    .getByRole("option", { name: "Rovescio", selected: true })
    .waitFor();
  await p.waitForTimeout(300);
  await p.locator("dialog").screenshot({ path: "/tmp/pc16.png" });
  await wheel("Colpo").press("Home");
  assert.equal(await p.getByRole("listbox").count(), 1);
  await button("Solo evento").tap();
  await touch();
  await p.getByText("Scegli colpo", { exact: true }).waitFor();
  assert.equal(await p.locator(".markers circle").count(), 1);
  console.log(
    "Rotella, varianti, modifica, solo evento e punteggio offline OK",
  );
} finally {
  await browser.close();
}
