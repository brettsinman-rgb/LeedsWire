import { createHmac } from "node:crypto";
import { isIP } from "node:net";

export class RequestSecurityError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function securityRpc<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new RequestSecurityError(503, "Security service unavailable.");
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => { throw new RequestSecurityError(503, "Security service unavailable."); });
  if (!response.ok) throw new RequestSecurityError(503, "Security service unavailable.");
  // PostgREST returns no body for successful void RPCs (session issue/revoke).
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function privateFingerprint(value: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new RequestSecurityError(503, "Security service unavailable.");
  return createHmac("sha256", key).update(value).digest("hex");
}

export function clientAddress(headers: Headers) {
  // Only Vercel's overwritten header is trusted. Other hosts share a conservative bucket.
  if (process.env.VERCEL !== "1") return "local-or-untrusted-proxy";
  const address = headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  return isIP(address) ? address : "unknown";
}

export async function enforceRateLimit(scope: string, identity: string, limit: number, seconds: number) {
  const allowed = await securityRpc<boolean>("consume_security_limit", {
    input_key: privateFingerprint(`${scope}:${identity}`), input_limit: limit, input_seconds: seconds,
  });
  if (allowed !== true) throw new RequestSecurityError(429, "Too many requests. Try again later.");
}

export function requireSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== new URL(request.url).origin)) {
    throw new RequestSecurityError(403, "Cross-site request rejected.");
  }
}

export async function readBoundedBody(request: Request, maxBytes: number) {
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > maxBytes)) throw new RequestSecurityError(413, "Request too large.");
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new RequestSecurityError(413, "Request too large."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

export async function readBoundedJson(request: Request, maxBytes = 8192): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") throw new RequestSecurityError(415, "JSON is required.");
  const bytes = await readBoundedBody(request, maxBytes);
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new RequestSecurityError(400, "Invalid JSON."); }
}

export function securityErrorResponse(error: unknown) {
  const known = error instanceof RequestSecurityError;
  const status = known ? error.status : 503;
  return Response.json({ ok: false, error: known ? error.message : "Service unavailable." }, {
    status, headers: { "cache-control": "no-store", ...(status === 429 ? { "retry-after": "900" } : {}) },
  });
}
