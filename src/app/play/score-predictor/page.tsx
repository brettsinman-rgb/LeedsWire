import type {Metadata} from 'next';
import {Header} from '@/components/Header';
import {ScorePredictor} from '@/components/predictor/ScorePredictor';
export const metadata:Metadata={title:'Score Predictor | LeedsWire',description:'Predict the Leeds United score. Track your season with LeedsWire’s free football prediction game.',alternates:{canonical:'https://www.leedswire.com/play/score-predictor'}};
export default async function PredictorPage({searchParams}:{searchParams:Promise<{fixture?:string}>}){const query=await searchParams;const id=typeof query.fixture==='string'&&/^\d{1,20}$/.test(query.fixture)?query.fixture:'';return <><Header/><main className="min-h-screen bg-[#f5f6f8] pt-[var(--lw-header-offset)]"><ScorePredictor fixtureId={id}/></main></>;}
