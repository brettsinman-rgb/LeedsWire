import { getAdminSession } from '@/lib/admin/auth';
import { matchdayMode,matchdayRpc } from '@/lib/matchday/store';
export const dynamic='force-dynamic';
export async function GET(){
 if(!await getAdminSession())return Response.json({error:'Unauthorized'},{status:401});
 if(matchdayMode()==='disabled')return Response.json({status:'disabled'});
 try{return Response.json(await matchdayRpc('admin',{source:matchdayMode()==='demo'?'synthetic-matchday':'footballdata-io'}),{headers:{'cache-control':'no-store'}});}catch{return Response.json({error:'Matchday monitoring unavailable.'},{status:503});}
}
