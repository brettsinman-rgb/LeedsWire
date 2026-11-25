import { NextResponse } from "next/server";
import { deactivatePushSubscription, getPushSubscriptionByEndpoint } from "@/lib/pushStore";
import { isAllowedPushEndpoint } from "@/lib/pushValidation";
import { ownsPushSubscription } from "@/lib/pushOwnership";
import { clientAddress, enforceRateLimit, readBoundedJson, requireSameOrigin, securityErrorResponse } from "@/lib/security";

export async function POST(request: Request) {
  let body: unknown;
  try {
    requireSameOrigin(request);
    await enforceRateLimit("push-unsubscribe", clientAddress(request.headers), 20, 900);
    body = await readBoundedJson(request);
  } catch (error) { return securityErrorResponse(error); }
  const endpoint = body && typeof body === "object" && "endpoint" in body
    ? (body as { endpoint?: unknown }).endpoint
    : null;
  if (!isAllowedPushEndpoint(endpoint)) {
    return NextResponse.json({ ok: false, error: "Invalid push endpoint" }, { status: 400 });
  }

  try {
    const existing = await getPushSubscriptionByEndpoint(endpoint);
    if (!existing || !ownsPushSubscription(request.headers.get("x-leedswire-push-auth"), existing.auth)) {
      return NextResponse.json({ ok: false, error: "Subscription proof required" }, { status: 403 });
    }
    await deactivatePushSubscription(endpoint);
    return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to remove push subscription" }, { status: 503 });
  }
}
