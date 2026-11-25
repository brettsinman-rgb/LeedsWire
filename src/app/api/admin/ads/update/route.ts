import { NextResponse } from "next/server";
import {
  AdSettingsError,
  isAllowedAdSettingKey,
  updateAdvertisingSetting,
} from "@/lib/adSettings";
import { requireAdminRequest } from "@/lib/admin/request";
import { readBoundedJson, RequestSecurityError, securityErrorResponse } from "@/lib/security";

export async function POST(request: Request) {
  let session;
  try { session = await requireAdminRequest(request); }
  catch (error) { return securityErrorResponse(error); }

  let body: unknown;

  try {
    body = await readBoundedJson(request);
  } catch (error) { return securityErrorResponse(error); }

  const settingKey =
    body && typeof body === "object" && "settingKey" in body
      ? String(body.settingKey)
      : "";
  const settingValue =
    body && typeof body === "object" && "settingValue" in body
      ? body.settingValue
      : undefined;

  if (!isAllowedAdSettingKey(settingKey)) {
    return NextResponse.json(
      { ok: false, error: "Unknown setting key" },
      { status: 400 },
    );
  }

  if (typeof settingValue !== "boolean") {
    return NextResponse.json(
      { ok: false, error: "Setting value must be boolean" },
      { status: 400 },
    );
  }

  try {
    const updated = await updateAdvertisingSetting({
      key: settingKey,
      value: settingValue,
      updatedBy: session.actor,
    });

    return NextResponse.json({ ok: true, updated });
  } catch (error) {
    if (error instanceof RequestSecurityError) return securityErrorResponse(error);
    if (process.env.NODE_ENV === "development") {
      console.warn("[LeedsWire ads] admin setting update failed", error);
    }

    if (error instanceof AdSettingsError) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message,
          code: error.code,
          ...(process.env.NODE_ENV === "development" ? { details: error.details } : {}),
        },
        { status: 503 },
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: "Unable to update advertising setting.",
        code: "SUPABASE_UPDATE_FAILED",
      },
      { status: 503 },
    );
  }
}
