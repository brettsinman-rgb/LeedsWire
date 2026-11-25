import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { timestamp } from './domain.mjs';
const canonical = value => Array.isArray(value) ? value.map(canonical)
  : value && typeof value==='object' ? Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])) : value;
export const hash = value => createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');

// Transport and durable quota reservation are injected. No default network client.
// No credentials are accepted, read or logged by this local reference worker.
export async function requestWithBudget({ enabled = false, reserve, request, sleep = delay, now = () => Date.now() }) {
  if (!enabled) return {status:'disabled',attempts:0};
  for (let attempt=1; attempt<=3; attempt++) {
    if (!await reserve()) return {status:'quota_blocked',attempts:attempt-1};
    let response;
    try { response = await request({signal:AbortSignal.timeout(8000),redirect:'error'}); }
    catch { response = {status:503}; } // Never persist provider error bodies or secrets.
    if (response.status>=200 && response.status<300) return {status:'received',attempts:attempt,data:response.data};
    if (![429,502,503,504].includes(response.status)) return {status:`http_${response.status}`,attempts:attempt};
    let wait = 1000 * 2**(attempt-1);
    if (response.status===429) {
      const retry = response.retryAfter;
      // A monthly quota error, missing reset or long wait requires a later job, not a loop.
      if (response.quotaExhausted || retry == null) return {status:'rate_limited',attempts:attempt};
      wait = /^\d+$/.test(String(retry)) ? Number(retry)*1000 : Date.parse(retry)-now();
      if (!Number.isFinite(wait) || wait<0 || wait>10000) return {status:'rate_limited',attempts:attempt};
    }
    if (attempt<3) await sleep(wait);
  }
  return {status:'retry_exhausted',attempts:3};
}

