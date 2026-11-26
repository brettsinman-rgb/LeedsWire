import 'server-only';
import { matchdayMode,matchdayRpc } from './store';
import {getFullTimeFixtureList} from '../fixtures';
import {mapFootballResponse} from '../../../scripts/matchday/footballdata.mjs';
import { footballDataRequest } from '../footballDataIo';
import { runMatchday } from '../../../scripts/matchday/worker.mjs';
import { standingsSnapshot } from '../../../scripts/matchday/domain.mjs';
import type { Matchday,MatchRow,Table } from './types';
export async function matchdayData():Promise<Matchday>{
 const mode=matchdayMode();
 if(mode==='disabled')return {mode,serverNow:new Date().toISOString(),matches:[],table:null,unavailable:true};
 const data=await matchdayRpc<{matches:MatchRow[];table:unknown}>('read',{source:mode==='demo'?'synthetic-matchday':'footballdata-io'});
 const now=new Date();
 const matches=data.matches.map(row=>({...row,stale:now.getTime()-Date.parse(row.checkedAt)>(['live','half_time'].includes(row.match.status)?30*60000:24*3600000)}));
 const table=standingsSnapshot(data.table,now.toISOString()) as Table|null;
 return {mode,serverNow:now.toISOString(),matches,table};
}
export async function updateMatchday(){
 if(matchdayMode()!=='provider')return {status:'disabled',requests:0};
 const officialFixtures=await getFullTimeFixtureList();
 return runMatchday({rpc:matchdayRpc,get:async(path:string)=>mapFootballResponse(path,await footballDataRequest(path,true),new Date().toISOString(),{officialFixtures})});
}
