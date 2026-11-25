export type PushPreferences = {
  dailyBrief: boolean;
  matchAlerts: boolean;
  fullTimeResults: boolean;
};

export type ValidPushSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  preferences: PushPreferences;
};

const MAX_ENDPOINT_LENGTH = 4096;
const MAX_KEY_LENGTH = 512;

export function isAllowedPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length > MAX_ENDPOINT_LENGTH) return false;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password || url.hash || (url.port && url.port !== "443")) return false;
    if (url.hostname === "fcm.googleapis.com") return /^\/fcm\/send\/[^/]+$/.test(url.pathname) && !url.search;
    if (url.hostname === "web.push.apple.com") return url.pathname.length > 1 && !url.search;
    if (/^(?:[a-z0-9-]+\.)?push\.services\.mozilla\.com$/.test(url.hostname)) return /^\/wpush\/v[12]\/[^/]+$/.test(url.pathname) && !url.search;
    return /^[a-z0-9-]+\.notify\.windows\.com$/.test(url.hostname) && url.pathname === "/w/" && Boolean(url.searchParams.get("token"));
  } catch { return false; }
}

export function isPushKey(value: unknown, bytes: number) {
  if (typeof value !== "string" || value.length > MAX_KEY_LENGTH || !/^[A-Za-z0-9_-]+={0,2}$/.test(value)) return false;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === bytes && (bytes !== 65 || decoded[0] === 4) && decoded.toString("base64url") === value.replace(/=+$/, "");
}

export function envFlag(value: string | undefined) {
  return value?.trim().toLowerCase() === "true";
}

export function validatePushSubscription(body: unknown): ValidPushSubscription | null {
  if (!body || typeof body !== "object") return null;
  const value = body as Record<string, unknown>;
  const keys = value.keys;
  if (!keys || typeof keys !== "object") return null;
  const keyValues = keys as Record<string, unknown>;
  const endpoint = value.endpoint;
  const p256dh = keyValues.p256dh;
  const auth = keyValues.auth;
  if (
    !isAllowedPushEndpoint(endpoint) ||
    typeof p256dh !== "string" || !isPushKey(p256dh, 65) ||
    typeof auth !== "string" || !isPushKey(auth, 16)
  ) return null;

  const preferences = value.preferences;
  const selected = preferences && typeof preferences === "object"
    ? preferences as Record<string, unknown>
    : {};
  return {
    endpoint,
    keys: { p256dh, auth },
    preferences: {
      dailyBrief: typeof selected.dailyBrief === "boolean" ? selected.dailyBrief : false,
      matchAlerts: typeof selected.matchAlerts === "boolean" ? selected.matchAlerts : true,
      fullTimeResults: typeof selected.fullTimeResults === "boolean" ? selected.fullTimeResults : true,
    },
  };
}

export type SafePushPayload = {
  title: string;
  body: string;
  icon: string;
  badge?: string;
  destinationUrl: string;
  tag: string;
  fixtureId?: string;
  dailyBriefEventId?: string;
};

export function shapePushPayload(input: Partial<SafePushPayload>): SafePushPayload {
  const destinationUrl = input.destinationUrl?.startsWith("/") && !input.destinationUrl.startsWith("//") && !input.destinationUrl.includes("\\")
    ? input.destinationUrl
    : "/";
  return {
    title: String(input.title ?? "LeedsWire").slice(0, 100),
    body: String(input.body ?? "").slice(0, 240),
    icon: input.icon?.startsWith("/") ? input.icon : "/images/favicon.png",
    ...(input.badge?.startsWith("/") ? { badge: input.badge } : {}),
    destinationUrl,
    tag: String(input.tag ?? "leedswire").slice(0, 100),
    ...(input.fixtureId ? { fixtureId: String(input.fixtureId).slice(0, 100) } : {}),
    ...(input.dailyBriefEventId
      ? { dailyBriefEventId: String(input.dailyBriefEventId).slice(0, 100) }
      : {}),
  };
}

export function isPermanentPushFailure(statusCode: number) {
  return statusCode === 404 || statusCode === 410;
}