export async function observation(db, {source, licence, dataset, key, payload, fetchedAt,
  updatedAt=null, verification='observed', method=null, references=[]}) {
  const digest = hash(payload);
  const existing = await db.query(`select id from football.observations where source_id=$1 and dataset=$2 and source_record_key=$3 and payload_hash=$4`,[source,dataset,key,digest]);
  if (existing.rows.length) return existing.rows[0].id;
  return (await db.query(`insert into football.observations(source_id,licence_id,dataset,source_record_key,payload_hash,fetched_at,source_updated_at,verification,verification_method,reference_urls)
    values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,[source,licence,dataset,key,digest,timestamp(fetchedAt),updatedAt?timestamp(updatedAt):null,verification,method,references])).rows[0].id;
}

async function mapped(db, source, kind, externalId) {
  if (!['club','competition','season'].includes(kind)) throw Error('Unsupported mapping');
  const rows = (await db.query(`select ${kind}_id as id from football.external_ids where source_id=$1 and entity_kind=$2 and external_id=$3`,[source,kind,externalId])).rows;
  if (rows.length!==1) throw Error(`Unmapped ${kind}`);
  return rows[0].id;
}

// Caller supplies a database transaction interface (PGlite in this phase), a validated
// canonical record and explicit evidence. No Supabase/production connection is provided.
export async function applyFixture(db, match, evidence) {
  timestamp(evidence.fetchedAt);
  if (evidence.updatedAt) timestamp(evidence.updatedAt);
  return db.transaction(async tx => {
    const licence = (await tx.query(`select * from football.licences where id=$1 and source_id=$2`,[evidence.licence,evidence.source])).rows[0];
    if (!licence || !['permitted','test_only'].includes(licence.state) || !licence.retain_data
      || !['all','matches'].includes(licence.dataset_scope)
      || (licence.expires_at && new Date(licence.expires_at)<=new Date())
      || (licence.state==='test_only') !== (evidence.verification==='synthetic')) throw Error('Data retention permission required');
    const season = await mapped(tx,evidence.source,'season',match.seasonExternalId);
    const competition = await mapped(tx,evidence.source,'competition',match.competitionExternalId);
    const home = await mapped(tx,evidence.source,'club',match.homeExternalId);
    const away = await mapped(tx,evidence.source,'club',match.awayExternalId);
    if (!(await tx.query('select 1 from football.seasons where id=$1 and competition_id=$2',[season,competition])).rows.length) throw Error('Season competition mismatch');
    const previous = (await tx.query(`select f.*,o.source_id,o.source_updated_at,o.fetched_at,o.payload_hash
      from football.external_ids e join football.fixtures f on f.id=e.fixture_id
      join football.observations o on o.id=f.observation_id
      where e.source_id=$1 and e.entity_kind='fixture' and e.external_id=$2 for update of f`,[evidence.source,match.externalId])).rows[0];
    if (previous && (previous.season_id!==season || previous.home_club_id!==home || previous.away_club_id!==away)) throw Error('Fixture identity conflict');
    if (previous && previous.source_id!==evidence.source) throw Error('Cross-provider correction requires editorial reconciliation');
    if (!previous && (await tx.query(`select 1 from football.fixtures f join football.observations o on o.id=f.observation_id
      where f.season_id=$1 and f.home_club_id=$2 and f.away_club_id=$3 and o.source_id<>$4 limit 1`,[season,home,away,evidence.source])).rows.length) {
      throw Error('Potential cross-provider duplicate requires editorial reconciliation');
    }
    if (previous) {
      if (previous.source_updated_at && !evidence.updatedAt) throw Error('Missing source revision timestamp');
      const incoming = Date.parse(evidence.updatedAt || evidence.fetchedAt);
      const stored = new Date(previous.source_updated_at || previous.fetched_at).getTime();
      if (incoming < stored) return {status:'stale',id:previous.id};
      if (previous.payload_hash===hash(match)) return {status:'unchanged',id:previous.id};
      if (incoming===stored) throw Error('Conflicting payload at the same source revision');
      if (['finished','awarded'].includes(previous.status) && !['finished','awarded'].includes(match.status)) throw Error('Finality reversal requires editorial reconciliation');
    }
    const obs = await observation(tx,{...evidence,dataset:'matches',key:match.externalId,payload:match});
    const values = [season,home,away,match.kickoffAt,match.kickoffPrecision,match.status,match.homeGoals,match.awayGoals,obs];
    const id = previous ? (await tx.query(`update football.fixtures set kickoff_at=coalesce($4,kickoff_at),kickoff_precision=case when $4 is null then kickoff_precision else $5 end,status=$6,
      current_home_goals=coalesce($7,current_home_goals),current_away_goals=coalesce($8,current_away_goals),observation_id=$9,updated_at=now()
      where id=$10 and season_id=$1 and home_club_id=$2 and away_club_id=$3 returning id`,[...values,previous.id])).rows[0].id
      : (await tx.query(`insert into football.fixtures(season_id,home_club_id,away_club_id,kickoff_at,kickoff_precision,status,current_home_goals,current_away_goals,observation_id)
        values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,values)).rows[0].id;
    if (!previous) await tx.query(`insert into football.external_ids(source_id,entity_kind,external_id,fixture_id) values($1,'fixture',$2,$3)`,[evidence.source,match.externalId,id]);
    if (['finished','awarded'].includes(match.status)) {
      await tx.query(`insert into football.results(fixture_id,home_goals,away_goals,score_scope,regulation_home,regulation_away,shootout_home,shootout_away,observation_id)
        values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(fixture_id) do update set
        home_goals=excluded.home_goals,away_goals=excluded.away_goals,score_scope=excluded.score_scope,
        regulation_home=excluded.regulation_home,regulation_away=excluded.regulation_away,
        shootout_home=excluded.shootout_home,shootout_away=excluded.shootout_away,observation_id=excluded.observation_id`,
        [id,match.homeGoals,match.awayGoals,match.scoreScope,match.regulationHome??null,match.regulationAway??null,match.shootoutHome??null,match.shootoutAway??null,obs]);
    }
    return {status:previous?'corrected':'created',id};
  });
}
