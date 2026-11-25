import type { MatchRow } from './types';
export function kickoffLabel(kickoff:string|null,precision:string,timeZone?:string){
 if(!kickoff||precision==='unknown')return 'Date and time to be confirmed';
 if(precision==='date_only')return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(kickoff))+' · Time TBC';
 return new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone,timeZoneName:'short'}).format(new Date(kickoff));
}
export function countdown(kickoff:string|null,now:number){
 if(!kickoff)return 'Kickoff to be confirmed';const delta=Date.parse(kickoff)-now;
 if(delta<=0)return 'Awaiting match update';
 const seconds=Math.floor(delta/1000),days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600),minutes=Math.floor(seconds%3600/60);
 return `${days?days+'d ':''}${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
}
export function statusLabel(row:MatchRow){
 if(row.issue)return 'Data under review';
 const m=row.match;
 if(row.stale&&['live','half_time'].includes(m.status))return 'Update delayed';
 if(m.status==='finished')return row.confirmed?'Full time':'Result awaiting confirmation';
 return ({scheduled:'Upcoming',live:'In play',half_time:'Half-time',postponed:'Postponed',abandoned:'Abandoned',suspended:'Suspended',cancelled:'Cancelled',awarded:'Awarded result'} as Record<string,string>)[m.status]||'Status unavailable';
}
