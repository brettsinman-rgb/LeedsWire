import { answer } from '@/lib/game/server';
import { requireSameOrigin,readBoundedJson,securityErrorResponse,RequestSecurityError } from '@/lib/security';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function POST(request:Request) {
  try {
    requireSameOrigin(request);
    if(!request.headers.get('origin'))throw new RequestSecurityError(403,'Origin is required.');
    return Response.json(await answer(request,await readBoundedJson(request,1024)),{headers:{'cache-control':'private, no-store','vary':'Cookie'}});
  } catch(error){return securityErrorResponse(error);}
}
