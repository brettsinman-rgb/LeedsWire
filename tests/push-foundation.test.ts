import assert from "node:assert/strict";
import fs from "node:fs";
import {
  envFlag,
  isPermanentPushFailure,
  shapePushPayload,
  validatePushSubscription,
} from "../src/lib/pushValidation";
import { supportsPushPrompt } from "../src/lib/pushClientSupport";
import { endpointFilter, pushSubscriptionRow } from "../src/lib/pushStoreRequest";
import { PUSH_PROMPT_ENGAGEMENT_DELAY_MS } from "../src/config/pushPrompt";

const valid = validatePushSubscription({
  endpoint: "https://fcm.googleapis.com/fcm/send/fixture",
  keys: { p256dh: Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]).toString("base64url"), auth: Buffer.alloc(16, 2).toString("base64url") },
});
assert.ok(valid);
assert.deepEqual(valid.preferences, { dailyBrief: false, matchAlerts: true, fullTimeResults: true });
assert.equal(validatePushSubscription({ endpoint: "http://unsafe.test", keys: {} }), null);

const row = pushSubscriptionRow(valid, { userAgent: "Browser", platform: "Android" });
assert.equal(row.endpoint, valid.endpoint);
assert.equal(row.notification_match_alerts, true);
assert.equal(row.notification_daily_brief, false);
assert.equal(endpointFilter(valid.endpoint), "endpoint=eq.https%3A%2F%2Ffcm.googleapis.com%2Ffcm%2Fsend%2Ffixture");

assert.equal(envFlag("true"), true);
assert.equal(envFlag("TRUE"), true);
assert.equal(envFlag(undefined), false);
assert.equal(envFlag("false"), false);
assert.equal(PUSH_PROMPT_ENGAGEMENT_DELAY_MS, 25_000);
assert.equal(isPermanentPushFailure(404), true);
assert.equal(isPermanentPushFailure(410), true);
assert.equal(isPermanentPushFailure(500), false);

assert.equal(supportsPushPrompt({ hasServiceWorker: true, hasPushManager: true, hasNotification: true, isIos: true, isStandalone: false }), false);
assert.equal(supportsPushPrompt({ hasServiceWorker: true, hasPushManager: true, hasNotification: true, isIos: true, isStandalone: true }), true);
assert.equal(supportsPushPrompt({ hasServiceWorker: false, hasPushManager: true, hasNotification: true, isIos: false, isStandalone: false }), false);

assert.deepEqual(shapePushPayload({ title: "Test", body: "Safe", destinationUrl: "https://evil.test", icon: "https://evil.test/icon", tag: "test" }), {
  title: "Test", body: "Safe", destinationUrl: "/", icon: "/images/favicon.png", tag: "test",
});

const migration = fs.readFileSync("supabase/migrations/006_push_notifications.sql", "utf8");
assert.match(migration, /unique \(event_type, fixture_id\)/);
assert.match(migration, /endpoint text not null unique/);
assert.match(migration, /enable row level security/);

console.log("push foundation tests passed");
