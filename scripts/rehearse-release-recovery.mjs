// Offline only. Explicit private input, disposable PostgreSQL, no hosted connection.
import assert from 'node:assert/strict';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {localDatabase} from '../tests/helpers/local-database.mjs';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
const [snapshotPath,metadataPath,reportPath]=process.argv.slice(2);
if(!snapshotPath||!metadataPath||!reportPath)throw Error('Supply PRIVATE_SNAPSHOT PRIVATE_READINESS REPORT');
const data=JSON.parse(await readFile(snapshotPath,'utf8')).rows[0].recovery;
const live=JSON.parse(await readFile(metadataPath,'utf8')).rows[0].readiness;
const names=['ad_settings','ad_settings_audit','ad_creatives','ad_creative_audit','article_rating_articles','article_ratings','article_rating_aggregates','push_subscriptions','push_notification_events','push_daily_brief_status','push_full_time_status'];
assert.deepEqual(Object.keys(data.tables).sort(),[...names].sort());
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort().map(([k,x])=>[k,canonical(x)])):v;
const digest=rows=>createHash('sha256').update(rows.map(r=>JSON.stringify(canonical(r))).sort().join('\n')).digest('hex');
const db=await localDatabase(9),results={capturedAt:data.captured_at,rehearsedAt:new Date().toISOString(),productionPostgres:live.server_version,tables:{},migrations:[]};
const readRows=async(client,t)=>(await client.query(`select to_jsonb(t) r from public.${t} t`)).rows.map(x=>x.r);
const columns=(await db.query("select table_name, column_name, udt_name, is_nullable,column_default from information_schema.columns where table_schema='public' order by table_name,ordinal_position")).rows;
try{
 for(const t of names){
  const expected=live.columns.filter(c=>c.table===t).map(c=>({name:c.column,type:c.udt,nullable:c.nullable,default:c.default}));
  const actual=columns.filter(c=>c.table_name===t).map(c=>({name:c.column_name,type:c.udt_name,nullable:c.is_nullable,default:c.column_default}));
  assert.deepEqual(actual,expected,`${t}: live column/default drift; stop rehearsal`);
 }
 results.liveColumnCompatibility='PASS: all 11 application tables, types, nullability and defaults';
 const constraints=(await db.query("select c.conrelid::regclass::text as table,c.conname as name,pg_get_constraintdef(c.oid) as definition from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public' order by c.conrelid::regclass::text,c.conname")).rows;
 const indexes=(await db.query("select tablename as table,indexname as name,indexdef as definition from pg_indexes where schemaname='public' order by tablename,indexname")).rows;
 assert.deepEqual(constraints,live.constraints,'Production constraint drift');assert.deepEqual(indexes,live.indexes,'Production index drift');results.liveConstraintsAndIndexes='PASS: exact definitions match the local base';
 await db.exec('begin; set session_replication_role=replica');
 for(const t of names){await db.exec(`delete from public.${t}`);await db.query(`insert into public.${t} select * from jsonb_populate_recordset(null::public.${t},$1)`,[JSON.stringify(data.tables[t])]);assert.equal(digest(await readRows(db,t)),digest(data.tables[t]),t);}
 await db.exec('set session_replication_role=origin; commit');
 // Revalidate actual imported records with FK enforcement, not only replica-mode loading.
 for(const t of names){const checks=(await db.query("select conname,pg_get_constraintdef(oid) def from pg_constraint where conrelid=$1::regclass and contype='f'",['public.'+t])).rows;for(const c of checks){await db.exec(`alter table public.${t} drop constraint "${c.conname}"`);await db.exec(`alter table public.${t} add constraint "${c.conname}" ${c.def}`);}}
 results.foreignKeys='PASS: restored production rows revalidated';
 const first=await readFile('supabase/migrations/010_restrict_application_permissions.sql','utf8');
 await assert.rejects(db.exec(first.replace(/commit;\s*$/,'select 1/0; commit;')));await db.exec('rollback');
 assert.equal((await db.query("select relrowsecurity r from pg_class where oid='public.ad_settings'::regclass")).rows[0].r,false);
 results.failedMigrationRollback='PASS: injected failure before migration 010 commit restored pre-migration RLS';
 for(const n of (await readdir('supabase/migrations')).sort().filter(n=>Number(n.slice(0,3))>=10&&Number(n.slice(0,3))<=18)){
  const sql=await readFile('supabase/migrations/'+n,'utf8');await db.exec(sql);results.migrations.push({file:n,sha256:createHash('sha256').update(sql).digest('hex'),result:'PASS'});
 }
 for(const t of names){assert.equal(digest(await readRows(db,t)),digest(data.tables[t]),t);results.tables[t]={rows:data.tables[t].length,contentsUnchanged:'PASS'};}
 await db.exec('set role service_role');for(const t of names)assert.equal((await db.query(`select count(*) n from public.${t}`)).rows[0].n,data.tables[t].length);await db.exec('reset role');
 for(const role of ['anon','authenticated']){await db.exec(`set role ${role}`);for(const t of names)await assert.rejects(db.query(`select 1 from public.${t} limit 1`),e=>e.code==='42501');await db.exec('reset role');}
 results.roles='PASS: service reads preserved; anon/authenticated table reads denied';
 const empty=(await db.query("select public.leedswire_reviews('public','{\"source\":\"footballdata-io\"}') r")).rows[0].r;assert.deepEqual(empty.reviews,[]);results.reviewEmptyState='PASS: no demo or published review seeded';
 assert.equal((await db.query("select count(*) n from football.sources")).rows[0].n,0);assert.equal((await db.query("select count(*) n from public.leedswire_admins")).rows[0].n,0);results.noActivation='PASS: no provider permissions, quota, administrator or synthetic football seed created';
 const dump=await db.dumpDataDir('gzip');const restored=new PGlite({loadDataDir:dump,extensions:{pgcrypto}});
 try{await restored.exec("set timezone='UTC'");for(const t of names)assert.equal(digest(await readRows(restored,t)),digest(data.tables[t]),t);results.postMigrationRestore='PASS: complete local database archive reopened and all original rows compared';}finally{await restored.close();}
 results.limitations='Application logical restore in PostgreSQL 17; managed Auth/Storage boundaries are local stubs. Not a Supabase physical restore or hosted cutover.';
 await writeFile(reportPath,JSON.stringify(results,null,2)+'\n');console.log('PASS: live columns, exact data restore, migrations 010–018, failed-transaction rollback, service access, public denial and second restore.');
}finally{await db.close();}
