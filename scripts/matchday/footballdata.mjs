// Native Footballdata.io -> existing strict Matchday contract. No network or writes.
import {matchTime,standingsSnapshot} from './domain.mjs';
import {providerTeamMatchesName} from '../football/club-identity.mjs';
const positive=v=>Number.isSafeInteger(v)&&v>0;
const text=v=>typeof v==='string'?v.replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').trim():null;
const player=p=>p&&positive(p.player_id)?{player_id:p.player_id,name:text(p.known_name||p.player_name),position:text(p.position_name),shirt_number:p.shirt_number}:null;
const played=new Set(['complete','live','half_time','suspended']);
const league=r=>r?.league?.league_id===15&&r.league.country==='England';
function identity(r,id){if(!positive(r?.match_id)||id!==undefined&&r.match_id!==Number(id)||!league(r))throw Error('provider_match_identity');}
function kickoff(raw){
 if(!positive(raw.date_unix))throw Error('provider_kickoff_missing');
 const iso=new Date(raw.date_unix*1000).toISOString();
 if(Number(iso.slice(0,4))<2000||Number(iso.slice(0,4))>2200)throw Error('provider_kickoff_invalid');
 // Epoch seconds establish the timezone; never parse a naive date in the server timezone.
 if(raw.match_date&&String(raw.match_date).replace(' ','T').replace(/\.000Z$|Z$/,'')!==iso.slice(0,19))throw Error('provider_kickoff_conflict');
 return iso;
}
export function nativeMatch(raw,{officialFixtures}={}){
 identity(raw);const at=kickoff(raw),warnings=[];
 const score=played.has(raw.status)?{home:raw.score?.home??null,away:raw.score?.away??null,scope:'regular_time'}:{home:null,away:null};
 const result={match_id:raw.match_id,match_date:at,status:raw.status,league:{league_id:15,name:'Premier League',format:'league'},season:raw.season,
  home_team:{team_id:raw.home_team?.team_id,team_name:text(raw.home_team?.team_name)},away_team:{team_id:raw.away_team?.team_id,team_name:text(raw.away_team?.team_name)},
  score,competitive:true,synthetic:false,venue:{name:text(raw.venue?.name??raw.venue?.stadium_name)},lineups:{home:[],away:[]},mapping_warnings:warnings};
 // These provider timestamps have no timezone. Do not invent an update or finish time.
 for(const side of ['home','away'])if(played.has(raw.status)&&Array.isArray(raw.lineups?.[side]))result.lineups[side]=raw.lineups[side].map(p=>({...player(p),role:'starter',confirmed:true}));
 if(raw.status==='incomplete'&&officialFixtures!==undefined){
  const candidates=officialFixtures.filter(f=>/^(?:England )?Premier League$/i.test(f.competition??'')&&providerTeamMatchesName(result.home_team,f.homeTeam)&&providerTeamMatchesName(result.away_team,f.awayTeam)&&Math.abs(Date.parse(f.kickoffAt)-Date.parse(at))<7*86400000);
  if(candidates.length!==1||Date.parse(candidates[0].kickoffAt)!==Date.parse(at)){result.match_date=null;warnings.push(candidates.length===1?'kickoff_source_conflict':'kickoff_not_cross_checked');}
 }
 if(played.has(raw.status)&&raw.stats){
  const s=raw.stats;
  const statistics={possession:s.possession,corners:s.corners,fouls:s.fouls,offsides:s.offsides,xg:raw.xg,
   shots:{home:s.shots?.home_total,away:s.shots?.away_total},shots_on_target:{home:s.shots?.home_on_target,away:s.shots?.away_on_target},yellow_cards:{home:s.cards?.home_yellow,away:s.cards?.away_yellow},red_cards:{home:s.cards?.home_red,away:s.cards?.away_red}};
  if(Object.values(statistics).some(p=>p&&[p.home,p.away].every(v=>typeof v==='number'&&v>=0)))result.statistics_payload={match_id:raw.match_id,statistics,complete:false};
 }
 return result;
}
function time(row){
 const raw=row.raw?.time??row.raw?.event_time??row.raw?.player_out_time;
 const parsed=matchTime(raw);if(parsed)return parsed.label;
 return Number.isInteger(row.minute)?`${row.minute}${Number.isInteger(row.extra_minute)&&row.extra_minute>0?`+${row.extra_minute}`:''}`:null;
}
export function nativeEvents(data,meta={},id){
 identity(data?.match,id);if(!Array.isArray(data.events))throw Error('provider_events_missing');
 let complete=data.match.status==='complete'&&meta.event_count===data.events.length;
 const events=[];
 for(const row of data.events){
  if(row.event_type==='substitution'&&!positive(row.player_out?.player_id)&&row.raw?.player_out_time==='-1')continue; // unused bench entry
  const side=row.team_side==='home'?'home':row.team_side==='away'?'away':null;
  const actor=player(row.event_type==='substitution'?row.player_out:row.player),incoming=player(row.player_in);
  let type=row.event_type;
  if(type==='goal'&&/penalty|\(PG\)/i.test(`${row.detail??''} ${row.raw?.extra??''}`))type='penalty_goal';
  if(type==='goal'&&/own goal|\(OG\)/i.test(`${row.detail??''} ${row.raw?.extra??''}`))type='own_goal';
  if(type==='penalty'){
   if(!data.events.some(g=>g.event_type==='goal'&&g.player?.player_id===row.player?.player_id&&g.team_side===row.team_side&&time(g)===time(row)))complete=false;
   continue;
  }
  // Unverified own-goal attribution is deliberately rejected by the strict normalizer.
  events.push({type,team_id:side?data.match[side+'_team']?.team_id:null,player:actor,related_player:type==='substitution'?incoming:null,time:time(row),state:'confirmed',credited_team_id:row.credited_team_id});
 }
 return {match_id:data.match.match_id,events,complete};
}
export function nativeStats(data,id){identity(data?.match,id);return {match_id:data.match.match_id,statistics:data.stats??{},complete:false};}
export function nativeStandings(data,checkedAt,id){
 if(!league(data)||data.season?.season_id!==Number(id)||!Array.isArray(data.standings))throw Error('provider_standings_identity');
 const table={season_id:data.season.season_id,as_of:checkedAt,basis:'official',complete:data.standings.length===20,expectedTeams:20,synthetic:false,rows:data.standings.map(r=>({
  team_id:r.team?.team_id,name:text(r.team?.team_name),position:r.position,played:r.summary?.matches_played,won:r.wins?.total,drawn:r.draws?.total,lost:r.losses?.total,
  goals_for:r.summary?.goals_for,goals_against:r.summary?.goals_against,points:r.summary?.points,adjustment:r.corrections??0}))};
 // 'official' is the existing stored-table category, not a claim of independent certification.
 // as_of records retrieval; the native endpoint supplies no source update timestamp.
 if(!standingsSnapshot(table,checkedAt))throw Error('provider_standings_incoherent');
 return table;
}
export function mapFootballResponse(path,response,checkedAt,options={}){
 const {data,meta={}}=response;const url=new URL(path,'https://footballdata.io');
 const match=/^\/matches\/(\d+)(?:\/(events|stats))?$/.exec(url.pathname);
 if(match){if(match[2]==='events')return nativeEvents(data,meta,match[1]);if(match[2]==='stats')return nativeStats(data,match[1]);identity(data,match[1]);return nativeMatch(data,options);}
 const table=/^\/seasons\/(\d+)\/standings$/.exec(url.pathname);if(table)return nativeStandings(data,checkedAt,table[1]);
 if(url.pathname==='/teams/193/matches'){
  const season=Number(url.searchParams.get('season_id'));if(!positive(season)||!Array.isArray(data?.matches))throw Error('provider_schedule_scope');
  const pagination=meta.pagination;if(!pagination||pagination.page!==Number(url.searchParams.get('page'))||!Number.isInteger(pagination.total_pages)||pagination.total_pages<1)throw Error('provider_schedule_pagination');
  if(data.matches.some(m=>m.season?.season_id!==season))throw Error('provider_schedule_season');
  return {matches:data.matches.map(m=>nativeMatch(m,options)),pagination};
 }
 if(url.pathname==='/leagues/15/seasons'){if(!league(data)||!Array.isArray(data.seasons))throw Error('provider_seasons');return data;}
 throw Error('Unsupported Matchday provider path');
}
