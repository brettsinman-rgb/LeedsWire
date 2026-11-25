'use client';
import { useCallback,useEffect,useRef,useState } from 'react';
import type { Daily,Receipt } from '@/lib/game/types';
import { progress,shareResult } from '@/lib/game/domain.mjs';
import { PlayerCard } from './PlayerCard';
import styles from './game.module.css';
const STORAGE='leedswire:guess-player:progress:v1';
function readProgress():Receipt[]{
 try {const data=JSON.parse(localStorage.getItem(STORAGE)||'[]');return Array.isArray(data)?data.filter(r=>r&&typeof r.id==='string'&&typeof r.day==='string'&&typeof r.correct==='boolean').slice(-5000):[];}catch{return [];}
}
function ProgressPanel({stats,mobile=false}:{stats:ReturnType<typeof progress>;mobile?:boolean}){
 return <section className={`${styles.progress} ${mobile?styles.progressMobile:styles.progressDesktop}`} aria-label="Your game progress"><div><strong>{stats.current}<span>↗</span></strong><span>CURRENT STREAK</span></div><div><strong>{stats.accuracy}<small>%</small></strong><span>ACCURACY</span></div><div><strong>{stats.played}</strong><span>PLAYED</span></div><p>{stats.correct} correct answers <span>·</span> Best streak: {stats.longest}</p></section>;
}
export function DailyGame(){
 const [daily,setDaily]=useState<Daily|null>(null),[records,setRecords]=useState<Receipt[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[storageWarning,setStorageWarning]=useState(false),[countdown,setCountdown]=useState(''),[notice,setNotice]=useState('');
 const offset=useRef(0),resultHeading=useRef<HTMLHeadingElement>(null),loading=useRef(false);
 const revealedId=daily?.result?.id;
 useEffect(()=>{if(revealedId)resultHeading.current?.focus();},[revealedId]);
 const receive=useCallback((data:Daily)=>{
  offset.current=Date.parse(data.serverNow)-Date.now();setDaily(data);
  let next=readProgress().map(r=>data.withdrawnIds.includes(r.id)?{...r,withdrawn:true}:r);
  if(data.result) {const r=data.result;next=next.filter(x=>x.day!==r.day);next.push({id:r.id,day:r.day,correct:r.correct,withdrawn:r.withdrawn});}
  setRecords(next);
  try {localStorage.setItem(STORAGE,JSON.stringify(next));}catch{setStorageWarning(true);}
 },[]);
 const load=useCallback(async()=>{
  if(loading.current)return;loading.current=true;
  try {const response=await fetch('/api/play/daily',{cache:'no-store'}),body=await response.json();setError('');if(!response.ok)throw Error(body.error||'The game is unavailable.');receive(body);}
  catch(e){setError(e instanceof Error?e.message:'Could not load the daily game.');}finally{loading.current=false;}
 },[receive]);
 useEffect(()=>{const initial=setTimeout(()=>void load(),0);const visible=()=>{if(!document.hidden)void load();};const sync=()=>setRecords(readProgress());document.addEventListener('visibilitychange',visible);window.addEventListener('storage',sync);return()=>{clearTimeout(initial);document.removeEventListener('visibilitychange',visible);window.removeEventListener('storage',sync);};},[load]);
 useEffect(()=>{
  if(!daily)return;let refreshed=false;
  const tick=()=>{const left=Math.max(0,Date.parse(daily.nextAt)-(Date.now()+offset.current));const seconds=Math.ceil(left/1000);setCountdown(`${String(Math.floor(seconds/3600)).padStart(2,'0')}:${String(Math.floor(seconds/60)%60).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`);if(!left&&!refreshed){refreshed=true;void load();}};
  const first=setTimeout(tick,0),timer=setInterval(tick,1000);return()=>{clearTimeout(first);clearInterval(timer);};
 },[daily,load]);
 const stats=progress(records,daily?.day||'2026-11-25'),game=daily?.result||daily?.question,result=daily?.result;
 async function submit(choice:string){
  if(!game||busy||result)return;setBusy(true);setError('');
  try {const response=await fetch('/api/play/answer',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({challengeId:game.id,choice})}),body=await response.json();setError('');if(!response.ok)throw Error(body.error||'Your answer could not be saved.');receive(body);}
  catch(e){setError(e instanceof Error?e.message:'Your answer could not be saved. Try again.');}finally{setBusy(false);}
 }
 const shareText=result?shareResult({day:result.day,number:result.number,difficulty:result.difficulty,correct:result.correct,streak:stats.current}):'';
 async function share(native:boolean){
  try {if(native&&navigator.share)await navigator.share({text:shareText});else {await navigator.clipboard.writeText(shareText);setNotice('Result copied. Bring a mate into the game.');}}
  catch(e){if(e instanceof Error&&e.name==='AbortError')return;setNotice('Copy is unavailable here. Select the result text below.');}
 }
 return <div className={styles.gameGrid}>
  <div className={styles.intro}><p className={styles.eyebrow}><span/> THE DAILY LEEDS CHALLENGE</p><h1>Know the career.<br/><em>Name the player.</em></h1><p className={styles.lead}>Legends. Cult heroes. Names you haven’t heard in years. One Leeds career. Three choices. One shot.</p>
   <div className={styles.dailyMeta}><span>{game?`CHALLENGE ${String(game.number).padStart(3,'0')}`:'GUESS THE PLAYER'}</span><span>{game?.day||'A NEW PLAYER EVERY DAY'}</span></div>
   <ProgressPanel stats={stats}/>
   <div className={styles.how}><h2>A little Leeds knowledge. A daily ritual.</h2><ol><li>Read the clues on the player card.</li><li>Choose one name. Your first answer counts.</li><li>Share your result. Come back tomorrow.</li></ol></div>
   <div className={styles.sponsor}><span>PARTNER SPACE</span><p>A place for a future LeedsWire game partner.</p></div>
  </div>
  <div className={styles.playArea} aria-busy={busy}>
   {error&&<div role="alert" aria-label="Game error" className={styles.error}>{error} <button onClick={()=>void load()}>Reload game</button></div>}
   {!daily&&!error&&<div role="status" className={styles.loading}>Opening the Leeds archive…</div>}
   {daily&&!game&&<div className={styles.unavailable}><h2>Today’s card is taking a breather.</h2><p>The challenge is unavailable. Your previous progress is safe.</p><button onClick={()=>void load()}>Try again</button></div>}
   {game&&<>
    <PlayerCard question={game} answer={result?.answer}/>
    <fieldset className={styles.answers} disabled={busy||Boolean(result)}><legend>{result?'YOUR DAILY RESULT':'WHO IS THE PLAYER?'}</legend>{game.options.map((option,index)=>{
     const correct=result&&option.token===result.correctToken,selected=result&&option.token===result.selected;
     return <button key={option.token} type="button" onClick={()=>void submit(option.token)} className={`${styles.answer} ${correct?styles.answerCorrect:''} ${selected&&!correct?styles.answerWrong:''}`}><span className={styles.letter}>{String.fromCharCode(65+index)}</span><span>{option.name}</span><span className={styles.optionMark}>{correct?'✓ Correct':selected?'× Your pick':'↗'}</span></button>;
    })}</fieldset>
    {busy&&<p role="status">Locking in your answer…</p>}
    {result&&<section className={styles.reveal} aria-label="Challenge result"><h2 ref={resultHeading} tabIndex={-1}>{result.withdrawn?'Challenge withdrawn':result.correct?'That’s the one. MOT!':'Not this time. There’s always tomorrow.'}</h2><p>{result.withdrawn?'This version was withdrawn for a correction. Your attempt is preserved and excluded from your score; there is no second scored attempt today.':`The player is ${result.answer}. Your answer is locked in for today.`}</p>{result.fact&&<p className={styles.fact}>{result.fact}</p>}
     {!result.withdrawn&&<><div className={styles.shareButtons}><button onClick={()=>void share(false)}>Copy result <span>↗</span></button><button onClick={()=>void share(true)}>Share</button></div><p role="status" className={styles.notice}>{notice}</p><details className={styles.sharePreview}><summary>Your shareable result</summary><pre>{shareText}</pre></details></>}
     <details className={styles.sources}><summary>Verified career details & sources</summary><p>{result.attribution} Senior domestic league appearances and goals only; cups, Europe, playoffs and friendlies excluded. Leeds spells combined; roles normalised. Verification is source agreement, not an independent match-by-match audit.</p><ul>{result.sources.map(s=><li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}</ul></details>
    </section>}
   </>}
   <ProgressPanel stats={stats} mobile/>
   {daily&&<div className={styles.countdown}><span>NEXT CHALLENGE</span><strong aria-label={`Next challenge in ${countdown}`}>{countdown}</strong><small>Midnight in London. The same game, worldwide.</small></div>}
   <div className={styles.mobileSponsor}><span>PARTNER SPACE</span><p>Reserved for a future LeedsWire game partner.</p></div>
   <p className={styles.disclosure}>Streaks count consecutive correct days. Free to play. No account needed. Progress stays in this browser; clearing storage or changing devices can lose it. A private browser cookie locks your daily attempt. Anonymous play cannot prevent someone using another browser.</p>
   {storageWarning&&<p role="status" className={styles.error}>Browser storage is unavailable. Today’s answer is still saved, but personal progress may not survive a reload.</p>}
   <p className={styles.licence}>Clues adapted from Wikipedia contributors and Wikidata. <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Sources revealed with the answer.</p>
  </div>
 </div>;
}
