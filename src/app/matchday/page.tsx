import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { MatchdayCentre } from '@/components/matchday/MatchdayCentre';
export const metadata:Metadata={title:'Matchday Centre | LeedsWire',description:'Leeds United fixtures, results and match information.',alternates:{canonical:'https://www.leedswire.com/matchday'}};
export default function Matchday(){return <><Header/><main className="min-h-screen pt-[var(--lw-header-offset)]"><MatchdayCentre/></main></>}
