'use client';
import { useEffect,useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { Incident,MatchRow,Statistic } from '@/lib/matchday/types';
import { kickoffLabel } from '@/lib/matchday/display';
import styles from './matchday.module.css';
import { matchdayFont } from './font';

type Summary={
 schemaVersion:number;matchId:string;revision:number;synthetic:boolean;readyForReview:boolean;outcome:string|null;checkedAt:string;
 goals:Incident[];significantIncidents:Incident[];keySubstitutions:Incident[];statistics:Statistic[];
 playerPerformances:{playerId:string;name:string;goals:number}[];
 leaguePosition:{position:number;points:number;asOf:string;claim:string}|null;
 talkingPoints:{type:string;fact?:string;metric?:string;home?:number;away?:number;player?:string;time?:string;basis:string}[];
 limitations:string[];
};
type SummaryRow=Omit<MatchRow,'summary'>&{summary:Summary|null};
function Incidents({events,row}:{events:Incident[];row:SummaryRow}){
 return <ul className={styles.summaryFacts}>{events.map(e=><li key={e.key}><strong>{e.time.label}</strong> · {e.player.name}{e.related?` → ${e.related.name}`:''}<small>{e.kind.replaceAll('_',' ')} · {row.match[e.side].name}</small></li>)}</ul>;
}
export function MatchdaySummaries(){
 const [rows,setRows]=useState<SummaryRow[]|null>(null),[selected,setSelected]=useState(''),[error,setError]=useState('');
 useEffect(()=>{
  let active=true,pending=false;const controller=new AbortController();
  async function load(){
   if(pending)return;pending=true;
   try{
    const response=await fetch('/api/admin/matchday',{cache:'no-store',signal:controller.signal});
    if(response.status===401)throw Error('Your session has expired. Sign in to view match summaries.');
    if(!response.ok)throw Error('Match summaries are temporarily unavailable.');
    const data=await response.json() as {matches?:SummaryRow[]};
    if(active){setRows((data.matches??[]).filter(r=>r.match.status==='finished'||r.match.status==='awarded'));setError('');}
   }catch(e){if(active){setRows(null);setError(e instanceof Error?e.message:'Match summaries are temporarily unavailable.');}}
   finally{pending=false;}
  }
  void load();const timer=setInterval(()=>{if(!document.hidden)void load();},60000);
  const visible=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',visible);
  return()=>{active=false;controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
 },[]);
 const row=rows?.find(r=>r.match.id===selected)??rows?.[0],summary=row?.summary;
 const ready=Boolean(row?.confirmed&&!row.issue&&summary?.schemaVersion===1&&summary.matchId===row.match.id&&summary.revision===row.revision&&summary.readyForReview);
 return <div className={`${styles.shell} ${matchdayFont.variable}`}><div className={styles.wrap}>
  <header className={styles.heading}><div><Image src="/images/favicon.png" width={30} height={30} alt="LeedsWire" unoptimized/><div><p>LEEDSWIRE · ADMIN</p><h1>Match summaries</h1></div></div><Link href="/matchday">Matchday Centre ↗</Link></header>
  <p className={styles.adminIntro}><Link href="/admin/matchday/reviews">Open review studio ↗</Link></p>
  <p className={styles.adminIntro}>Read-only match briefs for The LeedsWire Review. Stored facts update automatically; no scripts or videos are published here.</p>
  {rows?.some(r=>r.match.synthetic)&&<p className={styles.demo} role="note"><strong>LOCAL DEMO · SYNTHETIC TEST MATCHES</strong><span>These invented matches and performances are for local testing only.</span></p>}
  {error&&<p className={styles.warning} role="alert" aria-label="Summary error">{error} <Link href="/admin/login">Sign in</Link></p>}
  {!rows&&!error&&<p className={styles.empty} role="status">Loading stored summaries…</p>}
  {rows?.length===0&&<section className={styles.panel}><h2>No completed matches available</h2><p className={styles.empty}>A summary will appear here when the existing match pipeline stores a completed match.</p></section>}
  {row&&<>
   <div className={styles.summarySelector}><label htmlFor="match-summary">Completed match</label><select id="match-summary" value={row.match.id} onChange={e=>setSelected(e.target.value)}>{rows!.map(r=><option key={r.match.id} value={r.match.id}>{kickoffLabel(r.match.kickoff,r.match.precision)} · {r.match.home.name} v {r.match.away.name}</option>)}</select></div>
   <section className={`${styles.panel} ${styles.summaryHeader}`}>
    <div><p className={styles.summaryEyebrow}>{row.match.competition.name} · Leeds {row.match.home.id==='193'?'home':'away'}</p><h2>{row.match.home.name} v {row.match.away.name}</h2><p className={ready&&summary?.outcome==='win'?styles.positive:styles.tableNote}>{ready?`Leeds ${summary!.outcome} · Confirmed summary`:'Summary awaiting verification'}</p></div>
    <div className={styles.summaryScore}>{row.match.score?`${row.match.score.home}–${row.match.score.away}`:'—'}</div>
   </section>
   {row.match.score?.scope==='after_extra_time'&&<p className={styles.footnote}>After extra time{row.match.score.regulation?` · 90 minutes ${row.match.score.regulation.home}–${row.match.score.regulation.away}`:''}.</p>}
   {row.match.score?.penalties&&<p className={styles.footnote}>Penalties {row.match.score.penalties.home}–{row.match.score.penalties.away}, separate from the match score.</p>}
   {!ready?<p className={styles.warning} role="status">This summary is not ready for review. Confirmation, complete match facts or a corrected source record is still required. Do not use it to produce a review script.</p>:<>
    <div className={styles.detailGrid}>
     <section className={`${styles.panel} ${styles.summaryContent}`}><h2>Match facts</h2><h3>Goals &amp; significant incidents</h3><Incidents events={[...summary!.goals,...summary!.significantIncidents]} row={row}/>
      {!summary!.goals.length&&!summary!.significantIncidents.length&&<p className={styles.tableNote}>No goals or significant incidents recorded in this confirmed summary.</p>}
      <h3>Key substitutions</h3>{summary!.keySubstitutions.length?<Incidents events={summary!.keySubstitutions} row={row}/>:<p className={styles.tableNote}>No key substitution established by these match facts.</p>}
      <h3>Recorded player contributions</h3>{summary!.playerPerformances.length?<ul className={styles.summaryFacts}>{summary!.playerPerformances.map(p=><li key={p.playerId}>{p.name} · {p.goals} {p.goals===1?'goal':'goals'}</li>)}</ul>:<p className={styles.tableNote}>No Leeds scoring contribution recorded.</p>}
     </section>
     <section className={`${styles.panel} ${styles.statistics}`} aria-label="Summary statistics"><h2>Match statistics</h2><div className={styles.statLegend}><span>{row.match.home.name}</span><span>{row.match.away.name}</span></div>{summary!.statistics.map(s=>{const total=s.home+s.away;return <div className={styles.stat} key={s.key}><div><strong>{s.home}{s.unit==='percent'?'%':''}</strong><span>{s.label}</span><strong>{s.away}{s.unit==='percent'?'%':''}</strong></div><div className={styles.bars} aria-hidden="true"><span style={{width:`${total?s.home/total*100:50}%`}}/><span style={{width:`${total?s.away/total*100:50}%`}}/></div></div>;})}{!summary!.statistics.length&&<p className={styles.empty}>Verified statistics are unavailable.</p>}</section>
    </div>
    <section className={`${styles.panel} ${styles.summaryContent}`}><h2>Supported talking points</h2><ul className={styles.summaryFacts}>{summary!.talkingPoints.map((p,i)=><li key={i}>{p.fact??(p.type==='late_goal'?`${p.player} scored at ${p.time}.`:`${summary!.statistics.find(s=>s.key===p.metric)?.label??p.metric}: ${p.home}–${p.away} (home–away).`)}<small>{p.basis}</small></li>)}</ul>
     <h3>League snapshot</h3>{summary!.leaguePosition?<p className={styles.tableNote}>Position {summary!.leaguePosition.position} · {summary!.leaguePosition.points} points · {kickoffLabel(summary!.leaguePosition.asOf,'exact')}. {summary!.leaguePosition.claim}</p>:<p className={styles.tableNote}>No verified league-position implications.</p>}
     <h3>Data limitations</h3><ul className={styles.summaryFacts}>{summary!.limitations.map(t=><li key={t}>{t}</li>)}</ul>
    </section>
   </>}
   <p className={styles.footnote}>Last observed {kickoffLabel(row.checkedAt,'exact')} · Revision {row.revision}. <Link href={`/matchday/${row.match.id}`}>Open match details ↗</Link></p>
  </>}
 </div></div>;
}
