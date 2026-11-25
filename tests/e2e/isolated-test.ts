import { createHash } from "node:crypto";
import { test as base, expect } from "@playwright/test";

// Also covers new tabs. No analytics, embeds, publisher requests or ad click-throughs leave the browser.
export const test = base.extend({
  context: async ({ context }, runTest, info) => {
    const bytes = createHash("sha256").update(info.project.name + info.title).digest();
    await context.setExtraHTTPHeaders({ "x-forwarded-for": `192.${bytes[0]}.${bytes[1]}.${bytes[2]}` });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (["localhost", "127.0.0.1"].includes(url.hostname)) return route.continue();
      const type = route.request().resourceType();
      if (type === "image") return route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aG1sAAAAASUVORK5CYII=", "base64") });
      return route.fulfill({ status: 200, contentType: type === "script" ? "application/javascript" : "text/html", body: "" });
    });
    await runTest(context);
  },
});
export { expect };
