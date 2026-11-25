import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { hasAdminSession } from '@/lib/admin/auth';
import { MatchdaySummaries } from '@/components/matchday/MatchdaySummaries';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Match summaries | LeedsWire',robots:{index:false,follow:false}};
export default async function AdminMatchday(){
 if(!await hasAdminSession())redirect('/admin/login');
 return <main><MatchdaySummaries/></main>;
}
