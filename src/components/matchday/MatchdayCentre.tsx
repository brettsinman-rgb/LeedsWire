'use client';
import { useCallback,useEffect,useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { Matchday,MatchRow,Incident,Match,Table } from '@/lib/matchday/types';
import { countdown,kickoffLabel,statusLabel } from '@/lib/matchday/display';
import {PredictorEmbed} from '@/components/predictor/ScorePredictor';
import {MatchStats} from './MatchStats';
import { ClubCrest } from './ClubCrest';
import { matchdayFont } from './font';
import styles from './matchday.module.css';
const goalKinds=['goal','own_goal','penalty_goal'];
function outcome(row:MatchRow){
 const m=row.match,s=m.score?.penalties??m.score;
 if(!row.confirmed||row.issue||row.stale||m.status!=='finished'||!s||m.score?.scope==='as_reported')return null;
 const us=m.home.id==='193'?s.home:s.away,them=m.home.id==='193'?s.away:s.home;
 return us>them?'W':us<them?'L':'D';
}
function ResultMark({value}:{value:'W'|'D'|'L'|null}){return value?<span className={styles.formMark} data-result={value} aria-label={`Leeds ${value==='W'?'win':value==='L'?'loss':'draw'}`}>{value}</span>:null;}
function clockLabel(m:Match){return m.kickoff&&m.precision==='exact'?new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit'}).format(new Date(m.kickoff)):'TBC';}
function dateLabel(m:Match){return m.kickoff?new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'long',year:'numeric',...(m.precision==='date_only'?{timeZone:'UTC'}:{})}).format(new Date(m.kickoff)):'Date to be confirmed';}
function Score({row,large=false}:{row:MatchRow;large?:boolean}){const m=row.match;return <span className={large?styles.bigScore:styles.score}>{m.score?<><strong>{m.score.home}</strong><span>–</span><strong>{m.score.away}</strong></>:<strong className={styles.kickoffTime}>{clockLabel(m)}</strong>}</span>;}
function ScoreNote({row}:{row:MatchRow}){const s=row.match.score;return <>{s?.scope==='as_reported'&&<p className={styles.scoreNote}>Reported score · score period not established</p>}{s?.scope==='after_extra_time'&&<p className={styles.scoreNote}>After extra time{s.regulation?` · 90 mins ${s.regulation.home}–${s.regulation.away}`:''}</p>}{s?.penalties&&<p className={styles.scoreNote}>Penalties {s.penalties.home}–{s.penalties.away} · separate from match score</p>}{row.revision>1&&<span className={styles.correction}>Updated match details</span>}</>;}
function Teams({row,hero=false}:{row:MatchRow;hero?:boolean}){const m=row.match;return <div className={hero?styles.heroScore:styles.teams}><strong className={`${styles.homeName} ${m.home.id==='193'?styles.leedsName:''}`}>{m.home.name}</strong><ClubCrest name={m.home.name} large/><Score row={row} large/><ClubCrest name={m.away.name} large/><strong className={`${styles.awayName} ${m.away.id==='193'?styles.leedsName:''}`}>{m.away.name}</strong></div>;}
function Scorers({row}:{row:MatchRow}){const goals=row.match.events.filter(e=>goalKinds.includes(e.kind));return goals.length?<div className={styles.scorers}>{(['home','away'] as const).map(side=><p key={side}>{goals.filter(e=>e.side===side).map(e=>`${e.player.name} ${e.time.label}${e.kind==='own_goal'?' (OG)':e.kind==='penalty_goal'?' (pen)':''}`).join(' · ')||'—'}</p>)}</div>:null;}
function Feature({row,title,now}:{row:MatchRow;title:string;now:number}){const m=row.match,result=outcome(row);return <article className={styles.feature}>
 <div className={styles.sectionLabel}><h2>{title}</h2><span>{m.home.id==='193'?'Home':'Away'} · {statusLabel(row)}</span></div>
 <Link href={`/matchday/${m.id}`} className={styles.featureLink}><p className={styles.competition}>{m.competition.name}</p><Teams row={row}/><p className={styles.kickoff}>{kickoffLabel(m.kickoff,m.precision)}</p><p className={styles.venue}>{m.venue||'Venue to be confirmed'}</p><ScoreNote row={row}/><Scorers row={row}/>
 <div className={styles.featureFoot}>{result?<span className={result==='W'?styles.positive:undefined}><ResultMark value={result}/>Leeds {result==='W'?'win':result==='D'?'draw':'loss'}</span>:<span>{m.status==='scheduled'?'Kickoff in':statusLabel(row)}</span>}{m.status==='scheduled'&&m.precision==='exact'?<strong aria-label="Match countdown">{countdown(m.kickoff,now)}</strong>:<span>Match details ↗</span>}</div></Link>
 {m.status==='scheduled'&&m.competition.id==='15'&&<PredictorEmbed fixtureId={m.id}/>}
 </article>;}
