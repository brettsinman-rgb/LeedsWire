import { matchdayData } from '@/lib/matchday/server';
export const dynamic='force-dynamic';
export async function GET(){
 try{return Response.json(await matchdayData(),{headers:{'cache-control':'public, max-age=30, s-maxage=60'}});}
 catch{return Response.json({unavailable:true,error:'Match information is temporarily unavailable.'},{status:503,headers:{'cache-control':'no-store'}});}
}
