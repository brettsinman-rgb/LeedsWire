'use client';
import {useEffect,useState} from 'react';
import type {PublicReviews} from '@/lib/reviews/types';
import {matchdayFont} from '@/components/matchday/font';
import {ReviewBrand,ReviewFeature} from './ReviewShared';
import {kickoffLabel} from '@/lib/matchday/display';
import styles from './review.module.css';
export function ReviewsPage(){
 const [data,setData]=useState<PublicReviews|null>(null),[error,setError]=useState(''),[season,setSeason]=useState('all'),[selected,setSelected]=useState('');
 useEffect(()=>{let active=true;const controller=new AbortController();async function load(){try{const r=await fetch('/api/reviews',{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error();const d=await r.json();if(active){setData(d);setError('');}}catch{if(active){setData(null);setError('Reviews are temporarily unavailable. Please try again shortly.');}}}void load();const timer=setInterval(()=>{if(!document.hidden)void load();},60000);const visible=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',visible);return()=>{active=false;controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visible);};},[]);
 const reviews=(data?.reviews??[]).filter(r=>season==='all'||r.match.season.id===season),featured=reviews.find(r=>r.id===selected)??reviews[0];
 const seasons=[...new Map((data?.reviews??[]).map(r=>[r.match.season.id,r.match.season.label])).entries()].sort((a,b)=>b[1].localeCompare(a[1]));
 return <div className={`${styles.shell} ${matchdayFont.variable}`}><div className={styles.wrap}><ReviewBrand/><div className={styles.masthead}><p className={styles.eyebrow}>Leeds through an Aussie lens</p><h1>The LeedsWire <span>Review.</span></h1><p>90 minutes of football. 60 seconds of Aussie banter.</p></div>
 {data?.mode==='demo'&&<p className={styles.demo} role="note"><b>Demonstration content</b> · Synthetic matches and sample copy. Presenter videos will be created by the owner.</p>}
 {error&&<p role="alert" aria-label="Review error" className={styles.warning}>{error}</p>}{!data&&!error&&<p role="status">Loading reviews…</p>}
 {data&&<><div className={styles.sectionHeading}><h2>{selected&&featured?.id!==reviews[0]?.id?'Selected review':season==='all'?'Latest review':`${seasons.find(s=>s[0]===season)?.[1]} reviews`}</h2><div className={styles.seasonFilter}><label htmlFor="review-season">Season</label><select id="review-season" value={season} onChange={e=>{setSeason(e.target.value);setSelected('');}}><option value="all">All seasons</option>{seasons.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div></div>
 {featured?<ReviewFeature review={featured} presenter={data.presenter}/>:<section className={styles.empty}><h2>The next verdict is on its way.</h2><p>Approved match reviews will appear here after the final whistle.</p></section>}
 <section className={styles.archive} aria-label="Review archive"><div className={styles.sectionHeading}><h2>From the touchline</h2><span>{reviews.length} published {reviews.length===1?'review':'reviews'}</span></div><div className={styles.archiveGrid}>{reviews.map((review,i)=><button type="button" key={review.id} aria-pressed={featured?.id===review.id} className={styles.archiveCard} onClick={()=>{setSelected(review.id);document.querySelector('[aria-label="Featured match review"]')?.scrollIntoView({behavior:'smooth',block:'start'});}}><div className={styles.archiveArtwork}><span>{i===0?'Latest':'Match review'}</span><b>{review.match.score?.home}–{review.match.score?.away}</b><span aria-hidden="true">↗</span></div><div><p>{kickoffLabel(review.match.kickoff,review.match.precision)}</p><h3>{review.content.title}</h3><span>{review.match.home.name} v {review.match.away.name}</span></div></button>)}</div></section></>}
 <p className={styles.footer}>Original LeedsWire commentary. Fictional AI-generated presenter. Match facts linked to the Matchday Centre.</p></div></div>;
}
