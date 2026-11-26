import type { Page } from "@playwright/test";
import { expect, test } from "./isolated-test";

const routes = ["/", "/news", "/transfers", "/premier-league-news", "/media", "/audio"];

function attachErrorCollectors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedResponses: string[] = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  page.on("response", (response) => {
    const status = response.status();
    const url = response.url();

    if ([404, 410, 500].includes(status) && new URL(url).hostname === "localhost") {
      failedResponses.push(`${status} ${url}`);
    }
  });

  return {
    assertClean() {
      // Existing CSP rejects Vercel's development analytics script. Keep this
      // documented separately from unexpected layout/runtime errors (as in audio QA).
      const unexpected = consoleErrors.filter(message => !(message.includes("https://va.vercel-scripts.com/v1/script.debug.js") && message.includes("Content Security Policy")));
      if (unexpected.length !== consoleErrors.length) test.info().annotations.push({ type: "known-issue", description: "Existing CSP blocks Vercel development analytics" });
      expect(unexpected, "unexpected browser console errors").toEqual([]);
      expect(pageErrors, "uncaught page errors").toEqual([]);
      expect(failedResponses, "failed local responses").toEqual([]);
    },
  };
}

async function dismissPopupForLayoutAudit(page: Page) {
  await page.addInitScript(() => {
    window.sessionStorage.setItem("leedswire-popup-dismissed", "true");
    window.sessionStorage.setItem("leedswire-next-fixture-seen", "true");
  });
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );

  expect(overflow, "horizontal overflow pixels").toBeLessThanOrEqual(1);
}

async function visibleAdBox(page: Page, placementId: string) {
  await expect(page.locator(`[data-testid="adslot-${placementId}"] [data-ad-variant]`)).toBeVisible();
  return page.locator(`[data-testid="adslot-${placementId}"] > div`).evaluateAll(
    (elements) => {
      const visible = elements.find((element) => {
        if (element.getAttribute("data-testid") === "top-sponsor-background") {
          return false;
        }

        const style = window.getComputedStyle(element);
        const rect = element.getBoundingClientRect();

        return style.display !== "none" && rect.width > 0 && rect.height > 0;
      });

      if (!visible) {
        return null;
      }

      const rect = visible.getBoundingClientRect();
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    },
  );
}

