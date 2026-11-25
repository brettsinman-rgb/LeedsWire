import { getAdminSession } from "./auth";
import { enforceRateLimit, RequestSecurityError, requireSameOrigin } from "../security";

export async function requireAdminRequest(request: Request) {
  const session = await getAdminSession();
  if (!session) throw new RequestSecurityError(401, "Unauthorized");
  requireSameOrigin(request);
  await enforceRateLimit("admin-write", session.actor, 60, 60);
  return session;
}
