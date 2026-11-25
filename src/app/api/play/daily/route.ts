import { daily } from '@/lib/game/server';
import { securityErrorResponse } from '@/lib/security';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(request:Request) {
  try {return Response.json(await daily(request),{headers:{'cache-control':'private, no-store','vary':'Cookie'}});}
  catch(error){return securityErrorResponse(error);}
}
