import { randomUUID, timingSafeEqual } from "node:crypto";
import { privateFingerprint } from "./security";

const name = "leedswire_rating_visitor";
const lifetime = 180 * 24 * 60 * 60;
export function ratingVisitor(request: Request) {
  const raw = request.headers.get("cookie")?.split(";").map(s => s.trim()).find(s => s.startsWith(`${name}=`))?.slice(name.length + 1) ?? "";
  const parts = raw.split(".");
  if (raw.length < 200 && parts.length === 4 && parts[0] === "v1" && /^[0-9a-f-]{36}$/.test(parts[1]) && /^\d{10}$/.test(parts[2]) && /^[0-9a-f]{64}$/.test(parts[3])) {
    const signature = privateFingerprint(`rating:${parts.slice(0, 3).join(".")}`);
    const expires = Number(parts[2]);
    if (expires > Date.now() / 1000 && expires <= Date.now() / 1000 + lifetime && timingSafeEqual(Buffer.from(signature), Buffer.from(parts[3]))) return { id: parts[1], value: raw };
  }
  const id = randomUUID();
  const payload = `v1.${id}.${Math.floor(Date.now() / 1000) + lifetime}`;
  return { id, value: `${payload}.${privateFingerprint(`rating:${payload}`)}` };
}
export function withRatingCookie<T extends Response>(response: T, visitor: { value: string }): T {
  response.headers.append("set-cookie", `${name}=${visitor.value}; Path=/api/article-ratings; Max-Age=${lifetime}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
  response.headers.set("cache-control", "no-store");
  return response;
}
