import { normaliseMatch, timestamp, seasonYears } from '../football/domain.mjs';
const kinds=new Set(['goal','own_goal','penalty_goal','penalty_miss','yellow_card','second_yellow','red_card','substitution','var']);
const metrics={possession:['Possession','percent'],shots:['Shots','count'],shots_on_target:['Shots on target','count'],corners:['Corners','count'],xg:['Expected goals','ratio'],fouls:['Fouls','count'],offsides:['Offsides','count'],yellow_cards:['Yellow cards','count'],red_cards:['Red cards','count']};
const text=v=>typeof v==='string'&&v.trim()&&v.length<=160?v.trim():null;
const count=v=>Number.isInteger(v)&&v>=0&&v<=32767?v:null;
const id=v=>Number.isSafeInteger(v)&&v>0?String(v):null;
export function matchTime(value){
 if(Number.isInteger(value)&&value>=0&&value<=150)return {minute:value,added:0,label:`${value}′`};
 const m=typeof value==='string'&&/^(\d{1,3})(?:\+(\d{1,2}))?[′']?$/.exec(value.trim());
 if(!m||+m[1]>150||+(m[2]||0)>60)return null;
 return {minute:+m[1],added:+(m[2]||0),label:`${m[1]}${m[2]?`+${m[2]}`:''}′`};
}
function player(p){return p&&id(p.player_id)&&text(p.name)?{id:id(p.player_id),name:text(p.name)}:null;}
// Deliberately strict mapped contract. Unrecognised upstream fields never become zero or a fact.
export function normaliseDetails(raw,eventsPayload=null,statsPayload=null){
 const base=normaliseMatch(raw),years=seasonYears(raw.season?.year);
 if(![base.homeExternalId,base.awayExternalId].includes('193'))throw Error('not_leeds');
 const home={id:base.homeExternalId,name:text(raw.home_team?.team_name)},away={id:base.awayExternalId,name:text(raw.away_team?.team_name)};
 if(!home.name||!away.name||!text(raw.league?.name))throw Error('missing_identity');
 if(eventsPayload?.match_id!=null&&eventsPayload.match_id!==raw.match_id||statsPayload?.match_id!=null&&statsPayload.match_id!==raw.match_id)throw Error('detail_identity_conflict');
 const warnings=(raw.mapping_warnings??[]).filter(w=>['kickoff_source_conflict','kickoff_not_cross_checked'].includes(w));
 const competition={id:base.competitionExternalId,name:text(raw.league.name),format:['league','cup'].includes(raw.league.format)?raw.league.format:'other'};
 const scope=raw.score?.scope;
 const score=base.homeGoals===null?null:{home:base.homeGoals,away:base.awayGoals,scope:['regular_time','after_extra_time','awarded'].includes(scope)?scope:base.scoreScope,regulation:null,penalties:null};
 for(const [key,field] of [['regulation','regulation'],['penalties','shootout']])if(raw.score?.[field]!=null){
  const h=count(raw.score[field].home),a=count(raw.score[field].away);
  if(!score||h===null||a===null||(key==='regulation'&&(h>score.home||a>score.away))||(key==='penalties'&&(score.home!==score.away||h===a))){warnings.push(`invalid_${key}`);continue;}
  score[key]={home:h,away:a};
 }
 if(score?.scope==='after_extra_time'&&!score.regulation)warnings.push('regulation_score_missing');
 const events=[],seen=new Map();let rejected=0;
 const eventRows=Array.isArray(eventsPayload?.events)?eventsPayload.events:[];
 for(const row of eventRows){
  if(row.type==='penalty' || row.state==='overturned' || row.period==='shootout')continue; // penalty marker != another goal; shootouts never count in the score
  const actor=player(row.player),related=player(row.related_player),side=row.team_id===+home.id?'home':row.team_id===+away.id?'away':null;
  const time=matchTime(row.time)??matchTime(row.minute); // preserve explicit stoppage time when a flattened minute also exists
  if(!kinds.has(row.type)||!side||!actor||row.state!=='confirmed'||!time||(row.type==='substitution'&&(!related||related.id===actor.id))){rejected++;continue;}
  const period=['first_half','second_half','extra_first','extra_second'].includes(row.period)?row.period:(time.minute<=45?'first_half':time.minute<=90?'second_half':time.minute<=105?'extra_first':'extra_second');
  // Source team is the credited side for own goals; never infer a side from player affiliation.
  if(row.type==='own_goal'&&row.credited_team_id!==row.team_id){rejected++;continue;}
  const key=[row.type,side,actor.id,related?.id,time.label,period].join(':');
  const identity=String(row.event_id??key);
  if(seen.has(identity)&&seen.get(identity)!==key){warnings.push('event_identity_conflict');continue;}
  seen.set(identity,key);
  if(events.some(e=>e.key===key))continue;
  events.push({id:identity,key,kind:row.type,side,player:actor,related,period,time});
 }
 events.sort((a,b)=>a.time.minute-b.time.minute||a.time.added-b.time.added);
 const coverage={events:eventsPayload?.complete===true&&!rejected&&!warnings.includes('event_identity_conflict')?'complete':eventRows.length?'partial':'missing',lineups:'missing',statistics:'missing'};
 if(rejected)warnings.push('unusable_events_omitted');
 const totals={home:0,away:0};for(const e of events)if(['goal','own_goal','penalty_goal'].includes(e.kind))totals[e.side]++;
 const goalsAgree=Boolean(score&&totals.home===score.home&&totals.away===score.away);
 if(score&&base.status==='finished'&&!goalsAgree){if(coverage.events!=='missing')coverage.events='partial';warnings.push('scorers_do_not_reconcile');}
 const lineups={home:[],away:[]};
 for(const side of ['home','away']){
  const rows=raw.lineups?.[side],used=new Set();
  if(!Array.isArray(rows))continue;
  for(const row of rows){const p=player(row);if(!p||used.has(p.id)||row.role!=='starter'||row.confirmed!==true)continue;used.add(p.id);lineups[side].push({...p,position:text(row.position),number:count(row.shirt_number)});}
  if(lineups[side].length!==11)lineups[side]=[]; // never imply a partial XI is the confirmed starting XI
 }
 if(lineups.home.some(p=>lineups.away.some(a=>a.id===p.id))){lineups.home=[];lineups.away=[];warnings.push('lineup_identity_conflict');}
 if(lineups.home.length&&lineups.away.length)coverage.lineups='complete';else if(lineups.home.length||lineups.away.length)coverage.lineups='partial';
 const stats=[];
 for(const [key,[label,unit]] of Object.entries(metrics)){
  const h=statsPayload?.statistics?.[key]?.home,a=statsPayload?.statistics?.[key]?.away;
  if(typeof h!=='number'||typeof a!=='number'||!Number.isFinite(h)||!Number.isFinite(a)||h<0||a<0||unit==='count'&&(!Number.isInteger(h)||!Number.isInteger(a))||unit==='percent'&&(h>100||a>100||Math.abs(h+a-100)>1))continue;
  stats.push({key,label,unit,home:h,away:a});
 }
 const shots=stats.find(s=>s.key==='shots'),on=stats.find(s=>s.key==='shots_on_target');
 if(shots&&on&&(on.home>shots.home||on.away>shots.away)){stats.splice(stats.indexOf(on),1);warnings.push('shots_on_target_conflict');}
 if(stats.length)coverage.statistics=statsPayload?.complete===true?'complete':'partial';
 const kickoff=base.kickoffAt,synthetic=raw.synthetic===true;
 return {id:base.externalId,home,away,competition,season:{id:base.seasonExternalId,label:`${years.start}/${String(years.end).slice(-2)}`,...years},kickoff,precision:base.kickoffPrecision,status:base.status,score,venue:text(raw.venue?.name),events,lineups,stats,coverage,goalsAgree,warnings,synthetic,competitive:raw.competitive===true,finishedAt:base.status==='finished'&&raw.finished_at?timestamp(raw.finished_at):null,sourceUpdatedAt:raw.updated_at?timestamp(raw.updated_at):null};
}
export function standingsSnapshot(raw,now){
 if(!raw||raw.complete!==true||raw.basis!=='official'||!Array.isArray(raw.rows)||raw.rows.length<2||raw.rows.length!==raw.expectedTeams||!id(raw.season_id)||!raw.as_of)return null;
 let at;try{at=timestamp(raw.as_of);}catch{return null;}
 if(Date.parse(at)>Date.parse(now)||Date.parse(now)-Date.parse(at)>48*3600000)return null;
 const ids=new Set(),ranks=new Set(),rows=[];
 for(const r of raw.rows){
  if(!id(r.team_id)||!text(r.name)||![r.position,r.played,r.won,r.drawn,r.lost,r.goals_for,r.goals_against].every(v=>count(v)!==null)||r.position<1||r.position>raw.expectedTeams||r.played!==r.won+r.drawn+r.lost||!Number.isFinite(r.points)||!Number.isFinite(r.adjustment??0)||r.points!==r.won*3+r.drawn+(r.adjustment??0)||ids.has(r.team_id)||ranks.has(r.position))return null;
  ids.add(r.team_id);ranks.add(r.position);rows.push({...r});
 }
 if(rows.reduce((s,r)=>s+r.won-r.lost,0)!==0||rows.reduce((s,r)=>s+r.goals_for-r.goals_against,0)!==0||rows.reduce((s,r)=>s+r.drawn,0)%2!==0)return null;
 return {seasonId:String(raw.season_id),asOf:at,basis:'official',rows:rows.sort((a,b)=>a.position-b.position),synthetic:raw.synthetic===true};
}
export function summaryFor(match,{confirmed=false,checkedAt,table=null,revision=1}={}){
 const m=match,side=m.home.id==='193'?'home':'away',other=side==='home'?'away':'home';
 const ready=Boolean(confirmed&&m.kickoff&&Date.parse(m.kickoff)<=Date.parse(checkedAt)&&(!m.finishedAt||Date.parse(m.finishedAt)<=Date.parse(checkedAt))&&m.status==='finished'&&m.competitive&&m.goalsAgree&&m.coverage.events==='complete'&&m.score?.scope!=='as_reported'&&!m.warnings.some(w=>w.startsWith('invalid_')||w==='event_identity_conflict'));
 const goals=m.events.filter(e=>['goal','own_goal','penalty_goal'].includes(e.kind));
 const substitutions=m.events.filter(e=>e.kind==='substitution');
 const incidents=m.events.filter(e=>['red_card','second_yellow','penalty_miss','var'].includes(e.kind));
 const talkingPoints=[];
 if(ready){
  talkingPoints.push({type:'result',fact:`${m.home.name} ${m.score.home}–${m.score.away} ${m.away.name}`,basis:'confirmed result'});
  for(const s of m.stats.filter(s=>['possession','shots_on_target','xg'].includes(s.key)))talkingPoints.push({type:'comparison',metric:s.key,home:s.home,away:s.away,basis:'reported full-match statistic'});
  for(const e of goals.filter(e=>e.time.minute>=90))talkingPoints.push({type:'late_goal',player:e.player.name,side:e.side,time:e.time.label,basis:'confirmed scoring event'});
 }
 const performances=[];if(ready)for(const e of goals.filter(e=>e.side===side&&e.kind!=='own_goal')){let p=performances.find(p=>p.playerId===e.player.id);if(!p){p={playerId:e.player.id,name:e.player.name,goals:0};performances.push(p);}p.goals++;}
 const deciding=m.score?.penalties??m.score;
 const standing=ready&&table?.seasonId===m.season.id&&m.finishedAt&&Date.parse(table.asOf)>=Date.parse(m.finishedAt)&&Date.parse(table.asOf)<=Date.parse(checkedAt)?table.rows.find(r=>String(r.team_id)==='193'):null;
 return {schemaVersion:1,revision,matchId:m.id,synthetic:m.synthetic,readyForReview:ready,checkedAt,opposition:m[other].name,competition:m.competition.name,kickoff:m.kickoff,homeAway:side,result:m.score,outcome:ready?(deciding[side]>deciding[other]?'win':deciding[side]===deciding[other]?'draw':'loss'):null,decidedBy:m.score?.penalties?'penalties':m.score?.scope??null,goals:ready?goals:[],significantIncidents:ready?incidents:[],substitutions:ready?substitutions:[],keySubstitutions:ready?substitutions.filter(e=>goals.some(g=>g.player.id===e.related?.id&&g.side===e.side&&g.time.minute*100+g.time.added>=e.time.minute*100+e.time.added)):[],playerPerformances:performances,statistics:ready?m.stats:[],leaguePosition:standing?{position:standing.position,points:standing.points,asOf:table.asOf,claim:'Position in this verified snapshot only; no inferred movement or qualification implications.'}:null,talkingPoints,limitations:[...(!confirmed?['Result awaits a separate later confirmation.']:[]),...(m.coverage.events!=='complete'?['Scoring events incomplete or conflicting.']:[]),...(m.score?.scope==='as_reported'?['Regulation/extra-time score scope is not established.']:[]),...(m.coverage.lineups!=='complete'?['Starting lineups unavailable or incomplete.']:[]),...(!standing?['No verified league-position implications.']:[]),...(!ready?['Do not generate a review script from this summary.']:[]),'No tactical, injury, atmosphere or performance-quality inference.']};
}
export function nextCheck(match,now){
 const t=Date.parse(now),k=Date.parse(match.kickoff);
 if(['cancelled','abandoned','awarded'].includes(match.status))return new Date(t+86400000).toISOString();
 if(match.status==='finished')return new Date(t+(t-k<6*3600000?3600000:t-k<48*3600000?12*3600000:30*86400000)).toISOString();
 if(['live','half_time','suspended'].includes(match.status)||Number.isFinite(k)&&k-t<6*3600000&&t-k<8*3600000)return new Date(t+15*60000).toISOString();
 if(match.status==='postponed'||!Number.isFinite(k))return new Date(t+86400000).toISOString();
 // Distant fixtures do not need matchday polling; preserve the existing free allowance.
 return new Date(t+(k-t>7*86400000?7*86400000:k-t>48*3600000?86400000:6*3600000)).toISOString();
}
