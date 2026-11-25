import { isCronBearerAuthorized } from '@/lib/cronAuth';
import {reconcilePredictions} from '@/lib/predictor/server';
import { updateMatchday } from '@/lib/matchday/server';
export const dynamic='force-dynamic';
export const maxDuration=120;
export async function GET(request:Request){
 if(!isCronBearerAuthorized(request.headers.get('authorization'),process.env.CRON_SECRET))return Response.json({error:'Unauthorized'},{status:401});
 try{const matchday=await updateMatchday();const predictor=await reconcilePredictions();return Response.json({...matchday,predictor},{headers:{'cache-control':'no-store'}});}catch{return Response.json({error:'Matchday update unavailable.'},{status:503});}
}
