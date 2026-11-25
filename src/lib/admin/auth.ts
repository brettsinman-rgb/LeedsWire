import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { privateFingerprint, securityRpc } from "../security";

export const ADMIN_SESSION_COOKIE = "leedswire_admin";
export const ADMIN_SESSION_SECONDS = 8 * 60 * 60;
export type AdminIdentity = { userId: string | null; authSessionId: string | null; assurance: "aal1" | "aal2" };
export type AdminSession = { actor: string };
export function adminAuthMode(): "legacy" | "supabase" {
  const mode = process.env.LEEDSWIRE_ADMIN_AUTH_MODE ?? "legacy";
  if (mode !== "legacy" && mode !== "supabase") throw new Error("Invalid admin authentication configuration");
  return mode;
}
export function getAdminPassword() { return process.env.LEEDSWIRE_ADMIN_PASSWORD?.trim() ?? ""; }
export function isAdminPasswordConfigured() { return getAdminPassword().length > 0; }
export function isValidAdminPassword(value: FormDataEntryValue | null) {
  const password = getAdminPassword();
  if (!password || typeof value !== "string" || value.length > 1024) return false;
  const left = Buffer.from(value), right = Buffer.from(password);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function createAdminSessionCookieValue() { return `v2.${randomBytes(32).toString("base64url")}`; }
export function sessionHash(value: string) { return createHash("sha256").update(value).digest("hex"); }
function credentialVersion() { return adminAuthMode() === "legacy" ? privateFingerprint(`admin-password:${getAdminPassword()}`) : null; }
export async function readAdminSessionValue(value?: string): Promise<AdminSession | null> {
  if (!value || !/^v2\.[A-Za-z0-9_-]{43}$/.test(value)) return null;
  if (adminAuthMode() === "legacy" && !isAdminPasswordConfigured()) return null;
  const session = await securityRpc<AdminSession | null>("read_admin_session", {
    input_hash: sessionHash(value), input_mode: adminAuthMode(), input_credential_version: credentialVersion(),
  });
  return session && typeof session.actor === "string" ? session : null;
}
export async function isValidAdminSessionValue(value?: string) {
  try { return Boolean(await readAdminSessionValue(value)); } catch { return false; }
}
export async function getAdminSession() {
  const cookieStore = await cookies();
  try { return await readAdminSessionValue(cookieStore.get(ADMIN_SESSION_COOKIE)?.value); } catch { return null; }
}
export async function hasAdminSession() { return Boolean(await getAdminSession()); }
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" });
export async function setAdminSessionCookie(identity: AdminIdentity) {
  const value = createAdminSessionCookieValue();
  await securityRpc("issue_admin_session", { input_hash: sessionHash(value), input_mode: adminAuthMode(),
    input_user_id: identity.userId, input_auth_session_id: identity.authSessionId, input_assurance: identity.assurance,
    input_credential_version: credentialVersion() });
  if (!(await readAdminSessionValue(value))) throw new Error("Administrator access denied");
  (await cookies()).set(ADMIN_SESSION_COOKIE, value, { ...cookieOptions(), maxAge: ADMIN_SESSION_SECONDS });
}
export async function clearAdminSessionCookie() {
  const cookieStore = await cookies();
  const value = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (value && /^v2\.[A-Za-z0-9_-]{43}$/.test(value)) await securityRpc("revoke_admin_session", { input_hash: sessionHash(value) });
  cookieStore.set(ADMIN_SESSION_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
}
