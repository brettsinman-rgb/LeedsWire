import { requireAdminRequest } from "@/lib/admin/request";
import { readBoundedBody, securityErrorResponse } from "@/lib/security";
import { fullTimeDiagnosticResponse } from "@/lib/fullTimeHttp";
import { evaluateFullTime } from "@/lib/fullTimeService";
import { getFullTimeState } from "@/lib/fullTimeStore";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    await requireAdminRequest(request);
    const bytes = await readBoundedBody(request, 8192);
    request = new Request(request.url, { method: "POST", headers: request.headers, body: new Blob([bytes.buffer as ArrayBuffer]) });
  } catch (error) { return securityErrorResponse(error); }
  return fullTimeDiagnosticResponse(request, {
    authorized: async () => true, evaluate: () => evaluateFullTime({ dryRun: true }), status: getFullTimeState,
  });
}
