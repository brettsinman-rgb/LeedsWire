import { schedule } from '@/lib/game/server';
import { isCronBearerAuthorized } from '@/lib/cronAuth';
import { securityErrorResponse } from '@/lib/security';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(request:Request) {
  if(!isCronBearerAuthorized(request.headers.get('authorization'),process.env.CRON_SECRET))return Response.json({error:'Unauthorized'},{status:401});
  try {return Response.json(await schedule(),{headers:{'cache-control':'no-store'}});}catch(e){return securityErrorResponse(e);}
}
