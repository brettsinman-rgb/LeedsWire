/* Test-only preload. Every external fetch is simulated; other outbound sockets fail closed. */
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Node --require preload is CommonJS.
const net = require("node:net");
if (process.env.LEEDSWIRE_ISOLATED_TEST !== "1") throw new Error("Offline preload requires isolated test mode");
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = typeof options === "object" ? options.host : typeof args[1] === "string" ? args[1] : undefined;
  if (host && !["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) {
    throw new Error("Isolated tests blocked an outbound socket");
  }
  return connect.apply(this, args);
};
const originalFetch = globalThis.fetch;
const settings = Object.fromEntries(["ADS_ENABLED", "HOUSE_ADS_ENABLED", "POPUP_ENABLED", "SIDE_SKINS_ENABLED", "SPONSOR_BACKGROUND_ENABLED", "TOP_AD_ENABLED", "MID_AD_ENABLED", "BOTTOM_AD_ENABLED"].map(key => [key, true]));
const audit = [];
const sessions = new Map();
const subscriptions = new Map();
const limits = new Map();
const json = value => Response.json(value);
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  const method = (init.method || input.method || "GET").toUpperCase();
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return originalFetch(input, init);
  if (url.hostname === "fixture.invalid") {
    const uid = "00000000-0000-4000-8000-000000000001", sid = "00000000-0000-4000-8000-000000000002";
    const token = aal => `fixture.${Buffer.from(JSON.stringify({sub:uid,session_id:sid,aal,exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")}.signature`;
    if (url.pathname === "/auth/v1/token") {
      const input = JSON.parse(init.body);
      return input.email === "owner@example.invalid" && input.password === "identity-test-password" ? json({access_token:token("aal1")}) : new Response("",{status:400});
    }
    if (url.pathname === "/auth/v1/user") return json({id:uid,email_confirmed_at:"2026-01-01",factors:[{id:"factor",factor_type:"totp",status:"verified"}]});
    if (url.pathname === "/auth/v1/factors/factor/challenge") return json({id:"challenge"});
    if (url.pathname === "/auth/v1/factors/factor/verify") return JSON.parse(init.body).code === "123456" ? json({access_token:token("aal2")}) : new Response("",{status:400});
    if (url.pathname === "/rest/v1/leedswire_admins") return json([{require_mfa:true}]);
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const args = JSON.parse(init.body || "{}");
      const name = url.pathname.split("/").pop();
      if (name === "consume_security_limit") {
        const count = (limits.get(args.input_key) || 0) + 1;
        limits.set(args.input_key, count);
        return json(count <= args.input_limit);
      }
      if (name === "upsert_owned_push_subscription") {
        const input = args.input_subscription, existing = subscriptions.get(input.endpoint);
        if (existing && (existing.auth !== input.auth || existing.p256dh !== input.p256dh)) return json(null);
        const id = existing?.id || "00000000-0000-4000-8000-000000000004";
        subscriptions.set(input.endpoint, { ...input, id }); return json(id);
      }
      if (name === "issue_admin_session") { sessions.set(args.input_hash, args); return new Response(null, { status: 204 }); }
      if (name === "revoke_admin_session") { sessions.delete(args.input_hash); return new Response(null, { status: 204 }); }
      if (name === "read_admin_session") {
        const s = sessions.get(args.input_hash);
        return json(s && s.input_mode === args.input_mode && s.input_credential_version === args.input_credential_version ? { actor: "legacy-owner" } : null);
      }
      throw new Error(`Unimplemented mock RPC: ${name}`);
    }
    if (url.pathname === "/rest/v1/push_subscriptions") {
      const endpoint = url.searchParams.get("endpoint")?.replace(/^eq\./, "");
      if (method === "PATCH" && subscriptions.has(endpoint)) Object.assign(subscriptions.get(endpoint), JSON.parse(init.body));
      return json([...subscriptions.values()].filter(s => !endpoint || s.endpoint === endpoint));
    }
    if (url.pathname === "/rest/v1/ad_creatives" && method === "GET") return json([{
      id: "00000000-0000-4000-8000-000000000001", placement: "popup", creative_variant: "default",
      name: "Isolated active sponsor", file_url: "/ads/popup-sponsor.jpg", creative_type: "image",
      click_url: "https://www.leedswire.com/advertise", is_active: true, uploaded_at: "2026-01-01T00:00:00Z",
      start_date: null, end_date: null,
    }]);
    if (url.pathname === "/rest/v1/ad_settings") {
      const key = url.searchParams.get("setting_key")?.replace(/^eq\./, "");
      if (method === "PATCH") settings[key] = JSON.parse(init.body).setting_value;
      return json(Object.entries(settings).filter(([k]) => !key || key.startsWith("in.") || k === key).map(([setting_key, setting_value]) => ({ setting_key, setting_value, updated_at: new Date().toISOString() })));
    }
    if (url.pathname === "/rest/v1/ad_settings_audit") {
      if (method === "POST") audit.push(JSON.parse(init.body));
      return json(audit);
    }
    if (method !== "GET" && method !== "HEAD") throw new Error(`Unimplemented mock mutation: ${url.pathname}`);
    return json([]);
  }
  if (method !== "GET" && method !== "HEAD") throw new Error("Isolated tests blocked an external mutation");
  if (url.hostname === "registry.npmjs.org") return json({ latest: "16.4.5", canary: "16.4.5", version: "16.4.5" });
  if (url.hostname === "www.googleapis.com") {
    if (url.pathname.endsWith("/channels")) return json({ items: [{ id: "fixture-channel", contentDetails: { relatedPlaylists: { uploads: "fixture-playlist" } } }] });
    if (url.pathname.endsWith("/playlistItems")) return json({ items: [{ contentDetails: { videoId: "abcdefghijk" } }] });
    return json({ items: [{ id: "abcdefghijk", snippet: { title: "Leeds United isolated match highlights", description: "Leeds United football", publishedAt: "2026-01-01T23:30:00.000Z", thumbnails: { high: { url: "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg" } } }, contentDetails: { duration: "PT6M" }, status: { embeddable: true, privacyStatus: "public" } }] });
  }
  if (url.pathname === "/sport/football/premier-league") return new Response('<a href="https://www.bbc.com/sport/football/articles/isolated-leeds-story">Leeds United</a>');
  if (/rss|feed/.test(url.href)) {
    const article = url.hostname.includes("bbc") ? "https://www.bbc.com/sport/football/articles/isolated-leeds-transfer" : `${url.origin}/sport/football/leeds-united/leeds-united-transfer-signing-34099348`;
    return new Response(`<rss><channel><item><title>Leeds United transfer signing in isolated regression</title><link>${article}</link><description>Leeds United agree a new signing ahead of the Premier League season.</description><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`, { headers: { "content-type": "application/rss+xml" } });
  }
  if (url.hostname.includes("leedsunited.com")) return new Response("<html><body>No fixture in isolated provider</body></html>");
  return new Response(`<html><head><meta property="og:title" content="Leeds United Premier League isolated report"><meta property="og:description" content="Mock publisher story for regression testing."><meta property="article:published_time" content="${new Date().toISOString()}"><meta property="og:image" content="/images/Leeds_United.png"></head></html>`);
};
