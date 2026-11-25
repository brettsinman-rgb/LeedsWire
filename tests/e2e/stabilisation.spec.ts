import { expect, test } from "./isolated-test";

test("mock provider content reaches news, transfers, BBC and YouTube pages", async ({ page }) => {
  for (const route of ["/news", "/transfers"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { name: /Leeds United transfer signing in isolated regression/i }).first()).toBeVisible();
  }
  await page.goto("/premier-league-news");
  await expect(page.getByRole("heading", { name: /Leeds United Premier League isolated report/i }).first()).toBeVisible();
  await page.goto("/media");
  await expect(page.getByTestId("video-card").first()).toContainText("isolated match highlights");
});

test("public metadata, manifest and worker retain existing contracts", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.name).toBe("LeedsWire");
  expect(manifest.display).toBe("standalone");
  const worker = await request.get("/sw.js");
  expect(worker.status()).toBe(200);
  expect(await worker.text()).toContain('addEventListener("push"');
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Sitemap:");
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain("https://www.leedswire.com/media");
  const home = await request.get("/");
  const html = await home.text();
  expect(html).toContain('rel="canonical"');
  expect(html).toContain('property="og:title"');
  const login = await request.get("/admin/login");
  expect(await login.text()).toContain("noindex");
});

test("cron routes reject missing and invalid tokens; push remains disabled", async ({ request }) => {
  for (const route of ["/api/cron/daily-brief", "/api/cron/full-time-monitor"]) {
    expect((await request.get(route)).status()).toBe(401);
    expect((await request.get(route, { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
  }
  const push = await (await request.get("/api/push/status")).json();
  expect(push.configured).toBe(false);
});

test("authenticated ad setting writes and validation use only the mock store", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Password").fill("e2e-admin");
  await page.getByRole("button", { name: /Sign in/i }).click();
  await expect(page).toHaveURL(/\/admin\/ads$/);
  const request = page.context().request;
  for (const settingValue of [false, true]) {
    const result = await request.post("/api/admin/ads/update", { data: { settingKey: "POPUP_ENABLED", settingValue } });
    expect(result.status()).toBe(200);
    expect((await result.json()).ok).toBe(true);
  }
  expect((await request.post("/api/admin/ads/update", { data: { settingKey: "UNKNOWN", settingValue: true } })).status()).toBe(400);
});
