import type { Page } from "@playwright/test";
import { expect, test } from "./isolated-test";

const fixtureResponse = {
  fixture: {
    homeTeam: "Leeds United",
    awayTeam: "Nottingham Forest",
    opponent: "Nottingham Forest",
    competition: "Premier League",
    kickoffAt: "2030-08-22T14:00:00.000Z",
    venue: "Elland Road, Leeds",
    isHome: true,
    leedsCrestUrl: null,
    opponentCrestUrl: null,
    matchCentreUrl: null,
    sourceUrl: "https://www.leedsunited.com/en/matches/mens/fixtures",
    lastFetchedAt: "2030-08-01T00:00:00.000Z",
  },
};

type Frame = {
  time: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  opacity: number;
  transform: string;
  translate: string;
};

type FixtureQa = {
  loadAt: number;
  frames: Frame[];
};

async function prepareFixtureQa(page: Page) {
  await page.route("**/api/fixtures/next", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(fixtureResponse),
    });
  });

  await page.addInitScript(() => {
    window.sessionStorage.removeItem("leedswire-next-fixture-seen");

    const qa: FixtureQa = {
      loadAt: 0,
      frames: [],
    };
    (
      window as typeof window & {
        __fixtureQa: FixtureQa;
      }
    ).__fixtureQa = qa;

    window.addEventListener("load", () => {
      qa.loadAt = performance.now();
    });

    const beginObserving = () => {
      let isSampling = false;
      const sample = () => {
        const popup = document.querySelector<HTMLElement>(
          '[data-testid="next-fixture-popup"]',
        );

        if (!popup) {
          isSampling = false;
          return;
        }

        const rect = popup.getBoundingClientRect();
        const style = getComputedStyle(popup);
        qa.frames.push({
          time: performance.now(),
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          opacity: Number.parseFloat(style.opacity),
          transform: style.transform,
          translate: style.translate,
        });
        requestAnimationFrame(sample);
      };

      const observer = new MutationObserver(() => {
        if (
          !isSampling &&
          document.querySelector('[data-testid="next-fixture-popup"]')
        ) {
          isSampling = true;
          sample();
        }
      });

      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
      });
    };

    if (document.documentElement) {
      beginObserving();
    } else {
      document.addEventListener("DOMContentLoaded", beginObserving, {
        once: true,
      });
    }
  });
}

async function readFixtureQa(page: Page) {
  return page.evaluate(
    () =>
      (
        window as typeof window & {
          __fixtureQa: FixtureQa;
        }
      ).__fixtureQa,
  );
}

test("desktop popup enters from the right and exits to the right", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop");
  await prepareFixtureQa(page);
  await page.goto("/", { waitUntil: "load" });

  await page.waitForTimeout(450);
  await expect(page.getByTestId("next-fixture-popup")).toHaveCount(0);

  const popup = page.getByTestId("next-fixture-popup");
  await expect(popup).toBeVisible();
  await page.waitForFunction(() => {
    const element = document.querySelector<HTMLElement>(
      '[data-testid="next-fixture-popup"]',
    );
    return element && Number.parseFloat(getComputedStyle(element).opacity) >= 0.999;
  });

  const qa = await readFixtureQa(page);
  const first = qa.frames[0];
  const final = qa.frames.at(-1)!;

  expect(first.time - qa.loadAt).toBeGreaterThanOrEqual(550);
  expect(first.left).toBeGreaterThanOrEqual(1920);
  expect(first.opacity).toBe(0);
  expect(first.translate).not.toBe("none");
  expect(final.left).toBeLessThan(1920);
  expect(final.opacity).toBeGreaterThanOrEqual(0.999);
  expect(Math.abs(first.top - final.top)).toBeLessThan(1);
  expect(
    qa.frames.some(
      (frame) =>
        frame.left < first.left &&
        frame.left > final.left,
    ),
  ).toBe(true);
  expect(qa.frames.some((frame) => frame.opacity > first.opacity)).toBe(true);

  const settledBox = await popup.boundingBox();
  expect(settledBox?.width).toBe(400);
  expect(
    Math.abs(1920 - (settledBox!.x + settledBox!.width) - 24),
  ).toBeLessThan(0.5);
  const expectedDesktopTop = await page.evaluate(() => {
    const headerOffset = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--lw-header-offset",
      ),
    );
    return headerOffset + 24;
  });
  expect(Math.abs(settledBox!.y - expectedDesktopTop)).toBeLessThan(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth === window.innerWidth,
    ),
  ).toBe(true);

  const framesBeforeExit = qa.frames.length;
  await popup
    .getByRole("button", { name: "Close next fixture" })
    .click({ force: true });
  await page.waitForFunction(({ settledLeft, settledTop }) => {
    const element = document.querySelector<HTMLElement>(
      '[data-testid="next-fixture-popup"]',
    );
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    return rect.left > settledLeft + 1 && Math.abs(rect.top - settledTop) < 1;
  }, { settledLeft: settledBox!.x, settledTop: settledBox!.y });

  const exitingBox = await popup.boundingBox();
  expect(exitingBox).not.toBeNull();
  expect(exitingBox!.x).toBeGreaterThan(settledBox!.x);
  expect(Math.abs(exitingBox!.y - settledBox!.y)).toBeLessThan(1);

  await expect(popup).toHaveCount(0);
  const afterExit = await readFixtureQa(page);
  const exitFrames = afterExit.frames.slice(framesBeforeExit);
  const lastExitFrame = exitFrames.at(-1);

  expect(lastExitFrame?.left).toBeGreaterThanOrEqual(1920);
  expect(Math.abs(lastExitFrame!.top - settledBox!.y)).toBeLessThan(1);
  expect(lastExitFrame?.opacity).toBeLessThanOrEqual(0.02);
});

