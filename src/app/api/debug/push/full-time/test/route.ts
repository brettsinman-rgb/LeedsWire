import { requireAdminRequest } from "@/lib/admin/request";
import { readBoundedBody, securityErrorResponse } from "@/lib/security";
import { fullTimeTestResponse } from "@/lib/fullTimeHttp";
import { getPushConfig } from "@/lib/pushConfig";
import { getPushSubscriptionById } from "@/lib/pushStore";
import { sendPushToSubscription } from "@/lib/pushService";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    await requireAdminRequest(request);
    const bytes = await readBoundedBody(request, 8192);
    request = new Request(request.url, { method: "POST", headers: request.headers, body: new Blob([bytes.buffer as ArrayBuffer]) });
  } catch (error) { return securityErrorResponse(error); }
  return fullTimeTestResponse(request, {
    authorized: async () => true, pushEnabled: getPushConfig().pushEnabled,
    getSubscription: getPushSubscriptionById,
    send: (subscription, payload) => sendPushToSubscription(subscription, payload, { timeout: 8_000 }),
  });
}
