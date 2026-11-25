import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {youtubeId,reviewDraft,presenterProfile} from '../../scripts/reviews/domain.mjs';
process.env.LEEDSWIRE_MATCHDAY_MODE='demo';process.env.LEEDSWIRE_ISOLATED_TEST='1';process.env.LEEDSWIRE_MATCHDAY_LOCAL_DIR=await mkdtemp(join(tmpdir(),'leedswire-review-test-'));
const{localReviewDatabase}=await import('../../scripts/reviews/local-store.mjs');const db=await localReviewDatabase();
const rpc=async(op,p={})=>(await db.query('select public.leedswire_reviews($1,$2::jsonb) result',[op,JSON.stringify({source:'synthetic-matchday',actor:'isolated-test',...p})])).rows[0].result;
async function rollback(fn){await db.exec('begin');try{await fn();}finally{await db.exec('rollback');}}
const form={title:'An original review',description:'Owner-written description',script:'A finished owner-written script.',videoUrl:'https://www.youtube.com/shorts/AbCdEf_12-3',thumbnail:''};
test('YouTube watch, Shorts, embed and short URLs normalize to one safe ID',()=>{
 for(const u of ['https://www.youtube.com/watch?v=AbCdEf_12-3&autoplay=1','https://youtu.be/AbCdEf_12-3?t=10','https://m.youtube.com/shorts/AbCdEf_12-3','https://www.youtube.com/embed/AbCdEf_12-3'])assert.equal(youtubeId(u),'AbCdEf_12-3');
 for(const u of ['http://youtube.com/watch?v=AbCdEf_12-3','https://youtube.com.evil.test/watch?v=AbCdEf_12-3','https://youtube.com@evil.test/watch?v=AbCdEf_12-3','javascript:alert(1)','https://youtu.be/invalid','https://youtube.com:444/watch?v=AbCdEf_12-3','https://youtu.be/AbCdEf_12-3/more'])assert.equal(youtubeId(u),null);
});
test('input limits, plain text and allowlisted fields prevent executable content and forged approval fields',()=>{
 const draft=reviewDraft({...form,published:true,demoVideo:true,script:'<script>alert(1)</script>'});assert.equal(draft.videoId,'AbCdEf_12-3');assert.equal(draft.demoVideo,false);assert.equal(draft.published,undefined);assert.equal(draft.script,'<script>alert(1)</script>');
 assert.throws(()=>reviewDraft({...form,title:'a'}));assert.throws(()=>reviewDraft({...form,script:'x'.repeat(12001)}));assert.throws(()=>reviewDraft({...form,thumbnail:'javascript:alert(1)'}));assert.throws(()=>reviewDraft({...form,videoUrl:'https://other.test/file.mp4'}));
 assert.equal(reviewDraft({...form,videoUrl:''}).videoId,'');
});
test('presenter profile is bounded, configurable and cannot change the disclosure',()=>{
 assert.equal(presenterProfile({name:'Aussie fan',description:'Original fictional character',image:'/images/favicon.png',disclosure:false}).disclosure,undefined);
 assert.throws(()=>presenterProfile({name:'',description:'',image:''}));assert.throws(()=>presenterProfile({name:'Fan',description:'',image:'data:image/svg+xml,evil'}));
});
test('public archive excludes scripts and drafts, joins exact match facts and sorts by match date',async()=>{
 const p=await rpc('public');assert.deepEqual(p.reviews.map(r=>r.id),['900001','900002']);assert.ok(p.reviews.every(r=>r.content.script===undefined));assert.equal(p.reviews[0].match.score.home,2);assert.equal(p.reviews[0].match.events.find(e=>e.time.added===2).time.label,'90+2′');
 const a=await rpc('admin');assert.equal(a.matches.find(m=>m.id==='900003').published,false);assert.equal(a.matches.length,3);
});
test('draft creation, explicit approval, publication and unpublication retain a single review per fixture',()=>rollback(async()=>{
 const id='900003';await rpc('save',{id,version:1,matchRevision:1,draft:reviewDraft(form)});
 assert.equal((await rpc('public')).reviews.length,2);
 assert.equal((await rpc('publish',{id,version:2,matchRevision:1,approved:false})).status,400);
 assert.equal((await rpc('publish',{id,version:2,matchRevision:1,approved:true})).ok,true);
 assert.equal((await rpc('public')).reviews.length,3);
 await rpc('unpublish',{id,version:3});assert.equal((await rpc('public')).reviews.length,2);
 const row=(await rpc('admin')).matches.find(r=>r.id===id);assert.equal(row.draft.title,form.title);assert.equal(row.version,4);
}));
test('editing a published draft does not alter the live snapshot; explicit replacement is atomic',()=>rollback(async()=>{
 const before=(await rpc('public')).reviews[0];await rpc('save',{id:'900001',version:2,matchRevision:1,draft:reviewDraft(form)});
 assert.deepEqual((await rpc('public')).reviews[0].content,before.content);
 assert.equal((await rpc('admin')).matches[0].hasUnpublishedChanges,true);
 await rpc('publish',{id:'900001',version:3,matchRevision:1,approved:true});const after=await rpc('public');assert.equal(after.reviews.length,2);assert.equal(after.reviews[0].content.title,form.title);
 assert.equal((await db.query('select count(*)::int n from football.match_reviews')).rows[0].n,3);
}));
test('stale versions cannot overwrite drafts or duplicate a concurrent first save',()=>rollback(async()=>{
 await db.query("delete from football.match_reviews where fixture_id=(select fixture_id from football.matchday_documents where external_id='900003')");
 const empty=(await rpc('admin')).matches.find(r=>r.id==='900003');assert.equal(empty.version,0);assert.equal(empty.draft,null);
 const req={id:'900003',version:0,matchRevision:1,draft:reviewDraft(form)};const results=await Promise.all([rpc('save',req),rpc('save',req)]);assert.equal(results.filter(r=>r.ok).length,1);assert.equal(results.filter(r=>r.status===409).length,1);
 assert.equal((await rpc('admin')).matches.find(r=>r.id==='900003').draft.title,form.title);
 assert.equal((await rpc('save',{...req,id:'900004',version:0})).status,400);
 assert.equal((await rpc('save',{...req,id:'999999',version:0})).status,400);
}));
test('missing video or script and unconfirmed match facts block publication',()=>rollback(async()=>{
 await rpc('save',{id:'900003',version:1,matchRevision:1,draft:reviewDraft({...form,videoUrl:'',script:''})});assert.equal((await rpc('publish',{id:'900003',version:2,matchRevision:1,approved:true})).status,400);
 await db.query("update football.matchday_documents set confirmations=1 where external_id='900001'");assert.equal((await rpc('publish',{id:'900001',version:2,matchRevision:1,approved:true})).status,409);assert.equal((await rpc('public')).reviews.length,1);
}));
test('corrections flag and withhold a review until the current facts are explicitly saved and approved',()=>rollback(async()=>{
 await db.query("update football.matchday_documents set revision=revision+1,summary=null,confirmations=1 where external_id='900001'");
 assert.equal((await rpc('public')).reviews.length,1);assert.equal((await rpc('admin')).matches[0].needsReview,true);
 assert.equal((await rpc('publish',{id:'900001',version:2,matchRevision:1,approved:true})).status,409);
 await db.query("update football.matchday_documents set confirmations=2,summary=jsonb_build_object('schemaVersion',1,'matchId',external_id,'revision',revision,'readyForReview',true) where external_id='900001'");
 assert.equal((await rpc('publish',{id:'900001',version:2,matchRevision:2,approved:true})).status,409);
 await rpc('save',{id:'900001',version:2,matchRevision:2,draft:reviewDraft(form)});await rpc('publish',{id:'900001',version:3,matchRevision:2,approved:true});assert.equal((await rpc('public')).reviews.length,2);assert.equal((await rpc('admin')).matches[0].needsReview,false);
}));
test('permission withdrawal and source isolation fail closed while unpublication remains possible',()=>rollback(async()=>{
 assert.equal((await rpc('public',{source:'footballdata-io'})).reviews.length,0);
 await db.query("update football.licences set retain_data=false where id='matchday-test'");assert.equal((await rpc('public')).reviews.length,0);
 assert.equal((await rpc('publish',{id:'900001',version:2,matchRevision:1,approved:true})).status,409);
 assert.equal((await rpc('unpublish',{id:'900001',version:2})).ok,true);
}));
test('presenter updates use optimistic versions and preserve original identity fields',()=>rollback(async()=>{
 const profile=presenterProfile({name:'Demo presenter',description:'Fictional Aussie football fan',image:'/images/favicon.png'});assert.equal((await rpc('presenter',{version:0,profile})).ok,true);assert.deepEqual((await rpc('public')).presenter,profile);assert.equal((await rpc('presenter',{version:0,profile})).status,409);
}));
test('anonymous and authenticated database roles cannot access review storage or execute the service RPC',async()=>{
 for(const role of ['anon','authenticated'])for(const sql of ['select * from football.match_reviews','select * from football.review_presenters','select * from football.review_matches',"select public.leedswire_reviews('public','{}')"]){
  await db.exec('begin');try{await db.exec(`set local role ${role}`);await assert.rejects(()=>db.query(sql),e=>e.code==='42501');}finally{await db.exec('rollback');}
 }
});
test('local database recovery retains published snapshots, private scripts and presenter settings',async()=>{
 await rpc('presenter',{version:0,profile:{name:'Recovery demo',description:'Fictional test profile',image:''}});
 const before=await rpc('admin'),snapshot=await db.dumpDataDir('gzip'),restored=new PGlite({loadDataDir:snapshot,extensions:{pgcrypto}});
 try{await restored.exec("set timezone='UTC'");const after=(await restored.query("select public.leedswire_reviews('admin',$1::jsonb) result",[JSON.stringify({source:'synthetic-matchday'})])).rows[0].result;assert.deepEqual(after,before);assert.equal(after.matches.length,3);assert.ok(after.matches[0].draft.script);assert.equal(after.presenter.name,'Recovery demo');}finally{await restored.close();}
});
test.after(async()=>db.close());