test.describe("LeedsWire private beta QA", () => {
  for (const route of routes) {
    test(`layout and console audit ${route}`, async ({ page }) => {
      await dismissPopupForLayoutAudit(page);
      const errors = attachErrorCollectors(page);

      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(750);

      await expect(page.locator("header").first()).toBeVisible();
      await expect(page.getByRole("link", { name: /Premier League News/i })).toBeVisible();
      await expect(page.getByRole("link", { name: /^Media$/i })).toBeVisible();
      await expectNoHorizontalOverflow(page);

      const clippedLinks = await page.locator("a").evaluateAll((links) =>
        links.filter((link) => {
          const rect = link.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && link.scrollWidth > rect.width + 2;
        }).length,
      );

      expect(clippedLinks, "clipped visible links").toBe(0);
      errors.assertClean();
    });
  }

  test("navigation and old redirects", async ({ page }) => {
    await dismissPopupForLayoutAudit(page);

    await page.goto("/");
    await page.locator("header a").first().click();
    await expect(page).toHaveURL("/");

    await page.getByRole("link", { name: /Premier League News/i }).click();
    await expect(page).toHaveURL(/\/premier-league-news$/);

    await page.getByRole("link", { name: /^Media$/i }).click();
    await expect(page).toHaveURL(/\/media$/);

    for (const oldRoute of ["/latest", "/official"]) {
      const response = await page.goto(oldRoute);
      expect(response?.status(), oldRoute).toBe(200);
      await expect(page).toHaveURL("/");
    }
  });

  test("advertising admin requires login and accepts valid password", async ({ page }) => {
    await page.goto("/admin/ads");
    await expect(page).toHaveURL(/\/admin\/login$/);

    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: /Sign in/i }).click();
    await expect(page).toHaveURL(/\/admin\/login\?error=invalid$/);
    await expect(page.getByText("Invalid password.")).toBeVisible();

    await page.getByLabel("Password").fill("e2e-admin");
    await page.getByRole("button", { name: /Sign in/i }).click();
    await expect(page).toHaveURL(/\/admin\/ads$/);
    await expect(page.getByRole("heading", { name: "Advertising Controls" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Advertising Status" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Campaign Status" })).toBeVisible();
  });

  test("advertising admin update API blocks unauthenticated writes", async ({ request }) => {
    const response = await request.post("/api/admin/ads/update", {
      data: {
        settingKey: "POPUP_ENABLED",
        settingValue: false,
      },
    });

    expect(response.status()).toBe(401);

    const creativeUpdate = await request.post("/api/admin/ads/creatives/update", {
      data: {
        creativeId: "00000000-0000-0000-0000-000000000000",
        action: "activate",
      },
    });
    expect(creativeUpdate.status()).toBe(401);

    const creativeUpload = await request.post("/api/admin/ads/creatives/upload", {
      multipart: {
        placement: "homepage-top",
      },
    });
    expect(creativeUpload.status()).toBe(401);
  });

  test("ad placements render at expected responsive sizes", async ({ page }, testInfo) => {
    await dismissPopupForLayoutAudit(page);
    const adPages = [
      { route: "/", prefix: "homepage" },
      { route: "/premier-league-news", prefix: "premier-league-news" },
      { route: "/media", prefix: "media" },
    ];

    for (const adPage of adPages) {
      await page.goto(adPage.route);

      const top = await visibleAdBox(page, `${adPage.prefix}-top`);
      const mid = await visibleAdBox(page, `${adPage.prefix}-mid`);
      const bottom = await visibleAdBox(page, `${adPage.prefix}-bottom`);

      expect(top, `${adPage.prefix} top ad`).not.toBeNull();
      expect(mid, `${adPage.prefix} mid ad`).not.toBeNull();
      expect(bottom, `${adPage.prefix} bottom ad`).not.toBeNull();

      if (adPage.prefix === "homepage") {
        const placementOrder = await page.evaluate(() => {
          const media = document.querySelector("#media");
          const bottomSlot = document.querySelector(
            '[data-testid="adslot-homepage-bottom"]',
          );

          return media && bottomSlot
            ? Boolean(
                media.compareDocumentPosition(bottomSlot) &
                  Node.DOCUMENT_POSITION_FOLLOWING,
              )
            : false;
        });

        expect(placementOrder, "homepage-bottom appears below Media").toBe(true);
      }

      if (testInfo.project.name === "mobile") {
        expect(top).toMatchObject({ width: 300, height: 100 });
        expect(mid).toMatchObject({ width: 300, height: 600 });
        expect(bottom).toMatchObject({ width: 300, height: 250 });
        await expect(page.getByTestId("sideskin-left")).toBeHidden();
        await expect(page.getByTestId("sideskin-right")).toBeHidden();
      } else if (testInfo.project.name === "desktop") {
        expect(top).toMatchObject({ width: 970, height: 250 });
        expect(mid).toMatchObject({ width: 970, height: 250 });
        expect(bottom).toMatchObject({ width: 970, height: 250 });
        await expect(page.getByTestId("top-sponsor-background")).toBeVisible();
        await expect(page.getByTestId("top-sponsor-background")).toHaveAttribute(
          "href",
          "https://www.leedswire.com/advertise",
        );
        const topSlot = page.getByTestId(`adslot-${adPage.prefix}-top`);
        const html5Creative = topSlot
          .locator('iframe[src^="/api/ads/html5/"]')
          .first();

        if ((await html5Creative.count()) > 0) {
          await expect(html5Creative).toBeVisible();
        } else {
          await expect(
            topSlot.locator('a[href="https://example.com"]').first(),
          ).toBeVisible();
        }
        if (adPage.prefix === "media") {
          await expect(page.getByTestId("sideskin-left")).toBeHidden();
          await expect(page.getByTestId("sideskin-right")).toBeHidden();
        } else {
          await expect(page.getByTestId("sideskin-left")).toBeVisible();
          await expect(page.getByTestId("sideskin-right")).toBeVisible();
          await expect(
            page.locator("a").filter({ has: page.getByTestId("sideskin-left") }),
          ).toHaveAttribute("href", "https://www.leedswire.com/advertise");
          await expect(
            page.locator("a").filter({ has: page.getByTestId("sideskin-right") }),
          ).toHaveAttribute("href", "https://www.leedswire.com/advertise");
        }
      } else {
        // Existing desktop creative scales proportionally to the narrower tablet container.
        for (const box of [top!, mid!, bottom!]) expect(box.height).toBeCloseTo(box.width * 250 / 970, 0);
        await expect(page.getByTestId("sideskin-left")).toBeHidden();
        await expect(page.getByTestId("sideskin-right")).toBeHidden();
      }

      await expectNoHorizontalOverflow(page);
    }
  });

  test("media modal opens and exposes YouTube CTA", async ({ page }) => {
    await dismissPopupForLayoutAudit(page);
    await page.goto("/media");

    await expect(page.getByText("Leeds United Official").first()).toBeVisible();
    await expect(page.getByText("The Square Ball").first()).toBeVisible();
    await expect(page.getByText("One Leeds").first()).toBeVisible();
    await expect(page.getByText("Moustachi1").first()).toBeVisible();
    await expect(page.getByText("The Leeds View").first()).toBeVisible();

    await page.getByTestId("video-card").first().click();
    await expect(page.getByRole("dialog").filter({has:page.getByRole("button",{name:"Close video",exact:true})})).toBeVisible();
    await expect(page.getByRole("link", { name: /Watch on YouTube/i })).toBeVisible();
  });

  test("popup click-through, close, and session dismissal", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByTestId("promo-popup-close")).toBeVisible({
      timeout: 5_000,
    });
    await expect(page.getByTestId("promo-popup")).toBeVisible();

    const popupPromise = page.waitForEvent("popup");
    await expect(page.getByTestId("promo-popup-creative")).toHaveAttribute(
      "href",
      "https://www.leedswire.com/advertise",
    );
    await page.getByTestId("promo-popup-creative").click();
    const popup = await popupPromise;
    await popup.close();

    await page.getByTestId("promo-popup-close").click();
    await expect(page.getByTestId("promo-popup")).toBeHidden();

    await page.reload();
    await page.waitForTimeout(500);
    await expect(page.getByTestId("promo-popup")).toBeHidden();
  });
});
