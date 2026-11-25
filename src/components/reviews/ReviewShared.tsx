'use client';
import {useState} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type {Match} from '@/lib/matchday/types';
import type {Presenter,PublicReview,ReviewContent} from '@/lib/reviews/types';
import {kickoffLabel} from '@/lib/matchday/display';
import {ClubCrest} from '@/components/matchday/ClubCrest';
import styles from './review.module.css';
import view from './review-presentation.module.css';

export function ReviewBrand({admin=false}:{admin?:boolean}){
 return <header className={styles.brand}><div><Image src="/images/favicon.png" alt="LeedsWire" width={36} height={36} unoptimized/><span>LeedsWire <b>{admin?'Review studio':'After the final whistle'}</b></span></div><Link href={admin?'/admin/matchday':'/matchday'}>{admin?'Match summaries':'Matchday Centre'} ↗</Link></header>;
}
// Use the same Leeds ID and score rules as Matchday. A shootout decides the outcome,
// while the displayed match score remains separate. Unresolved scores get no result badge.
export function reviewOutcome(match:Match){
 const score=match.score?.penalties??match.score;
 if(match.status!=='finished'||!score||match.score?.scope==='as_reported'||![match.home.id,match.away.id].includes('193'))return null;
 const us=match.home.id==='193'?score.home:score.away,them=match.home.id==='193'?score.away:score.home;
 return us>them?'win':us<them?'loss':'draw';
}
export function ReviewResult({match}:{match:Match}){
 const result=reviewOutcome(match);
 return result?<span className={view.result} data-result={result} aria-label={`Leeds ${result}`}><span aria-hidden="true">{result==='win'?'W':result==='loss'?'L':'D'}</span>{result==='win'?'Win':result==='loss'?'Loss':'Draw'}</span>:null;
}
function reviewDate(match:Match){
 if(!match.kickoff||match.precision==='unknown')return 'Date to be confirmed';
 return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',...(match.precision==='date_only'?{timeZone:'UTC'}:{})}).format(new Date(match.kickoff));
}
function ScoreNotes({match}:{match:Match}){
 return <>{match.score?.scope==='as_reported'&&<p className={styles.metadata}>Reported score · score period not established</p>}
 {match.score?.scope==='after_extra_time'&&<p className={styles.metadata}>After extra time{match.score.regulation?` · 90 mins ${match.score.regulation.home}–${match.score.regulation.away}`:''}</p>}
 {match.score?.penalties&&<p className={styles.metadata}>Penalties {match.score.penalties.home}–{match.score.penalties.away}, separate from the match score.</p>}</>;
}
function GoalList({match,side}:{match:Match;side:'home'|'away'}){
 const goals=match.events.filter(e=>['goal','own_goal','penalty_goal'].includes(e.kind)&&e.side===side);
 return <>{goals.length?goals.map(g=><p key={g.key}>{g.player.name} <b>{g.time.label}</b>{g.kind==='own_goal'?' (OG)':g.kind==='penalty_goal'?' (pen)':''}</p>):<p>{match.coverage.events==='complete'?'No goals recorded':'Scorers unavailable'}</p>}</>;
}
function MatchFigures({match}:{match:Match}){
 return match.stats.length>0?<details className={styles.statDetails}><summary>Match figures</summary><dl>{match.stats.map(s=><div key={s.key}><dt>{s.label}</dt><dd>{s.home}{s.unit==='percent'?'%':''} – {s.away}{s.unit==='percent'?'%':''}</dd></div>)}</dl><small>Home – away</small></details>:null;
}
export function MatchFacts({match,compact=false}:{match:Match;compact?:boolean}){
 return <div className={styles.matchFacts}><p className={styles.metadata}>{match.competition.name} · {match.season.label}</p><div className={styles.scoreboard}><strong>{match.home.name}</strong><b>{match.score?`${match.score.home}–${match.score.away}`:'—'}</b><strong>{match.away.name}</strong></div><p className={styles.matchDate}>{kickoffLabel(match.kickoff,match.precision)} · {match.status==='awarded'?'Awarded result':'Full time'}</p><ScoreNotes match={match}/>
 {!compact&&<><div className={styles.scorers}>{(['home','away'] as const).map(side=><div key={side}><h3>{match[side].name}</h3><GoalList match={match} side={side}/></div>)}</div><MatchFigures match={match}/><Link className={styles.textLink} href={`/matchday/${match.id}`}>Full match details & statistics ↗</Link></>}
 </div>;
}
function ReviewScoreboard({match}:{match:Match}){
 return <div className={view.matchPanel}>
  <div className={view.matchMeta}><span>{match.competition.name}</span><time dateTime={match.kickoff??undefined}>{reviewDate(match)}</time></div>
  <div className={view.scoreboard}>
   <div className={view.team}><ClubCrest name={match.home.name} large/><strong>{match.home.name}</strong></div>
   <div className={view.score}><b>{match.score?`${match.score.home}–${match.score.away}`:'—'}</b><small>{match.status==='awarded'?'Awarded result':'Full time'}</small></div>
   <div className={view.team}><ClubCrest name={match.away.name} large/><strong>{match.away.name}</strong></div>
   <div className={view.homeGoals} aria-label={`${match.home.name} goalscorers`}><GoalList match={match} side="home"/></div>
   <div className={view.awayGoals} aria-label={`${match.away.name} goalscorers`}><GoalList match={match} side="away"/></div>
  </div>
  <ScoreNotes match={match}/><MatchFigures match={match}/>
  <Link className={view.matchLink} href={`/matchday/${match.id}`}>Full match details & statistics ↗</Link>
 </div>;
}
export function VideoPlayer({content,match,presenter}:{content:ReviewContent;match:Match;presenter?:Presenter}){
 const [loaded,setLoaded]=useState(false),[failedImage,setFailedImage]=useState('');
 const artwork=content.thumbnail||presenter?.image||'',showImage=artwork&&failedImage!==artwork;
 return <div className={view.videoFrame}>{loaded&&content.videoId&&!content.demoVideo?<iframe title={content.title} src={`https://www.youtube-nocookie.com/embed/${content.videoId}?autoplay=0&playsinline=1&rel=0`} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:<div className={view.videoCover} data-artwork={showImage?'image':'placeholder'}>
  {showImage&&<Image src={artwork} alt={content.thumbnail?'Review thumbnail':presenter?.name??'Presenter'} fill loading="eager" sizes="(max-width:700px) 280px, 288px" unoptimized referrerPolicy="no-referrer" onError={()=>setFailedImage(artwork)}/>}
  <div className={view.coverContent}>
   <div className={view.coverBrand}><Image src="/images/favicon.png" alt="LeedsWire" width={32} height={32} unoptimized/><span>The LeedsWire<br/><b>Review.</b></span></div>
   <div className={view.coverMiddle}>{!showImage&&<><span className={view.placeholderLabel}>Video preview</span><p>Proper Leeds.<br/><em>Proper opinions.</em></p></>}
   {loaded&&content.demoVideo?<div className={view.demoPlayer} role="status">Demonstration player<small>No presenter video supplied. Add the owner’s finished YouTube video in the review studio.</small></div>:<button type="button" onClick={()=>setLoaded(true)} disabled={!content.videoId} className={view.play}><span aria-hidden="true">▶</span>{content.demoVideo?'Preview demo':content.videoId?'Load review video':'Video not added'}</button>}</div>
   <div className={view.coverFooter}><span>{match.home.name} v {match.away.name}</span><small>{content.demoVideo?'Synthetic demonstration · no real video':!showImage?'Thumbnail pending · YouTube':'Watch on YouTube'}</small></div>
  </div>
 </div>}</div>;
}
export function PresenterCard({presenter}:{presenter:Presenter}){
 const [failedImage,setFailedImage]=useState('');
 return <aside className={view.presenter} aria-label="Review presenter">{presenter.image&&failedImage!==presenter.image?<Image src={presenter.image} alt={presenter.name} width={58} height={58} unoptimized referrerPolicy="no-referrer" onError={()=>setFailedImage(presenter.image)}/>:<span className={view.presenterMark} role="img" aria-label="Presenter portrait pending"><Image src="/images/favicon.png" alt="" width={28} height={28} unoptimized/></span>}<div><h3>{presenter.name}</h3><p>{presenter.description}</p><small>Fictional AI-generated presenter. Videos created and approved by LeedsWire.</small></div></aside>;
}
export function ReviewFeature({review,presenter,preview=false}:{review:PublicReview;presenter:Presenter;preview?:boolean}){
 return <section className={view.feature} aria-label={preview?'Private review preview':'Featured match review'}>
  <div className={view.featureVideo}><VideoPlayer key={`${review.id}-${review.content.videoId}-${review.content.demoVideo}`} content={review.content} match={review.match} presenter={presenter}/>{!review.content.demoVideo&&review.content.videoId&&<p className={view.videoNote}>YouTube loads only when selected. <a href={`https://www.youtube.com/watch?v=${review.content.videoId}`} target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a></p>}</div>
  <div className={view.featureBody}><div className={view.verdict}><span>{preview?'Private preview · not published':'The verdict'}</span><ReviewResult match={review.match}/></div><h2 id={preview?undefined:'review-feature-title'} tabIndex={-1}>{review.content.title}</h2><p className={view.description}>{review.content.description}</p><ReviewScoreboard match={review.match}/><PresenterCard presenter={presenter}/></div>
 </section>;
}
export function ReviewCard({review,presenter,onSelect}:{review:PublicReview;presenter:Presenter;onSelect:()=>void}){
 const [failedImage,setFailedImage]=useState('');
 const artwork=review.content.thumbnail||presenter.image,showImage=artwork&&failedImage!==artwork;
 const opposition=review.match.home.id==='193'?review.match.away.name:review.match.home.name;
 return <button type="button" className={view.archiveCard} onClick={onSelect} aria-label={`Watch ${review.content.title}`}>
  <span className={view.thumbnail} data-artwork={showImage?'image':'placeholder'}>
   {showImage?<Image src={artwork} alt="" fill sizes="(max-width:700px) 100vw, (max-width:1000px) 50vw, 33vw" unoptimized referrerPolicy="no-referrer" onError={()=>setFailedImage(artwork)}/>:<span className={view.thumbnailPlaceholder}><Image src="/images/favicon.png" alt="" width={30} height={30} unoptimized/><span>The LeedsWire <b>Review.</b></span><small>{review.match.synthetic?'Demo thumbnail':'Thumbnail pending'}</small></span>}
   <span className={view.thumbnailPlay} aria-hidden="true">▶</span>
  </span>
  <span className={view.cardBody}><span className={view.cardMeta}><time dateTime={review.match.kickoff??undefined}>{reviewDate(review.match)}</time><ReviewResult match={review.match}/></span><span className={view.cardTitle}>{review.content.title}</span><span className={view.cardFixture}><span>v {opposition}</span><b>{review.match.score?`${review.match.score.home}–${review.match.score.away}`:'—'}</b></span></span>
 </button>;
}
