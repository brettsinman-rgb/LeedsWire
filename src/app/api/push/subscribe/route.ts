import { NextResponse } from "next/server";
import { getPushSubscriptionByEndpoint, upsertPushSubscription } from "@/lib/pushStore";
import { ownsPushSubscription } from "@/lib/pushOwnership";
import { clientAddress, enforceRateLimit, readBoundedJson, requireSameOrigin, securityErrorResponse } from "@/lib/security";
import { validatePushSubscription } from "@/lib/pushValidation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    requireSameOrigin(request);
    await enforceRateLimit("push-subscribe", clientAddress(request.headers), 20, 900);
    body = await readBoundedJson(request);
  } catch (error) { return securityErrorResponse(error); }
  const subscription = validatePushSubscription(body);
  if (!subscription) {
    return NextResponse.json({ ok: false, error: "Invalid push subscription" }, { status: 400 });
  }

  try {
    const existing = await getPushSubscriptionByEndpoint(subscription.endpoint);
    if (existing && (!ownsPushSubscription(subscription.keys.auth, existing.auth) || subscription.keys.p256dh !== existing.p256dh)) {
      return NextResponse.json({ ok: false, error: "Subscription proof required" }, { status: 403 });
    }
    const result = await upsertPushSubscription(subscription, {
      userAgent: request.headers.get("user-agent") ?? undefined,
      platform: request.headers.get("sec-ch-ua-platform")?.replaceAll('"', "") ?? undefined,
    });
    return NextResponse.json(
      { ok: true, persisted: result.persisted },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[LeedsWire push] subscription persistence failed", {
        error: error instanceof Error ? error.message : "Unknown storage error",
      });
    }
    return NextResponse.json(
      { ok: false, persisted: false, error: "Unable to save push subscription", code: "PUSH_STORAGE_FAILED" },
      { status: 503 },
    );
  }
}
