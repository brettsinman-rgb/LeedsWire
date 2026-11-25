import { NextResponse } from "next/server";
import { getPushConfig } from "@/lib/pushConfig";
import { getPushSubscriptionByEndpoint } from "@/lib/pushStore";
import { isAllowedPushEndpoint } from "@/lib/pushValidation";
import { ownsPushSubscription } from "@/lib/pushOwnership";
import { clientAddress, enforceRateLimit, securityErrorResponse } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = getPushConfig();
  const endpoint = new URL(request.url).searchParams.get("endpoint");
  let subscription = null;
  if (endpoint) {
    if (!isAllowedPushEndpoint(endpoint)) return NextResponse.json({ error: "Invalid endpoint" }, { status: 400 });
    try {
      await enforceRateLimit("push-status", clientAddress(request.headers), 120, 60);
      const stored = await getPushSubscriptionByEndpoint(endpoint);
      if (stored && ownsPushSubscription(request.headers.get("x-leedswire-push-auth"), stored.auth)) subscription = stored;
    } catch (error) { return securityErrorResponse(error); }
  }

  return NextResponse.json({
    configured: Boolean(config.vapidPublicKey),
    publicKey: config.vapidPublicKey || null,
    subscribed: Boolean(subscription?.is_active),
    preferences: subscription?.is_active
      ? {
          matchAlerts: subscription.notification_match_alerts,
          fullTimeResults: subscription.notification_full_time,
          dailyBrief: subscription.notification_daily_brief,
        }
      : null,
  }, { headers: { "cache-control": "no-store" } });
}
