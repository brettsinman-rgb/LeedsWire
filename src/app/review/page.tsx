import type {Metadata} from 'next';
import {Header} from '@/components/Header';
import {ReviewsPage} from '@/components/reviews/ReviewsPage';
export const metadata:Metadata={title:'The LeedsWire Review | LeedsWire',description:'90 minutes of football. 60 seconds of Aussie banter. Original Leeds United match reviews.',alternates:{canonical:'https://www.leedswire.com/review'}};
export default function ReviewPage(){return <><Header/><main className="min-h-screen pt-[var(--lw-header-offset)]"><ReviewsPage/></main></>;}