function FixtureRows({rows,title,id}:{rows:MatchRow[];title:string;id:string}){
 const groups=new Map<string,MatchRow[]>();for(const row of rows){const key=`${dateLabel(row.match)} · ${row.match.competition.name}`;groups.set(key,[...(groups.get(key)??[]),row]);}
 return <section className={styles.list} id={id}><div className={styles.sectionHeading}><h2>{title}</h2><span>{rows.length} matches</span></div>{rows.length?[...groups].map(([label,group])=><div key={label} className={styles.fixtureGroup}><h3>{label}</h3>{group.map(row=><Link key={row.match.id} href={`/matchday/${row.match.id}`} className={styles.fixtureRow} aria-label={`${dateLabel(row.match)} ${row.match.home.name} ${row.match.score?`${row.match.score.home}–${row.match.score.away}`:clockLabel(row.match)} ${row.match.away.name} ${statusLabel(row)}`}>
 <span className={`${styles.homeName} ${row.match.home.id==='193'?styles.leedsName:''}`}>{row.match.home.name}</span><ClubCrest name={row.match.home.name}/><Score row={row}/><ClubCrest name={row.match.away.name}/><span className={`${styles.awayName} ${row.match.away.id==='193'?styles.leedsName:''}`}>{row.match.away.name}</span><span className={styles.rowStatus}>{statusLabel(row)}<ResultMark value={outcome(row)}/><span aria-hidden="true">›</span></span>
 </Link>)}</div>):<p className={styles.empty}>No confirmed information available.</p>}</section>;
}
function LeagueTable({table,demo}:{table:Table|null;demo:boolean}){
 const [expanded,setExpanded]=useState(false);
 return <section className={styles.league} id="league-table"><div className={styles.sectionHeading}><div><h2>League table</h2><p>{demo?'Synthetic 20-team league':'League standings'}{table?` · Updated ${kickoffLabel(table.asOf,'exact')}`:''}</p></div><button className={styles.tableToggle} onClick={()=>setExpanded(!expanded)} aria-expanded={expanded} aria-controls="league-table-scroll">{expanded?'Key statistics':'All statistics'}</button></div>
 {table?<><p className={styles.tableOverflowHelp}>Scroll horizontally to see form and next opponents.</p><p className={styles.mobileTableHelp}>{expanded?'Swipe or use the arrow keys to view all columns.':'Position, played, goal difference and points. Choose All statistics for the full table.'}</p><div id="league-table-scroll" className={styles.tableScroll} data-expanded={expanded} role="region" aria-label="Scrollable league table" tabIndex={0}><table><caption className={styles.srOnly}>League standings</caption><thead><tr><th scope="col"><abbr title="Position">Pos</abbr></th><th scope="col" className={styles.extraColumn}><span className={styles.srOnly}>Position movement</span></th><th scope="col" className={styles.clubColumn}>Club</th>{[['P','Played'],['W','Won'],['D','Drawn'],['L','Lost'],['GF','Goals for'],['GA','Goals against'],['GD','Goal difference'],['Pts','Points']].map(([label,title])=><th key={label} scope="col" className={['P','GD','Pts'].includes(label)?undefined:styles.extraColumn}><abbr title={title}>{label}</abbr></th>)}<th scope="col" className={styles.extraColumn}>Last five</th><th scope="col" className={styles.extraColumn}>Next</th></tr></thead><tbody>{table.rows.map(r=>{
 const movement=Number.isInteger(r.previousPosition)&&r.previousPosition!>=1&&r.previousPosition!<=table.rows.length?r.previousPosition!-r.position:null;
 const form=r.form?.length===5&&r.form.every(f=>['W','D','L'].includes(f.result))?r.form:null;
 return <tr key={r.team_id} className={r.team_id===193?styles.highlight:undefined}><td>{r.position}</td><td className={`${styles.extraColumn} ${styles.movement}`}><span data-direction={movement===null?'unknown':movement>0?'up':movement<0?'down':'same'} aria-label={movement===null?'Position movement unavailable':movement===0?'Position unchanged':`${movement>0?'Up':'Down'} ${Math.abs(movement)} places`} title={movement===null?'Position movement unavailable':`Previous position: ${r.previousPosition}`}>{movement===null?'—':movement>0?'↑':movement<0?'↓':'–'}</span></td><th scope="row" className={styles.clubColumn}><span className={styles.tableClub}><ClubCrest name={r.name}/><strong>{r.name}</strong></span></th><td>{r.played}</td><td className={styles.extraColumn}>{r.won}</td><td className={styles.extraColumn}>{r.drawn}</td><td className={styles.extraColumn}>{r.lost}</td><td className={styles.extraColumn}>{r.goals_for}</td><td className={styles.extraColumn}>{r.goals_against}</td><td>{r.goals_for-r.goals_against>0?'+':''}{r.goals_for-r.goals_against}</td><td className={styles.points}>{r.points}</td><td className={styles.extraColumn}>{form?<span className={styles.form} aria-label="Last five, oldest to newest">{form.map((f,i)=><span key={i} className={styles.formMark} data-result={f.result} aria-label={`${f.result==='W'?'Win':f.result==='L'?'Loss':'Draw'} ${f.goals}–${f.conceded} against ${f.opponent}`} title={`${f.opponent}: ${f.goals}–${f.conceded}`}>{f.result}</span>)}</span>:<span title="Verified last-five sequence unavailable">—</span>}</td><td className={styles.extraColumn}>{r.nextOpponent?<span title={`Next: ${r.nextOpponent.name}`} aria-label={`Next opponent: ${r.nextOpponent.name}`}><ClubCrest name={r.nextOpponent.name}/></span>:<span title="Next opponent unavailable">—</span>}</td></tr>;
 })}</tbody></table></div><p className={styles.tableNote}>Form runs left to right, oldest to newest. W win · D draw · L loss. — information unavailable. Points adjustments included where reported.</p></>:<p className={styles.empty}>Reliable standings are not currently available.</p>}
 </section>;
}
function eventLabel(e:Incident){return ({goal:'Goal',own_goal:'Own goal',penalty_goal:'Penalty goal',penalty_miss:'Penalty missed',yellow_card:'Yellow card',red_card:'Red card',second_yellow:'Second yellow / dismissal',substitution:'Substitution',var:'VAR incident'} as Record<string,string>)[e.kind]||'Incident';}
function Details({row,now}:{row:MatchRow;now:number}){const m=row.match;return <>
 <Link className={styles.backLink} href="/matchday#results">← All matches</Link>
 <section className={styles.matchHero}><div className={styles.sectionLabel}><span>{m.competition.name} · {m.season.label}</span><span className={outcome(row)==='W'?styles.positive:undefined}>{statusLabel(row)}</span></div><h1 className={styles.srOnly}>{m.home.name} v {m.away.name}</h1><Teams row={row} hero/><ScoreNote row={row}/><p className={styles.kickoff}>{kickoffLabel(m.kickoff,m.precision)} · {m.venue||'Venue to be confirmed'} · Leeds {m.home.id==='193'?'home':'away'}</p>
 {m.status==='scheduled'&&m.precision==='exact'&&<p className={styles.heroCountdown}>Kickoff in <strong aria-label="Match countdown">{countdown(m.kickoff,now)}</strong></p>}<Scorers row={row}/>
 {m.warnings.includes('scorers_do_not_reconcile')&&<p className={styles.warning}>Reported scoring events do not yet match the score. Scorer information is incomplete.</p>}{row.issue&&<p className={styles.warning}>A conflicting update is under review. These are the last accepted details.</p>}{row.stale&&<p className={styles.warning}>Updates are delayed. This is the last available report, not a live score.</p>}</section>
 {['scheduled','postponed','live','half_time','suspended'].includes(m.status)&&m.competition.id==='15'&&<PredictorEmbed fixtureId={m.id}/>}
 <div className={styles.detailGrid}><section className={styles.panel}><h2>Match events <span>{m.coverage.events==='complete'?'':'Partial / unavailable'}</span></h2>{m.events.length?<ol className={styles.events}>{m.events.map(e=><li key={e.key}><time>{e.time.label}</time><span className={styles.eventIcon} data-kind={e.kind} aria-hidden="true">{goalKinds.includes(e.kind)?'●':e.kind==='substitution'?'↕':'▰'}</span><div><strong>{e.kind==='substitution'?`${e.player.name} → ${e.related?.name}`:e.player.name}</strong><small>{eventLabel(e)} · {m[e.side].name}{e.kind==='substitution'?' · off → on':''}</small></div></li>)}</ol>:<p className={styles.empty}>Match events have not been confirmed.</p>}</section>
 <section className={`${styles.panel} ${styles.statistics}`} aria-label="Match stats"><h2>Match stats</h2><MatchStats home={m.home.name} away={m.away.name} stats={m.stats}/></section></div>
 <section className={styles.panel}><h2>Starting lineups</h2><div className={styles.lineups}>{(['home','away'] as const).map(side=><div key={side}><h3><ClubCrest name={m[side].name}/>{m[side].name}</h3>{m.lineups[side].length?<ol>{m.lineups[side].map(p=><li key={p.id}><span>{p.number??'—'}</span><strong>{p.name}</strong><small>{p.position||''}</small></li>)}</ol>:<p className={styles.empty}>Confirmed starting XI unavailable.</p>}</div>)}</div></section>
 <p className={styles.footnote}>Last checked {kickoffLabel(row.checkedAt,'exact')}. {row.confirmed?'Result confirmed by separate observations.':'Final status and details remain subject to confirmation.'}</p>
 </>;}
