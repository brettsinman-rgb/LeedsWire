import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {persistMatch} from '../../scripts/matchday/worker.mjs';
export async function testDatabase(){
 process.env.LEEDSWIRE_MATCHDAY_MODE='demo';process.env.LEEDSWIRE_ISOLATED_TEST='1';process.env.LEEDSWIRE_MATCHDAY_LOCAL_DIR=await mkdtemp(join(tmpdir(),'leedswire-predictor-test-'));
 return(await import('../../scripts/predictor/local-store.mjs')).localPredictorDatabase();
}
export const visitor=(n=1)=>n.toString(16).padStart(64,'0');
export function helpers(db){
 const rpc=async(op,p={})=>(await db.query('select public.leedswire_predictor($1,$2::jsonb) result',[op,JSON.stringify({source:'synthetic-matchday',visitor:visitor(),...p})])).rows[0].result;
 const matchday=async(op,p)=>(await db.query('select public.leedswire_matchday($1,$2::jsonb) result',[op,JSON.stringify(p)])).rows[0].result;
 async function create(id,kickoff,extra={}){
  const base=structuredClone((await db.query("select document from football.matchday_documents where external_id='900004'")).rows[0].document);
  const match={...base,id:String(id),kickoff,status:'scheduled',score:null,finishedAt:null,events:[],stats:[],warnings:[],goalsAgree:false,...extra};
  await persistMatch(matchday,match,{source:'synthetic-matchday',checkedAt:new Date().toISOString()});
  return(await db.query('select fixture_id from football.matchday_documents where external_id=$1',[String(id)])).rows[0].fixture_id;
 }
 const sync=async(f,at)=>db.query('select football.predictor_sync($1,$2::timestamptz)',[f,at]);
 async function submit(f,at,home=2,away=1,v=visitor(),version=0,deadline){
  const d=(await db.query('select external_id,document from football.matchday_documents where fixture_id=$1',[f])).rows[0];
  return(await db.query('select football.predictor_submit($1,$2,$3,$4,$5,$6,$7::timestamptz,$8::timestamptz) result',['synthetic-matchday',v,d.external_id,home,away,version,deadline??d.document.kickoff,at])).rows[0].result;
 }
 async function update(f,patch,columns={}){
  const d=(await db.query('select document from football.matchday_documents where fixture_id=$1',[f])).rows[0].document;
  await db.query('update football.matchday_documents set document=$2::jsonb,revision=revision+1,confirmations=$3,last_error=$4,checked_at=clock_timestamp() where fixture_id=$1',[f,JSON.stringify({...d,...patch}),columns.confirmations??2,columns.error??null]);
 }
 const finish=async(f,at,h=2,a=1,confirmed=true)=>{await update(f,{status:'finished',score:{home:h,away:a,scope:'regular_time',regulation:null,penalties:null},finishedAt:at,coverage:{events:'missing',lineups:'missing',statistics:'missing'},goalsAgree:false,warnings:[]},{confirmations:confirmed?2:1});await sync(f,at);};
 const predictions=async(f)=>(await db.query('select home,away,points,result_revision,version from football.predictions where fixture_id=$1 order by supporter_id',[f])).rows;
 const state=async(f)=>(await db.query('select * from football.predictor_matches where fixture_id=$1',[f])).rows[0];
 async function rollback(fn){await db.exec('begin');try{await fn();}finally{await db.exec('rollback');}}
 return{rpc,create,sync,submit,update,finish,predictions,state,rollback};
}
