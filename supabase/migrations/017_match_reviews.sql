-- Phase 6 local candidate. Do not apply to production without separate release approval.
begin;
create table football.match_reviews (
 fixture_id uuid primary key references football.matchday_documents(fixture_id),
 draft jsonb not null, draft_match_revision integer not null,
 published jsonb, published_match_revision integer, published_at timestamptz,
 version integer not null default 1, updated_at timestamptz not null default now(), updated_by text not null,
 check(jsonb_typeof(draft)='object'), check(version>0),
 check((published is null)=(published_match_revision is null))
);
create table football.review_presenters (
 source_id text primary key references football.sources,
 profile jsonb not null, version integer not null default 1,
 updated_at timestamptz not null default now(), updated_by text not null
);
alter table football.match_reviews enable row level security;
alter table football.review_presenters enable row level security;
revoke all on football.match_reviews,football.review_presenters from public,anon,authenticated,service_role;
-- Reuse the existing observation/licence boundary. No synthetic data can enter provider output.
create view football.review_matches as
 select d.*, (d.confirmations>=2 and d.last_error is null and d.document->>'status'='finished'
  and d.summary->>'schemaVersion'='1' and d.summary->>'matchId'=d.external_id
  and d.summary->>'revision'=d.revision::text and d.summary->>'readyForReview'='true') as ready
 from football.matchday_documents d join football.fixtures f on f.id=d.fixture_id
 join football.observations o on o.id=f.observation_id join football.licences l on l.id=o.licence_id
 where l.retain_data and (l.expires_at is null or l.expires_at>now())
 and ((d.source_id='synthetic-matchday' and l.state='test_only') or (d.source_id<>'synthetic-matchday' and l.state='permitted' and l.commercial_display));
