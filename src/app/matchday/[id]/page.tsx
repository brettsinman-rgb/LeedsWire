import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { MatchdayCentre } from '@/components/matchday/MatchdayCentre';
export const metadata:Metadata={title:'Match details | LeedsWire',robots:{index:false,follow:true}};
export default async function MatchPage({params}:{params:Promise<{id:string}>}){const {id}=await params;if(!/^\d{1,12}$/.test(id))notFound();return <><Header/><main className="min-h-screen pt-[var(--lw-header-offset)]"><MatchdayCentre matchId={id}/></main></>}