export function MatchdayCentre({matchId}:{matchId?:string}){
 const [data,setData]=useState<Matchday|null>(null),[error,setError]=useState(''),[now,setNow]=useState(0),[active,setActive]=useState('overview');
 const load=useCallback(async()=>{try{const r=await fetch('/api/matchday',{cache:'no-store'});if(!r.ok)throw Error();setData(await r.json());setError('');}catch{setError('Match updates are temporarily unavailable. Please try again shortly.');}},[]);
 useEffect(()=>{const init=setTimeout(()=>{setNow(Date.now());void load();},0),clock=setInterval(()=>setNow(Date.now()),1000),poll=setInterval(()=>{if(!document.hidden)void load();},60000);const visible=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',visible);return()=>{clearTimeout(init);clearInterval(clock);clearInterval(poll);document.removeEventListener('visibilitychange',visible);};},[load]);
 const loaded=Boolean(data);
 useEffect(()=>{
  if(!loaded||matchId)return;
  const syncSection=()=>{const id=window.location.hash.slice(1);if(['overview','fixtures','results','league-table'].includes(id)){setActive(id);document.getElementById(id)?.scrollIntoView({behavior:'instant',block:'start'});}};
  const frame=requestAnimationFrame(syncSection);window.addEventListener('hashchange',syncSection);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('hashchange',syncSection);};
 },[loaded,matchId]);
 const rows=data?.matches||[],ordered=[...rows].sort((a,b)=>Date.parse(a.match.kickoff||'9999-01-01')-Date.parse(b.match.kickoff||'9999-01-01'));
 const upcoming=ordered.filter(r=>!['finished','awarded','cancelled'].includes(r.match.status)),results=ordered.filter(r=>['finished','awarded'].includes(r.match.status)).reverse();
 const next=upcoming.find(r=>r.match.status==='scheduled'&&Date.parse(r.match.kickoff||'')>now),latest=results[0],selected=rows.find(r=>r.match.id===matchId);
 return <div className={`${styles.shell} ${matchdayFont.variable}`}><div className={styles.wrap}>
 <header className={styles.heading}><div><Image src="/images/favicon.png" alt="LeedsWire" width={34} height={34} unoptimized/><div><p>LeedsWire · Leeds United</p>{matchId?<Link href="/matchday">Matchday Centre</Link>:<h1>Matchday Centre</h1>}</div></div><Link href="/">All Leeds news ↗</Link></header>
 <p className={styles.tableNote}><Link href="/review">The LeedsWire Review · Post-match Aussie banter ↗</Link></p>
 <nav className={styles.sectionNav} aria-label="Matchday sections">{[['overview','Overview'],['fixtures','Fixtures'],['results','Results'],['league-table','League Table']].map(([id,label])=><a key={id} href={`${matchId?'/matchday':''}#${id}`} onClick={()=>setActive(id)} aria-current={!matchId&&active===id?'location':undefined}>{label}</a>)}</nav>
 {data?.mode==='demo'&&<p className={styles.demo} role="note"><strong>SYNTHETIC TEST MATCHES</strong><span>Local demo · invented opponents, results, performances and standings.</span></p>}
 {error&&<p className={styles.warning} role="alert" aria-label="Matchday error">{error} {data?'Previously loaded data may be out of date.':''}<button onClick={()=>void load()}>Retry</button></p>}
 {!data&&!error&&<p role="status" className={styles.empty}>Loading match information…</p>}
 {data?.unavailable&&<section className={styles.panel}><h2>Match information is not available yet.</h2><p className={styles.empty}>Please check back later.</p></section>}
 {data&&!data.unavailable&&(matchId?selected?<Details row={{...selected,stale:selected.stale||Boolean(error)}} now={now}/>:<section className={styles.panel}><h1>Match unavailable</h1><Link href="/matchday">Return to Matchday Centre</Link></section>:<>
 <div className={styles.features} id="overview">{next?<Feature row={next} title="Next fixture" now={now}/>:<section className={styles.panel}><h2>Next fixture</h2><p className={styles.empty}>No confirmed upcoming kickoff is available.</p></section>}{latest&&<Feature row={latest} title="Latest result" now={now}/>}</div>
 <FixtureRows rows={upcoming} title="Upcoming fixtures" id="fixtures"/><FixtureRows rows={results} title="Previous results" id="results"/><LeagueTable table={data.table} demo={data.mode==='demo'}/>
 <p className={styles.footnote}>Times are shown in your device’s local timezone. Information updates automatically; postponed and incomplete matches remain labelled.</p>
 </>)}
 {data?.mode==='provider'&&<p className={styles.footnote}>Match data: <a href="https://footballdata.io/" rel="noopener noreferrer" target="_blank">Footballdata.io</a>.</p>}
 </div></div>;
}
