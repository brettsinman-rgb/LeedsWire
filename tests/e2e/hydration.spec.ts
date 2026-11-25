import { expect, test } from "./isolated-test";
test.use({ timezoneId: "Australia/Brisbane" });
test("video dates hydrate identically across server and browser time zones", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const path of ["/", "/media"]) {
    await page.goto(path);
    await expect(page.getByTestId("video-card").first()).toBeVisible();
    await page.getByTestId("video-card").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Close video" }).click();
  }
  expect(errors).toEqual([]);
});
