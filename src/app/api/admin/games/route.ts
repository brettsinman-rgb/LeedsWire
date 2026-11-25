import { getAdminSession } from '@/lib/admin/auth';
import { requireAdminRequest } from '@/lib/admin/request';
import { adminState,manageGame } from '@/lib/game/server';
import { readBoundedJson,securityErrorResponse } from '@/lib/security';
export const dynamic='force-dynamic';
export async function GET() {
  if(!await getAdminSession())return Response.json({error:'Unauthorized'},{status:401});
  try {return Response.json(await adminState(),{headers:{'cache-control':'no-store'}});}catch(e){return securityErrorResponse(e);}
}
export async function POST(request:Request) {
  try {const session=await requireAdminRequest(request);return Response.json(await manageGame(await readBoundedJson(request,2048),session.actor),{headers:{'cache-control':'no-store'}});}
  catch(e){return securityErrorResponse(e);}
}
