import {getAdminSession} from '@/lib/admin/auth';
import {requireAdminRequest} from '@/lib/admin/request';
import {readBoundedJson,securityErrorResponse} from '@/lib/security';
import {adminReviews,manageReview} from '@/lib/reviews/server';
export const dynamic='force-dynamic';
export async function GET(){if(!await getAdminSession())return Response.json({error:'Unauthorized'},{status:401,headers:{'cache-control':'no-store'}});try{return Response.json(await adminReviews(),{headers:{'cache-control':'no-store'}});}catch(e){return securityErrorResponse(e);}}
export async function POST(request:Request){try{const session=await requireAdminRequest(request);return Response.json(await manageReview(await readBoundedJson(request,32768),session.actor),{headers:{'cache-control':'no-store'}});}catch(e){return securityErrorResponse(e);}}
