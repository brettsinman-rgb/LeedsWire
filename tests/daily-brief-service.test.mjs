import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = ts.transpileModule(fs.readFileSync("src/lib/dailyBriefService.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const now = new Date("2026-01-15T11:30:00Z");
const topStory = { id: "test-story", title: "Leeds United transfer news", standfirst: "Latest news", sourceId: "leeds-live", publishedAt: now.toISOString(), url: "https://www.leeds-live.co.uk/sport/leeds-united/transfer-story-123456", category: "news", tags: ["Leeds United"] };

async function scenario(options = {}) {
  const calls = { reserved: 0, sent: 0, completed: 0, status: 0, maximumConcurrency: 0 };
  let active = 0;
  const rows = Array.from({ length: 53 }, (_, i) => ({ id: String(i).padStart(3, "0") }));
  const store = {
    getDailyBriefDuplicateState: async () => ({ articleAlreadySent: Boolean(options.duplicate), dateAlreadyUsed: false }),
    countDailyBriefSubscribers: async () => rows.length,
    reserveDailyBriefEvent: async () => { calls.reserved++; return options.race ? null : "event-id"; },
    getDailyBriefSubscribers: async after => after === null ? rows.slice(0, 50) : rows.slice(50),
    completeDailyBriefEvent: async () => { calls.completed++; },
    updateDailyBriefStatus: async () => { calls.status++; },
  };
  const dependencies = {
    "server-only": {},
    "@/lib/dailyBrief": require("../.test-build/src/lib/dailyBrief.js"),
    "@/lib/dailyBriefClick": { dailyBriefClickUrl: id => `/api/push/daily-brief/click?event=${id}` },
    "@/lib/topStory": { getHomepageStories: async () => ({ topStory }) },
    "@/lib/pushConfig": { getPushConfig: () => ({ pushEnabled: true, dailyBriefPushEnabled: !options.disabled }) },
    "@/lib/pushStore": store,
    "@/lib/pushService": { sendPushToSubscription: async row => {
      calls.sent++; active++; calls.maximumConcurrency = Math.max(active, calls.maximumConcurrency);
      await new Promise(resolve => setTimeout(resolve, 1)); active--;
      return row.id === "000" ? { sent: false, permanent: true, failureCategory: "expired" } : { sent: true };
    } },
  };
  const exports = {};
  vm.runInNewContext(source, { exports, Date, require: name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected service dependency: ${name}`);
    return dependencies[name];
  } });
  const report = await exports.runDailyBrief({ now, dryRun: Boolean(options.dryRun) });
  return { report, calls };
}

const delivered = await scenario();
assert.equal(delivered.report.attempted, 53);
assert.equal(delivered.report.sent, 52);
assert.equal(delivered.report.expired, 1);
assert.equal(delivered.calls.maximumConcurrency, 5);
assert.equal(delivered.calls.completed, 1);
for (const options of [{ duplicate: true }, { race: true }, { disabled: true }, { dryRun: true }]) {
  const result = await scenario(options);
  assert.equal(result.calls.sent, 0);
  assert.equal(result.calls.completed, 0);
  if (options.dryRun) { assert.equal(result.calls.status, 0); assert.equal(result.calls.reserved, 0); }
}
console.log("daily brief service tests passed (53 fake recipients, pagination, concurrency, expiry, duplicate/race/disabled/dry-run; no network)");
