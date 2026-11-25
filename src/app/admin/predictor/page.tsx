import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {hasAdminSession} from '@/lib/admin/auth';
import {PredictorAdmin} from '@/components/predictor/PredictorAdmin';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Score Predictor administration | LeedsWire',robots:{index:false,follow:false}};
export default async function PredictorAdminPage(){if(!await hasAdminSession())redirect('/admin/login');return <PredictorAdmin/>;}