test("mobile popup enters from above and exits upward", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile");
  await prepareFixtureQa(page);
  await page.goto("/", { waitUntil: "load" });

  const popup = page.getByTestId("next-fixture-popup");
  await expect(popup).toBeVisible();
  await page.waitForFunction(() =>
    (window as typeof window & { __fixtureQa: FixtureQa }).__fixtureQa.frames.at(-1)?.opacity === 1,
  );

  const qa = await readFixtureQa(page);
  const first = qa.frames[0];
  const final = qa.frames.at(-1)!;

  expect(first.bottom).toBeLessThanOrEqual(0);
  expect(first.top).toBeLessThan(final.top);
  expect(Math.abs(first.left - final.left)).toBeLessThan(1);
  expect(final.opacity).toBe(1);

  const settledBox = await popup.boundingBox();
  const expectedMobileTop = await page.evaluate(() => {
    const headerOffset = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--lw-header-offset",
      ),
    );
    return headerOffset + 24;
  });
  expect(settledBox!.x).toBeCloseTo(16, 0);
  expect(390 - settledBox!.x - settledBox!.width).toBeCloseTo(16, 0);
  expect(settledBox!.y).toBeGreaterThanOrEqual(expectedMobileTop);

  const framesBeforeExit = qa.frames.length;
  await popup
    .getByRole("button", { name: "Close next fixture" })
    .click({ force: true });
  await page.waitForFunction((settledTop) => {
    const element = document.querySelector<HTMLElement>(
      '[data-testid="next-fixture-popup"]',
    );
    return (
      element && element.getBoundingClientRect().top < Number(settledTop) - 1
    );
  }, settledBox!.y);
  await expect(popup).toHaveCount(0);

  const afterExit = await readFixtureQa(page);
  const lastExitFrame = afterExit.frames.slice(framesBeforeExit).at(-1);
  expect(lastExitFrame?.bottom).toBeLessThanOrEqual(0);
  expect(Math.abs(lastExitFrame!.left - final.left)).toBeLessThan(1);
  expect(lastExitFrame?.opacity).toBeLessThanOrEqual(0.02);
});

test("reduced motion uses opacity without directional movement", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await prepareFixtureQa(page);
  await page.goto("/", { waitUntil: "load" });

  const popup = page.getByTestId("next-fixture-popup");
  await expect(popup).toBeVisible();
  await page.waitForTimeout(180);

  const qa = await readFixtureQa(page);
  const first = qa.frames[0];
  const final = qa.frames.at(-1)!;

  expect(Math.abs(first.left - final.left)).toBeLessThan(1);
  expect(Math.abs(first.top - final.top)).toBeLessThan(1);
  expect(["none", "0px"]).toContain(first.translate);
  expect(first.opacity).toBe(0);
  expect(final.opacity).toBeGreaterThanOrEqual(0.999);
});