revoke all on football.review_matches from public,anon,authenticated,service_role;
create function public.leedswire_reviews(input_operation text,input_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=football,pg_temp as $$
declare p jsonb=input_payload; op text=input_operation; s text=p->>'source'; d football.matchday_documents;
 r football.match_reviews; v integer; data jsonb; profile jsonb; rows jsonb; matches jsonb; ready boolean;
begin
 if s not in ('synthetic-matchday','footballdata-io') or s is null then raise exception 'Unsupported source'; end if;
 select rp.profile,rp.version into profile,v from football.review_presenters rp where source_id=s;
 profile=coalesce(profile,'{"name":"The LeedsWire presenter","image":"","description":"A fictional Australian Leeds fan. A bit of cheek, a lot of Leeds."}'::jsonb);
 if op in ('public','admin') then
  if op='public' then
   select coalesce(jsonb_agg(item order by kickoff desc,id),'[]') into rows from (
    select md.external_id id,md.document->>'kickoff' kickoff,
     jsonb_build_object('id',md.external_id,'content',rev.published,'match',md.document,'publishedAt',rev.published_at) item
    from football.match_reviews rev join football.review_matches md using(fixture_id)
    where md.source_id=s and rev.published is not null and md.ready and rev.published_match_revision=md.revision
    order by md.document->>'kickoff' desc,md.external_id limit 200) x;
   return jsonb_build_object('presenter',profile,'reviews',rows);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',md.external_id,'match',md.document,'summary',md.summary,'revision',md.revision,'ready',coalesce(md.ready,false),
   'draft',rev.draft,'version',coalesce(rev.version,0),'published',rev.published is not null,'publishedAt',rev.published_at,
   'needsReview',rev.fixture_id is not null and (rev.draft_match_revision<>md.revision or (rev.published is not null and (rev.published_match_revision<>md.revision or not coalesce(md.ready,false)))),
   'hasUnpublishedChanges',rev.published is not null and (rev.draft-'script') is distinct from rev.published)
   order by md.document->>'kickoff' desc),'[]') into matches
   from (select * from football.review_matches where source_id=s and document->>'status' in ('finished','awarded') order by document->>'kickoff' desc limit 200) md
   left join football.match_reviews rev using(fixture_id);
  return jsonb_build_object('presenter',profile,'presenterVersion',coalesce(v,0),'matches',matches);
 end if;
 if coalesce(p->>'actor','')='' then raise exception 'Actor required'; end if;
 if op='presenter' then
  perform pg_advisory_xact_lock(hashtextextended('presenter:'||s,0));
  select version into v from football.review_presenters where source_id=s;
  if coalesce(v,0)<>coalesce((p->>'version')::int,-1) then return '{"error":"Presenter changed in another session. Reload before saving.","status":409}'; end if;
  if jsonb_typeof(p->'profile')<>'object' or length(p#>>'{profile,name}') not between 1 and 80 or length(p#>>'{profile,description}')>600 then raise exception 'Invalid profile'; end if;
  insert into football.review_presenters(source_id,profile,updated_by) values(s,p->'profile',p->>'actor')
  on conflict(source_id) do update set profile=excluded.profile,version=review_presenters.version+1,updated_at=now(),updated_by=excluded.updated_by;
  return '{"ok":true}';
 end if;
 if op not in ('save','publish','unpublish') then raise exception 'Unknown review operation'; end if;
 perform pg_advisory_xact_lock(hashtextextended('review:'||s||':'||(p->>'id'),0));
 select * into d from football.matchday_documents where source_id=s and external_id=p->>'id' for share;
 if d.fixture_id is null or d.document->>'status' not in ('finished','awarded') then return '{"error":"Choose an existing completed match.","status":400}'; end if;
 select * into r from football.match_reviews where fixture_id=d.fixture_id for update;
 if coalesce(r.version,0)<>coalesce((p->>'version')::int,-1) then return '{"error":"Review changed in another session. Reload before saving.","status":409}'; end if;
 -- Unpublishing remains possible even if a source permission has been withdrawn.
 if op='unpublish' then
  update football.match_reviews set published=null,published_match_revision=null,version=version+1,updated_at=now(),updated_by=p->>'actor' where fixture_id=d.fixture_id;
  return '{"ok":true}';
 end if;
 if not exists(select 1 from football.review_matches where fixture_id=d.fixture_id) then return '{"error":"Match data permissions unavailable.","status":409}'; end if;
 if d.revision<>coalesce((p->>'matchRevision')::int,-1) then return '{"error":"Match facts changed. Reload and review the corrected facts.","status":409}'; end if;
 if op='save' then
  data=p->'draft';
  if jsonb_typeof(data)<>'object' or length(coalesce(data->>'title','')) not between 3 and 140
   or length(coalesce(data->>'script',''))>12000 or length(coalesce(data->>'description',''))>2000
   or (coalesce(data->>'videoId','')<>'' and (data->>'videoId') !~ '^[a-zA-Z0-9_-]{11}$') then raise exception 'Invalid review'; end if;
  insert into football.match_reviews(fixture_id,draft,draft_match_revision,updated_by) values(d.fixture_id,data,d.revision,p->>'actor')
  on conflict(fixture_id) do update set draft=excluded.draft,draft_match_revision=excluded.draft_match_revision,version=match_reviews.version+1,updated_at=now(),updated_by=excluded.updated_by;
 elsif op='publish' then
  select rm.ready into ready from football.review_matches rm where fixture_id=d.fixture_id;
  if not coalesce(ready,false) or r.draft_match_revision is distinct from d.revision then return '{"error":"Confirmed current match facts are required before publishing.","status":409}'; end if;
  if p->>'approved' is distinct from 'true' or coalesce(r.draft->>'videoId','') !~ '^[a-zA-Z0-9_-]{11}$' or length(coalesce(r.draft->>'script',''))=0 then return '{"error":"Save the script and video, then approve this review before publishing.","status":400}'; end if;
  update football.match_reviews set published=draft-'script',published_match_revision=d.revision,published_at=coalesce(published_at,now()),version=version+1,updated_at=now(),updated_by=p->>'actor' where fixture_id=d.fixture_id;
 end if;
 return '{"ok":true}';
end $$;
revoke all on function public.leedswire_reviews(text,jsonb) from public,anon,authenticated;
grant execute on function public.leedswire_reviews(text,jsonb) to service_role;
commit;
