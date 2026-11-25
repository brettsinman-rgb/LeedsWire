import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/request";
import { readBoundedJson, securityErrorResponse } from "@/lib/security";
import { runDailyBrief } from "@/lib/dailyBriefService";
import { getDailyBriefStatus } from "@/lib/pushStore";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try { await requireAdminRequest(request); }
  catch (error) { return securityErrorResponse(error); }
  let input: unknown;
  try {
    input = await readBoundedJson(request);
  } catch (error) {
    return securityErrorResponse(error);
  }
  if (!input || typeof input !== "object" || (input as { dryRun?: unknown }).dryRun !== true) {
    return NextResponse.json(
      { ok: false, error: "This diagnostic endpoint only permits dryRun: true" },
      { status: 400 },
    );
  }
  try {
    return NextResponse.json(
      {
        ok: true,
        report: await runDailyBrief({ dryRun: true }),
        observability: await getDailyBriefStatus(),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Daily Brief diagnostic failed" },
      { status: 503 },
    );
  }
}
