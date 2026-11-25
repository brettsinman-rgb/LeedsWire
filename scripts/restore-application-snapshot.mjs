// LOCAL ONLY: imports private JSON into embedded PostgreSQL; no network capability.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { localDatabase } from '../tests/helpers/local-database.mjs';
const input=process.argv[2];
if (!input) throw new Error('Usage: node scripts/restore-application-snapshot.mjs PRIVATE_EXPORT_PATH');
const parsed=JSON.parse(await readFile(input,'utf8'));
const data=parsed.rows[0].recovery;
const db=await localDatabase(9);
const tables=['ad_settings','ad_settings_audit','ad_creatives','ad_creative_audit','article_rating_articles','article_ratings','article_rating_aggregates','push_subscriptions','push_notification_events','push_daily_brief_status','push_full_time_status'];
await db.exec('begin; set session_replication_role=replica');
for (const table of tables) {
  await db.exec(`delete from public.${table}`);
  await db.query(`insert into public.${table} select * from jsonb_populate_recordset(null::public.${table},$1)`,[JSON.stringify(data.tables[table])]);
  const restored=(await db.query(`select to_jsonb(t) as row from public.${table} t`)).rows.map(r=>r.row);
  const canonical=value=>Array.isArray(value) ? value.map(canonical) : value && typeof value==='object' ? Object.fromEntries(Object.entries(value).sort().map(([k,v])=>[k,canonical(v)])) : value;
  const sorted=rows=>rows.map(r=>JSON.stringify(canonical(r))).sort();
  assert.ok(JSON.stringify(sorted(restored)) === JSON.stringify(sorted(data.tables[table])),`${table}: restored contents differ (private values withheld)`);
}
await db.exec('set session_replication_role=origin; commit');
const report={status:'PASS',sourceCapturedAt:data.captured_at,restoredAt:new Date().toISOString(),engine:(await db.query('select version() as version')).rows[0].version,tables:Object.fromEntries(tables.map(t=>[t,{rows:data.tables[t].length,contentComparison:'PASS'}])),limitations:'Application logical restore only; managed Auth, roles, extensions and physical Supabase recovery not exercised.'};
for (const name of ['010_restrict_application_permissions.sql','011_admin_sessions_and_request_limits.sql','012_bind_push_subscription_keys.sql']) await db.exec(await readFile(`supabase/migrations/${name}`,'utf8'));
report.candidateMigrationsOnRestoredData='PASS';
await writeFile('docs/phase-2d-evidence/application-restore.json',JSON.stringify(report,null,2)+'\n');
console.log('Application restore and candidate migrations: PASS (11 tables; exact JSON comparison; private values withheld)');
await db.close();
