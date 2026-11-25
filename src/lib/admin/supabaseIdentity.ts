import type { AdminIdentity } from "./auth";

type AuthUser = { id: string; email_confirmed_at?: string; is_anonymous?: boolean; factors?: { id: string; factor_type: string; status: string }[] };
type Tokens = { access_token: string };
export async function authenticateSupabaseAdmin(email: string, password: string, code: string): Promise<AdminIdentity> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || email.length > 254 || password.length > 1024 || (code && !/^\d{6}$/.test(code))) throw new Error("Sign-in unavailable");
  async function auth<T>(path: string, token?: string, body?: unknown): Promise<T> {
    const response = await fetch(`${url}/auth/v1/${path}`, {
      method: body ? "POST" : "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
      headers: { apikey: key!, ...(token ? { authorization: `Bearer ${token}` } : {}), "content-type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) throw new Error("Sign-in rejected");
    return response.json() as Promise<T>;
  }
  let tokens = await auth<Tokens>("token?grant_type=password", undefined, { email, password });
  let user = await auth<AuthUser>("user", tokens.access_token);
  if (!user.email_confirmed_at || user.is_anonymous || !/^[0-9a-f-]{36}$/i.test(user.id)) throw new Error("Sign-in rejected");
  // Authorization is private server-managed data, never editable user_metadata.
  const allowed = await fetch(`${url}/rest/v1/leedswire_admins?user_id=eq.${user.id}&enabled=eq.true&select=require_mfa`, {
    headers: { apikey: key, authorization: `Bearer ${key}` }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
  });
  if (!allowed.ok) throw new Error("Sign-in unavailable");
  const admins = await allowed.json() as { require_mfa: boolean }[];
  if (admins.length !== 1) throw new Error("Sign-in rejected");
  const authorizedUserId = user.id;
  const factor = user.factors?.find(f => f.factor_type === "totp" && f.status === "verified");
  if (admins[0].require_mfa || factor) {
    if (!factor || !/^\d{6}$/.test(code)) throw new Error("Sign-in rejected");
    const challenge = await auth<{ id: string }>(`factors/${encodeURIComponent(factor.id)}/challenge`, tokens.access_token, {});
    tokens = await auth<Tokens>(`factors/${encodeURIComponent(factor.id)}/verify`, tokens.access_token, { challenge_id: challenge.id, code });
    user = await auth<AuthUser>("user", tokens.access_token);
  }
  // This token was just verified by Auth /user. Claims are not trusted before that check.
  const claims = JSON.parse(Buffer.from(tokens.access_token.split(".")[1], "base64url").toString()) as { sub: string; session_id: string; aal: string; exp: number };
  if (user.id !== authorizedUserId || claims.sub !== user.id || !Number.isFinite(claims.exp) || !/^[0-9a-f-]{36}$/i.test(claims.session_id) || claims.exp <= Date.now() / 1000 || !["aal1", "aal2"].includes(claims.aal)) throw new Error("Sign-in rejected");
  if ((admins[0].require_mfa || factor) && claims.aal !== "aal2") throw new Error("Sign-in rejected");
  return { userId: user.id, authSessionId: claims.session_id, assurance: claims.aal as "aal1" | "aal2" };
}
