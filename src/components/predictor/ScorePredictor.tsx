'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {ClubCrest} from '@/components/matchday/ClubCrest';
import {matchdayFont} from '@/components/matchday/font';
import {kickoffLabel,countdown} from '@/lib/matchday/display';
import {predictionShare} from '@/lib/predictor/share';
import type {PredictorState,PredictionFixture,History,Community} from '@/lib/predictor/types';
import styles from './predictor.module.css';
const labels:Record<string,string>={open:'Open for predictions',locked:'Predictions locked',paused:'Predictions paused',awaiting_result:'Awaiting confirmed result',under_review:'Result under review',scored:'Result confirmed',void:'Match void · no points',unavailable:'Fixture unavailable'};
function CommunityChart({community,submitted}:{community:Community|null;submitted:boolean}){
 if(!submitted)return <div className={styles.communityQuiet}><h3>The LeedsWire crowd</h3><p>Submit your score to reveal the community prediction.</p></div>;
 if(!community?.available)return <div className={styles.communityQuiet}><h3>The LeedsWire crowd</h3><p>Community figures appear after at least {community?.minimum??5} predictions. No numbers until there’s a crowd.</p></div>;
 const counts=[community.win!,community.draw!,community.loss!],raw=counts.map(n=>n/community.total!*100),percent=raw.map(Math.floor);
 const order=raw.map((n,i)=>({i,f:n-percent[i]})).sort((a,b)=>b.f-a.f);for(let n=100-percent.reduce((a,b)=>a+b,0),i=0;i<n;i++)percent[order[i].i]++;
 return <section className={styles.community} aria-label="Community predictions"><div className={styles.communityHeading}><h3>The LeedsWire crowd</h3><span>{community.total} predictions</span></div><div className={styles.bar} role="img" aria-label={`Leeds win ${percent[0]}%, draw ${percent[1]}%, opposition win ${percent[2]}%`}>{percent.map((p,i)=><span key={i} data-side={i} style={{width:`${p}%`}}/>)}</div><div className={styles.legend}>{['Leeds win','Draw','Opposition win'].map((name,i)=><span key={name}><i data-side={i}/>{name}<b>{percent[i]}%</b></span>)}</div></section>;
}
function ScoreControl({name,value,setValue,disabled}:{name:string;value:number;setValue:(n:number)=>void;disabled:boolean}){
 return <div className={styles.scoreControl}><button type="button" aria-label={`Decrease ${name} score`} disabled={disabled||value===0} onClick={()=>setValue(value-1)}>−</button><input aria-label={`${name} predicted score`} type="number" inputMode="numeric" min={0} max={20} value={value} disabled={disabled} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=0&&n<=20)setValue(n);}}/><button type="button" aria-label={`Increase ${name} score`} disabled={disabled||value===20} onClick={()=>setValue(value+1)}>+</button></div>;
}
export function ScorePredictor({fixtureId='',compact=false}:{fixtureId?:string;compact?:boolean}){
 const [data,setData]=useState<PredictorState|null>(null),[selected,setSelected]=useState(fixtureId),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[home,setHome]=useState(0),[away,setAway]=useState(0),[now,setNow]=useState(0),[native,setNative]=useState(false);
 const offset=useRef(0),sequence=useRef(0),applied=useRef(''),saving=useRef(false);
 const apply=useCallback((d:PredictorState)=>{setData(d);offset.current=Date.parse(d.serverNow)-Date.now();setNow(Date.parse(d.serverNow));const row=d.fixtures.find(r=>r.match.id===(compact?fixtureId:d.selectedId));const identity=`${row?.match.id}:${row?.prediction?.version??0}`;if(applied.current!==identity){setHome(row?.prediction?.home??0);setAway(row?.prediction?.away??0);applied.current=identity;}setError('');},[fixtureId,compact]);
 const load=useCallback(async()=>{if(saving.current)return;const seq=++sequence.current;try{const response=await fetch(`/api/predictor${selected?`?fixture=${encodeURIComponent(selected)}`:''}`,{cache:'no-store'});const result=await response.json();if(!response.ok)throw Error(result.error??'Score Predictor unavailable.');if(sequence.current===seq)apply(result);}catch(e){if(sequence.current===seq)setError(e instanceof Error?e.message:'Connection unavailable. Please retry.');}},[selected,apply]);
 useEffect(()=>{const requestState=sequence;const first=setTimeout(()=>void load(),0),poll=setInterval(()=>{if(!document.hidden)void load();},60000);const visible=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',visible);return()=>{requestState.current++;clearTimeout(first);clearInterval(poll);document.removeEventListener('visibilitychange',visible);};},[load]);
 useEffect(()=>{const first=setTimeout(()=>setNative(typeof navigator.share==='function'),0),tick=setInterval(()=>setNow(Date.now()+offset.current),1000);return()=>{clearTimeout(first);clearInterval(tick);};},[]);
 const row=data?.fixtures.find(r=>r.match.id===(compact?fixtureId:data.selectedId));
 const open=Boolean(row?.state==='open'&&row.deadline&&now<Date.parse(row.deadline)&&!error),changed=row?.prediction?home!==row.prediction.home||away!==row.prediction.away:true;
 async function submit(){if(!row||busy)return;saving.current=true;setBusy(true);setNotice('');const seq=++sequence.current;try{const response=await fetch('/api/predictor',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:row.match.id,home,away,version:row.prediction?.version??0,deadline:row.deadline})});const result=await response.json();if(!response.ok)throw Error(result.error??'Unable to save.');if(sequence.current===seq){apply(result);setNotice(row.prediction?'Prediction updated. You can amend it until kickoff.':'Prediction submitted. You can amend it until kickoff.');}}catch(e){setError(e instanceof Error?e.message:'Unable to save.');}finally{saving.current=false;setBusy(false);}}
 async function share(entry:PredictionFixture|History,nativeShare=false){const prediction='prediction'in entry?entry.prediction:entry;if(!prediction)return;const text=predictionShare(entry.match,prediction,entry.state==='scored');try{if(nativeShare&&navigator.share)await navigator.share({title:'LeedsWire Score Predictor',text});else{await navigator.clipboard.writeText(text);setNotice('Prediction copied. Ready to share.');}}catch(e){if(e instanceof Error&&e.name==='AbortError')return;setNotice('Sharing is unavailable in this browser. Select and copy the text below.');setShareText(text);}}
 const [shareText,setShareText]=useState('');
 if(compact&&data?.mode==='disabled')return null;
 return <div className={`${styles.shell} ${matchdayFont.variable} ${compact?styles.compact:styles.page}`}>
 {!compact&&<header className={styles.heading}><div><Image src="/images/favicon.png" alt="LeedsWire" width={32} height={32} unoptimized/><div><p>LeedsWire Play</p><h1>Score Predictor</h1></div></div><Link href="/play">More games ↗</Link></header>}
 {!compact&&<p className={styles.intro}>Call the score. Follow your season.</p>}
 {data?.mode==='demo'&&<p className={styles.demo} role="note"><b>Synthetic match demo.</b> Predictions and results here are for local testing only.</p>}
 {error&&<div className={styles.warning} role="alert" aria-label="Predictor error">{error} <button type="button" onClick={()=>void load()}>Refresh</button></div>}
 {notice&&<p className={styles.notice} role="status">{notice}</p>}
 {!data&&!error&&<p role="status">Loading Score Predictor…</p>}
 {data&&<>{!row?<div className={styles.card}><h2>No eligible fixture yet.</h2><p>Predictions open automatically when a confirmed Premier League kickoff is available.</p></div>:<div className={compact?undefined:styles.layout}>
 <div><section className={styles.card} aria-label="Score prediction">
 <div className={styles.cardHeading}><h2>{compact?'Score Predictor':'Your match. Your call.'}</h2><span className={styles.state} data-state={open?'open':row.state}>{row.state==='open'&&!open&&!error?'Predictions locked':labels[row.state]}</span></div>
 {!compact&&data.fixtures.length>1&&<label className={styles.fixtureSelect}>Fixture<select value={row.match.id} onChange={e=>{setSelected(e.target.value);setNotice('');}} disabled={busy}>{data.fixtures.map(f=><option key={f.match.id} value={f.match.id}>{f.match.home.name} v {f.match.away.name} · {labels[f.state]}</option>)}</select></label>}
 {!compact&&<p className={styles.metadata}>{row.match.competition.name} · {row.match.season.label}<br/>{kickoffLabel(row.match.kickoff,row.match.precision)}</p>}
 <div className={styles.teams}>{(['home','away'] as const).map(side=><div key={side} className={styles.team}><ClubCrest name={row.match[side].name} large/><h3>{row.match[side].name}</h3><ScoreControl name={row.match[side].name} value={side==='home'?home:away} setValue={side==='home'?setHome:setAway} disabled={!open||busy}/></div>)}</div>
 {open?<div className={styles.deadline}><span>Kickoff in <b>{countdown(row.deadline,now)}</b></span><small>Closes at kickoff · {kickoffLabel(row.deadline,'exact')}</small></div>:<p className={styles.metadata}>{row.issue??(row.state==='scored'?'Confirmed regulation-time result.':row.state==='void'?'No points for this match.':'Your submitted score is locked. Points follow the confirmed result.')}</p>}
 {row.prediction&&<div className={styles.saved} aria-label="Saved prediction"><span>Your {row.state==='scored'?'prediction':'saved score'} <b>{row.prediction.home}–{row.prediction.away}</b></span>{row.state==='scored'&&row.result?<><span>Final score <b>{row.result.home}–{row.result.away}</b></span><strong>{row.prediction.points===null?'Not scored · kickoff corrected':`${row.prediction.points}/3 points`}</strong></>:<span>{row.state==='void'?'Void · not scored':open?'Amend until kickoff':'Locked · awaiting result'}</span>}</div>}
 {open&&<button type="button" className={styles.primary} disabled={busy||!changed} onClick={()=>void submit()}>{busy?'Saving…':row.prediction?'Update Prediction':'Submit Prediction'}</button>}
 {row.prediction&&<div className={styles.share}><button type="button" onClick={()=>void share(row)}>Copy prediction</button>{native&&<button type="button" onClick={()=>void share(row,true)}>Share prediction ↗</button>}</div>}
 <p className={styles.rules}>Exact score <b>3 pts</b> · Correct outcome <b>1 pt</b> · Otherwise <b>0 pts</b><br/>90 minutes plus stoppage time. One points award per match.</p>
 <CommunityChart community={data.community} submitted={Boolean(row.prediction)}/>
 <p className={styles.guest}>Guest progress is saved to this browser. Clearing cookies or switching devices loses access; recovery isn’t available yet.</p>
 {compact&&<Link className={styles.seasonLink} href={`/play/score-predictor?fixture=${row.match.id}`}>Your season & prediction history ↗</Link>}
 </section><div data-sponsorship-slot="score-predictor" hidden aria-hidden="true"/>
 {!compact&&<section className={styles.history} aria-label="Recent prediction history"><h2>Recent predictions</h2>{data.history.length?<div>{[...data.history].reverse().slice(0,8).map(h=><article className={styles.historyRow} key={h.match.id}><div><h3>{h.match.home.name} v {h.match.away.name}</h3><p>{kickoffLabel(h.match.kickoff,h.match.precision)}</p><span>Predicted <b>{h.home}–{h.away}</b>{h.result?` · Final ${h.result.home}–${h.result.away}`:''}</span></div><div><strong>{h.points!==null?`${h.points} pts`:h.state==='void'?'Void':h.state==='excluded'?'Excluded':'Pending'}</strong><button type="button" aria-label={`Copy result for ${h.match.home.name} v ${h.match.away.name}`} onClick={()=>void share(h)}>Copy ↗</button></div></article>)}</div>:<p>Your first prediction starts your season here.</p>}</section>}
 </div>
 {!compact&&<aside className={styles.stats} aria-label="Your season statistics"><div className={styles.statsTitle}><h2>Your season</h2><span>{row.match.season.label}</span></div><div className={styles.points}><b>{data.statistics.totalPoints}</b><span>total points</span></div><dl>{[['Predictions',data.statistics.totalPredictions],['Exact scores',data.statistics.exactScores],['Correct outcomes',data.statistics.correctOutcomes],['Prediction accuracy',data.statistics.accuracy===null?'—':`${data.statistics.accuracy}%`],['Current streak',data.statistics.currentStreak],['Best streak',data.statistics.bestStreak]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p>{data.statistics.scoredPredictions} settled {data.statistics.scoredPredictions===1?'prediction':'predictions'}. Accuracy counts correct outcomes, including exact scores. Streaks use settled predictions; pending and void matches are excluded.</p><Link href="/matchday">Matchday Centre ↗</Link></aside>}
 </div>}
 {shareText&&<textarea className={styles.shareText} readOnly aria-label="Share text" value={shareText} onFocus={e=>e.target.select()} rows={6}/>}
 </>}
 </div>;
}

export function PredictorEmbed({fixtureId}:{fixtureId:string}){
 const [open,setOpen]=useState(false);
 return <details className={`${styles.embed} ${matchdayFont.variable}`} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Score Predictor <span>Make your call ▾</span></summary>{open&&<ScorePredictor compact fixtureId={fixtureId}/>}</details>;
}
