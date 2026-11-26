'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import type {PublicReviews} from '@/lib/reviews/types';
import {matchdayFont} from '@/components/matchday/font';
import {ReviewCard,ReviewFeature} from './ReviewShared';
import styles from './review.module.css';
import view from './review-presentation.module.css';
export function ReviewsPage(){
 const [data,setData]=useState<PublicReviews|null>(null),[error,setError]=useState(''),[season,setSeason]=useState('all'),[selected,setSelected]=useState('');
 const selectionRequested=useRef(false);
 useEffect(()=>{let active=true;const controller=new AbortController();async function load(){try{const r=await fetch('/api/reviews',{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error();const d=await r.json();if(active){setData(d);setError('');}}catch{if(active){setData(null);setError('Reviews are temporarily unavailable. Please try again shortly.');}}}void load();const timer=setInterval(()=>{if(!document.hidden)void load();},60000);const visible=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',visible);return()=>{active=false;controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visible);};},[]);
 useEffect(()=>{if(!selectionRequested.current)return;selectionRequested.current=false;const title=document.getElementById('review-feature-title');title?.focus({preventScroll:true});title?.closest('section')?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});},[selected]);
 const reviews=(data?.reviews??[]).filter(r=>season==='all'||r.match.season.id===season),featured=reviews.find(r=>r.id===selected)??reviews[0];
 const previous=reviews.filter(r=>r.id!==featured?.id),isEarlier=featured&&featured.id!==reviews[0]?.id;
 const seasons=[...new Map((data?.reviews??[]).map(r=>[r.match.season.id,r.match.season.label])).entries()].sort((a,b)=>b[1].localeCompare(a[1]));
 function selectReview(id:string){selectionRequested.current=true;setSelected(id);}
 return <div className={`${styles.shell} ${matchdayFont.variable}`}><div className={view.wrap}>
  <div className={view.masthead}><div><h1>The LeedsWire <span>Review.</span></h1><p>90 minutes of football. 60 seconds of Aussie banter.</p></div><Link href="/matchday">Matchday Centre ↗</Link></div>
  {data?.mode==='demo'&&<p className={view.demo} role="note"><b>Demonstration content</b><span>Synthetic matches and sample copy. Presenter videos will be created by the owner.</span></p>}
  {error&&<p role="alert" aria-label="Review error" className={styles.warning}>{error}</p>}{!data&&!error&&<p role="status">Loading reviews…</p>}
  {data&&<><div className={view.sectionHeading}><div className={view.sectionTitle}><h2>{isEarlier?'Selected review':'Latest review'}</h2>{isEarlier&&<button className={view.backLatest} type="button" onClick={()=>selectReview('')}>Back to latest ↗</button>}</div><div className={view.seasonFilter}><label htmlFor="review-season">Season</label><select id="review-season" value={season} onChange={e=>{setSeason(e.target.value);setSelected('');}}><option value="all">All seasons</option>{seasons.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div></div>
   {featured?<ReviewFeature review={featured} presenter={data.presenter}/>:<section className={view.empty}><h2>The next verdict is on its way.</h2><p>Approved match reviews will appear here after the final whistle.</p></section>}
   <section className={view.archive} aria-label="Review archive"><div className={view.sectionHeading}><h2>Previous reviews</h2><span>{previous.length?`${previous.length} more ${previous.length===1?'review':'reviews'}`:'More after the next match'}</span></div>{previous.length?<div className={view.archiveGrid}>{previous.map(review=><ReviewCard key={review.id} review={review} presenter={data.presenter} onSelect={()=>selectReview(review.id)}/>)}</div>:<p className={view.archiveEmpty}>You’re all caught up. The next verdict lands here once it’s approved.</p>}</section>
  </>}
  <p className={view.footer}>Original LeedsWire commentary. Fictional AI-generated presenter. Match facts linked to the Matchday Centre. {data?.mode==='provider'&&<>Match data: <a href="https://footballdata.io/" rel="noopener noreferrer" target="_blank">Footballdata.io</a>.</>}</p>
 </div></div>;
}
