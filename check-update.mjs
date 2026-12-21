import http from "node:http";
import fs from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
let base = process.argv[2];
if (!base)
  throw Error("Passa il percorso della build dist della versione precedente");
const server = http.createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const file = base + (path === "/" ? "/index.html" : path);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader(
    "content-type",
    path.endsWith(".js")
      ? "application/javascript"
      : path.endsWith(".png")
        ? "image/png"
        : path.endsWith(".css")
          ? "text/css"
          : "text/html",
  );
  res.setHeader("cache-control", "no-store");
  let bytes = fs.readFileSync(file);
  if (base === "dist" && path === "/sw.js" && next)
    bytes = Buffer.concat([bytes, Buffer.from("//next")]);
  res.end(bytes);
});
let next = false;
server.listen(0, "127.0.0.1");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(9000);
  p.on("pageerror", console.error);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  await p.goto("http://127.0.0.1:" + server.address().port);
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  console.log(await p.locator("header").innerText());
  await p.getByLabel("Nome 1").fill("Andrea");
  const timer = await btn("Avvia set").isVisible();
  if (timer) await btn("Avvia set").click();
  await btn("Campo").click({ position: { x: 50, y: 70 } });
  await btn("Verde").click();
  await p.locator(".markers circle").first().waitFor();
  await p.locator("output").waitFor({ state: "hidden" });
  await p.reload();
  await p.locator(".markers circle").first().waitFor();
  base = "dist";
  await p.reload();
  const release = JSON.parse(fs.readFileSync("package.json", "utf8"))
    .version.split(".")
    .slice(0, 2)
    .join(".");
  await p
    .getByText("Beta " + release, { exact: true })
    .first()
    .waitFor({ timeout: 20000 });
  console.log("Upgrade OK");
  const verify = async () => {
    if (timer) await p.getByRole("timer").waitFor();
    assert.equal(await p.getByLabel("Nome 1").inputValue(), "Andrea");
    assert.equal(await p.locator(".markers circle").count(), 1);
  };
  await verify();
  next = true;
  await Promise.all([
    p.waitForEvent("load"),
    p.evaluate(() => window.dispatchEvent(new Event("online"))),
  ]);
  await verify();
  console.log("auto OK");
  await btn("Impostazioni").click();
  await btn("Dispositivo").click();
  await Promise.all([
    p.waitForEvent("load"),
    btn("Forza aggiornamento").click(),
  ]);
  await verify();
  console.log("manual OK");
  await p.context().setOffline(true);
  await p.reload();
  await verify();
  console.log("offline OK");
} finally {
  await browser.close();
  server.close();
}
