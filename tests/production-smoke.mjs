import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

assert.equal(process.env.LEEDSWIRE_ISOLATED_TEST, "1");
const base = "http://127.0.0.1:3210";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "-p", "3210"], {
  env: process.env, stdio: ["ignore", "ignore", "pipe"],
});
let output = "";
server.stderr.on("data", data => { output = (output + data.toString()).slice(-4000); });
let browser;
const results = [];
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { ready = (await fetch(`${base}/audio`)).ok; } catch { /* Local startup. */ }
    if (ready) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, `Production server did not start: ${output}`);
  browser = await chromium.launch();
  for (const width of [1920, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 1080 }, serviceWorkers: "block" });
    const analyticsRequests = [];
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.pathname === "/_vercel/insights/script.js" || url.hostname === "www.googletagmanager.com") {
        analyticsRequests.push(url.pathname);
        return route.fulfill({ contentType: "application/javascript", body: "" });
      }
      if (url.origin === base) return route.continue();
      return route.fulfill({ status: 200, contentType: route.request().resourceType() === "script" ? "application/javascript" : "text/html", body: "" });
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      sessionStorage.setItem("leedswire-next-fixture-seen", "true");
      sessionStorage.setItem("leedswire-popup-dismissed", "true");
    });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    for (const route of ["/", "/news", "/transfers", "/media", "/premier-league-news", "/audio"]) {
      const response = await page.goto(base + route);
      assert.equal(response.status(), 200, route);
      await page.waitForFunction(() => document.querySelector("header"));
      assert.ok(await page.locator('link[rel="canonical"]').getAttribute("href"), route);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${route}: overflow at ${width}`);
      results.push({ route, width, status: "PASS" });
    }
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForFunction(() => [...(window.dataLayer || [])].some(entry => entry[0] === "event" && entry[1] === "audio_play"));
    assert.ok(analyticsRequests.includes("/gtag/js"));
    assert.ok(analyticsRequests.includes("/_vercel/insights/script.js"));
    assert.deepEqual(errors, []);
    results.push({ check: "Production GA event creation and both analytics script requests (intercepted)", width, status: "PASS" });
    await context.close();
  }
  const optimized = await fetch(`${base}/_next/image?url=%2Fimages%2FLeeds_United.png&w=256&q=75`);
  assert.equal(optimized.status, 200);
  assert.ok(optimized.headers.get("content-type").startsWith("image/"));
  results.push({ check: "Next image optimizer / Sharp", status: "PASS" });
  const pwa = await browser.newContext();
  const page = await pwa.newPage();
  await page.route("**/*", route => new URL(route.request().url()).origin === base ? route.continue() : route.fulfill({ body: "" }));
  await page.goto(base + "/audio");
  const state = await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    const registration = await navigator.serviceWorker.ready;
    if (registration.active?.state !== "activated") {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Worker activation timed out")), 5000);
        registration.active?.addEventListener("statechange", () => {
          if (registration.active?.state === "activated") { clearTimeout(timeout); resolve(); }
        });
      });
    }
    const state = registration.active?.state;
    await registration.unregister();
    return state;
  });
  assert.equal(state, "activated");
  results.push({ check: "PWA worker registration and activation on local origin", status: "PASS" });
  await pwa.close();
  const predictor = await fetch(`${base}/api/predictor`);
  assert.equal(predictor.status, 200);
  const guestCookie = predictor.headers.get("set-cookie") || "";
  assert.match(guestCookie, /leedswire_predictor=/);
  assert.match(guestCookie, /HttpOnly/i);
  assert.match(guestCookie, /Secure/i);
  assert.match(guestCookie, /SameSite=lax/i);
  assert.match(guestCookie, /Path=\/api\/predictor/i);
  assert.match(predictor.headers.get("cache-control"), /private, no-store/);
  results.push({ check: "Production predictor guest cookie: Secure, HttpOnly, SameSite, scoped path; private cache policy", status: "PASS" });
  await writeFile("production-smoke-results.json", JSON.stringify(results, null, 2) + "\n");
  console.log(`Production smoke passed: ${results.length} checks; external requests intercepted, no live analytics or notifications.`);
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}
