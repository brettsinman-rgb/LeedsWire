"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { clientAddress, enforceRateLimit, RequestSecurityError } from "@/lib/security";
import { authenticateSupabaseAdmin } from "@/lib/admin/supabaseIdentity";
import {
  clearAdminSessionCookie,
  isAdminPasswordConfigured,
  isValidAdminPassword,
  setAdminSessionCookie,
  adminAuthMode,
} from "@/lib/admin/auth";

export async function loginAction(formData: FormData) {
  let failure = "";
  try {
    const mode = adminAuthMode();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    await enforceRateLimit("admin-login-ip", clientAddress(await headers()), 10, 900);
    await enforceRateLimit("admin-login-account", mode === "legacy" ? "owner" : email.slice(0, 254), 20, 900);
    if (mode === "legacy") {
      if (!isAdminPasswordConfigured() || !isValidAdminPassword(formData.get("password"))) failure = "invalid";
      else await setAdminSessionCookie({ userId: null, authSessionId: null, assurance: "aal1" });
    } else {
      const identity = await authenticateSupabaseAdmin(email, String(formData.get("password") ?? ""), String(formData.get("code") ?? "").trim());
      await setAdminSessionCookie(identity);
    }
  } catch (error) { failure = error instanceof RequestSecurityError && error.status === 429 ? "limited" : "invalid"; }
  if (failure) redirect(`/admin/login?error=${failure}`);
  redirect("/admin/ads");
}

export async function logoutAction() {
  try { await clearAdminSessionCookie(); }
  catch { redirect("/admin/login?error=logout"); }
  redirect("/admin/login?loggedOut=1");
}
