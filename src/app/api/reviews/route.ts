import {publicReviews} from '@/lib/reviews/server';
import {securityErrorResponse} from '@/lib/security';
export const dynamic='force-dynamic';
export async function GET(){try{return Response.json(await publicReviews(),{headers:{'cache-control':'no-store'}});}catch(e){return securityErrorResponse(e);}}
