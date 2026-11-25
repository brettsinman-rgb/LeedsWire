import { timingSafeEqual } from "node:crypto";
import { isPushKey } from "./pushValidation";
export function ownsPushSubscription(proof: unknown, stored: string) {
  if (!isPushKey(proof, 16) || !isPushKey(stored, 16)) return false;
  return timingSafeEqual(Buffer.from(proof as string, "base64url"), Buffer.from(stored, "base64url"));
}
