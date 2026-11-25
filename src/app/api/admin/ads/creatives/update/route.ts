import { NextResponse } from "next/server";
import {
  AdCreativeError,
  deleteAdCreative,
  setCreativeActive,
} from "@/lib/adCreatives";
import { requireAdminRequest } from "@/lib/admin/request";
import { readBoundedJson, RequestSecurityError, securityErrorResponse } from "@/lib/security";

type CreativeAction = "activate" | "deactivate" | "delete";

function isCreativeAction(value: string): value is CreativeAction {
  return value === "activate" || value === "deactivate" || value === "delete";
}

export async function POST(request: Request) {
  let session;
  try { session = await requireAdminRequest(request); }
  catch (error) { return securityErrorResponse(error); }

  try {
    const value = await readBoundedJson(request);
    const body = value && typeof value === "object" ? value as Record<string, unknown> : {};
    const creativeId = typeof body.creativeId === "string" ? body.creativeId.trim() : "";
    const action = typeof body.action === "string" ? body.action.trim() : "";

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(creativeId)) {
      return NextResponse.json(
        { ok: false, error: "A valid creative ID is required." },
        { status: 400 },
      );
    }

    if (!isCreativeAction(action)) {
      return NextResponse.json(
        { ok: false, error: "Unknown creative action." },
        { status: 400 },
      );
    }

    if (action === "delete") {
      const deleted = await deleteAdCreative({
        creativeId,
        performedBy: session.actor,
      });

      return NextResponse.json({ ok: true, deleted });
    }

    const creative = await setCreativeActive({
      creativeId,
      active: action === "activate",
      performedBy: session.actor,
    });

    return NextResponse.json({ ok: true, creative });
  } catch (error) {
    if (error instanceof RequestSecurityError) return securityErrorResponse(error);
    if (process.env.NODE_ENV === "development") {
      console.warn("[LeedsWire creatives] update failed", error);
    }

    if (error instanceof AdCreativeError) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message,
          code: error.code,
          ...(process.env.NODE_ENV === "development" ? { details: error.details } : {}),
        },
        { status: error.code === "INVALID_CREATIVE" ? 400 : 503 },
      );
    }

    return NextResponse.json(
      { ok: false, error: "Unable to update creative." },
      { status: 503 },
    );
  }
}
