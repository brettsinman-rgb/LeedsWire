import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {hasAdminSession} from '@/lib/admin/auth';
import {ReviewStudio} from '@/components/reviews/ReviewStudio';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Review studio | LeedsWire',robots:{index:false,follow:false}};
export default async function ReviewAdmin(){if(!await hasAdminSession())redirect('/admin/login');return <main><ReviewStudio/></main>;}
