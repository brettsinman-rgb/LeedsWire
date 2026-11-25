import {predictorState,submitPrediction} from '@/lib/predictor/server';
import {readBoundedJson,requireSameOrigin,RequestSecurityError,securityErrorResponse} from '@/lib/security';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'cache-control':'private, no-store','vary':'Cookie'};
export async function GET(request:Request){try{requireSameOrigin(request);return Response.json(await predictorState(request),{headers});}catch(e){return securityErrorResponse(e);}}
export async function POST(request:Request){try{requireSameOrigin(request);if(!request.headers.get('origin'))throw new RequestSecurityError(403,'Origin is required.');return Response.json(await submitPrediction(request,await readBoundedJson(request,1024)),{headers});}catch(e){return securityErrorResponse(e);}}
