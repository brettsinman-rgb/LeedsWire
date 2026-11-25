-- Phase 7 LOCAL candidate. Requires separately approved production activation.
begin;
create table football.predictor_guests (
 id uuid primary key default gen_random_uuid(), guest_hash text not null unique check(guest_hash ~ '^[a-f0-9]{64}$'),
 account_id uuid references auth.users(id), created_at timestamptz not null default now()
);
create table football.predictor_matches (
 fixture_id uuid primary key references football.matchday_documents(fixture_id),
 deadline timestamptz, locked_at timestamptz, state text not null,
 result_home integer, result_away integer, result_revision integer,
 source_revision integer not null, issue text, signature text not null,
 settled_at timestamptz, updated_at timestamptz not null default now(), reconciliations integer not null default 0
);
create table football.predictions (
 supporter_id uuid references football.predictor_guests(id), fixture_id uuid references football.predictor_matches(fixture_id),
 home integer not null check(home between 0 and 20), away integer not null check(away between 0 and 20),
 points integer check(points in (0,1,3)), result_revision integer,
 version integer not null default 1, created_at timestamptz not null, updated_at timestamptz not null,
 primary key(supporter_id,fixture_id)
);
create index predictions_fixture on football.predictions(fixture_id);
create table football.predictor_runs (
 id bigint generated always as identity primary key, source_id text not null, fixture_id uuid references football.matchday_documents(fixture_id),
 action text not null, revision integer, details text, actor text, created_at timestamptz not null default now()
);
alter table football.predictor_guests enable row level security;
alter table football.predictor_matches enable row level security;
alter table football.predictions enable row level security;
alter table football.predictor_runs enable row level security;
revoke all on football.predictor_guests,football.predictor_matches,football.predictions,football.predictor_runs from public,anon,authenticated,service_role;
revoke all on sequence football.predictor_runs_id_seq from public,anon,authenticated,service_role;

create function football.predictor_eligible(m jsonb) returns boolean language sql immutable as $$
 select coalesce(m#>>'{competition,id}'='15' and m#>>'{competition,format}'='league' and m->>'competitive'='true'
 and (m#>>'{home,id}'='193' or m#>>'{away,id}'='193'),false);
$$;
create function football.predictor_permitted(f uuid) returns boolean language sql stable set search_path=football,pg_temp as $$
 select coalesce(bool_or(l.retain_data and (l.expires_at is null or l.expires_at>now())
 and ((o.source_id='synthetic-matchday' and l.state='test_only') or (o.source_id='footballdata-io' and l.state='permitted' and l.commercial_display))),false)
 from football.fixtures fx join football.observations o on o.id=fx.observation_id join football.licences l on l.id=o.licence_id where fx.id=f;
$$;
-- Prepared for future cup eligibility; extra-time/shootout totals never replace 90-minute scores.
create function football.predictor_regulation(m jsonb) returns jsonb language sql immutable as $$
 select case when m#>>'{score,scope}'='regular_time' then m->'score'
 when m#>>'{score,scope}'='after_extra_time' and jsonb_typeof(m#>'{score,regulation}')='object' then m#>'{score,regulation}' else null end;
$$;
create function football.predictor_points(ph integer,pa integer,rh integer,ra integer) returns integer language sql immutable as $$
 select case when ph=rh and pa=ra then 3 when sign(ph-pa)=sign(rh-ra) then 1 else 0 end;
$$;
create function football.predictor_match_dto(m jsonb) returns jsonb language sql immutable as $$
 select jsonb_build_object('id',m->'id','home',m->'home','away',m->'away','competition',m->'competition','season',m->'season','kickoff',m->'kickoff','precision',m->'precision','status',m->'status','score',m->'score','synthetic',m->'synthetic');
$$;

-- Private clock parameter supports deterministic offline season simulation. Public RPCs always use the database clock.
create function football.predictor_sync(f uuid,at timestamptz default null) returns void
language plpgsql set search_path=football,pg_temp as $$
declare d football.matchday_documents; old football.predictor_matches; m jsonb; kickoff timestamptz; locktime timestamptz;
 status text; issue text; result jsonb; rh integer; ra integer; rev integer; sig text;
begin
 select * into d from football.matchday_documents where fixture_id=f for share;
 if d.fixture_id is null then return; end if;
 perform pg_advisory_xact_lock(hashtextextended('predictor:'||f,0));
 select * into old from football.predictor_matches where fixture_id=f for update;
 at=coalesce(at,clock_timestamp());
 m=d.document; kickoff=(m->>'kickoff')::timestamptz; locktime=old.locked_at;
 if old.fixture_id is null and not football.predictor_eligible(m) then return; end if;
 -- Never silently reopen after an observed deadline/start. A postponement recorded before the deadline pauses it.
 if locktime is null and ((old.state in ('open','locked') and old.deadline<=at) or m->>'status' in ('live','half_time','suspended','finished','abandoned')) then locktime=coalesce(old.deadline,at); end if;
 if not football.predictor_permitted(f) or not football.predictor_eligible(m) then status='unavailable';issue='Data permission or competition eligibility unavailable';
 elsif m->>'status' in ('cancelled','abandoned','awarded') then status='void';issue='Match cancelled, abandoned or awarded; no points';
 elsif d.last_error is not null then status='under_review';issue='Match facts are disputed';
 elsif m->>'status'='postponed' then status='paused';issue='Postponed; awaiting a confirmed kickoff';
 elsif m->>'status'='finished' then
  result=football.predictor_regulation(m);
  if d.confirmations>=2 and kickoff<=at and (m->>'finishedAt' is null or (m->>'finishedAt')::timestamptz<=at)
   and jsonb_typeof(result->'home')='number' and jsonb_typeof(result->'away')='number'
   and (result->>'home') ~ '^\d+$' and (result->>'away') ~ '^\d+$'
   and not (m->'warnings' ?| array['invalid_regulation','invalid_penalties','event_identity_conflict'])
   and not (m#>>'{coverage,events}'<>'missing' and m->>'goalsAgree'='false') then
    status='scored';rh=(result->>'home')::int;ra=(result->>'away')::int;rev=d.revision;
  else status='awaiting_result';issue='Awaiting an undisputed, confirmed regulation-time result';end if;
 elsif m->>'status'='scheduled' and kickoff>at and m->>'precision'='exact' and locktime is null and d.checked_at>at-interval '24 hours' then status='open';
 elsif kickoff is null or m->>'precision'<>'exact' then status='paused';issue='Confirmed kickoff time required';
 else status='locked';if d.checked_at<=at-interval '24 hours' and kickoff>at and locktime is null then status='paused';issue='Schedule verification delayed';end if;
 end if;
 if status='locked' and (kickoff<=at or m->>'status' in ('live','half_time','suspended')) then locktime=coalesce(locktime,kickoff,at);end if;
 sig=md5(jsonb_build_array(status,kickoff,locktime,rh,ra,rev,d.revision,issue)::text);
 if old.signature is not distinct from sig then return;end if;
 insert into football.predictor_matches(fixture_id,deadline,locked_at,state,result_home,result_away,result_revision,source_revision,issue,signature,settled_at,updated_at,reconciliations)
 values(f,kickoff,locktime,status,rh,ra,rev,d.revision,issue,sig,case when status='scored' then at end,at,0)
 on conflict(fixture_id) do update set deadline=excluded.deadline,locked_at=excluded.locked_at,state=excluded.state,result_home=excluded.result_home,result_away=excluded.result_away,result_revision=excluded.result_revision,source_revision=excluded.source_revision,issue=excluded.issue,signature=excluded.signature,settled_at=excluded.settled_at,updated_at=at,
 reconciliations=predictor_matches.reconciliations+case when predictor_matches.result_revision is not null and (predictor_matches.result_revision is distinct from rev or status<>'scored') then 1 else 0 end;
 update football.predictions set points=case when status='scored' and updated_at<kickoff then football.predictor_points(home,away,rh,ra) end,result_revision=rev
 where fixture_id=f and (points is distinct from case when status='scored' and updated_at<kickoff then football.predictor_points(home,away,rh,ra) end or result_revision is distinct from rev);
 if status='scored' or old.state='scored' then
  insert into football.predictor_runs(source_id,fixture_id,action,revision,details,created_at) values(d.source_id,f,case when status<>'scored' then 'points_withheld' when old.fixture_id is null or old.settled_at is null then 'scored' else 'reconciled' end,rev,coalesce(issue,'Regulation-time results applied; points replaced, never accumulated'),at);
 end if;
end $$;
create function football.predictor_on_match() returns trigger language plpgsql security definer set search_path=football,pg_temp as $$
begin
 begin perform football.predictor_sync(new.fixture_id);
 exception when others then
  insert into football.predictor_runs(source_id,fixture_id,action,details) values(new.source_id,new.fixture_id,'error','Automatic scoring failed ('||SQLSTATE||'); reconciliation required');
 end;
 return new;
end $$;
create trigger predictor_match_changes after insert or update of document,confirmations,revision,last_error,checked_at on football.matchday_documents for each row execute function football.predictor_on_match();
create function football.predictor_sync_source(s text,at timestamptz default null) returns integer language plpgsql set search_path=football,pg_temp as $$
declare f uuid;n integer=0;
begin
 for f in select d.fixture_id from football.matchday_documents d where d.source_id=s and (football.predictor_eligible(d.document) or exists(select 1 from football.predictor_matches p where p.fixture_id=d.fixture_id)) order by d.fixture_id loop
  perform football.predictor_sync(f,at);n=n+1;
 end loop;
 return n;
end $$;
create function football.predictor_submit(s text,v text,e text,h integer,a integer,expected integer,deadline timestamptz,at timestamptz default null) returns jsonb
language plpgsql set search_path=football,pg_temp as $$
declare f uuid;g uuid;row football.predictor_matches;prev football.predictions;
begin
 if v !~ '^[a-f0-9]{64}$' or v is null or h not between 0 and 20 or a not between 0 and 20 or h is null or a is null or expected is null then return '{"error":"Invalid prediction","status":400}';end if;
 -- Lock the canonical row first, matching ingestion/trigger lock order.
 select fixture_id into f from football.matchday_documents where source_id=s and external_id=e for share;
 if f is null then return '{"error":"Fixture unavailable","status":404}';end if;
 perform football.predictor_sync(f,at);
 select * into row from football.predictor_matches where fixture_id=f for update;
 -- Re-read time after waiting for canonical/scoring locks; queued requests cannot cross kickoff.
 at=coalesce(at,clock_timestamp());
 if row.state is distinct from 'open' or at>=row.deadline or not football.predictor_permitted(f) then return '{"error":"Predictions are closed or paused for this fixture.","status":409}';end if;
 if row.deadline is distinct from deadline then return '{"error":"Kickoff changed. Refresh and check the new closing time.","status":409}';end if;
 insert into football.predictor_guests(guest_hash) values(v) on conflict(guest_hash) do nothing;
 select id into g from football.predictor_guests where guest_hash=v;
 select * into prev from football.predictions where supporter_id=g and fixture_id=f;
 if coalesce(prev.version,0)<>expected then return '{"error":"Your prediction changed in another tab. Refresh before amending.","status":409}';end if;
 insert into football.predictions(supporter_id,fixture_id,home,away,created_at,updated_at) values(g,f,h,a,at,at)
 on conflict(supporter_id,fixture_id) do update set home=h,away=a,version=predictions.version+1,updated_at=at;
 return '{"ok":true}';
end $$;

create function public.leedswire_predictor(input_operation text,input_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=football,pg_temp as $$
declare p jsonb=input_payload;s text=p->>'source';op text=input_operation;g uuid;chosen uuid;season text;matches jsonb;history jsonb;community jsonb;n integer;rows jsonb;automation_error text;
begin
 if s is null or s not in ('synthetic-matchday','footballdata-io') then raise exception 'Unsupported source';end if;
 if op='submit' then return football.predictor_submit(s,p->>'visitor',p->>'id',(p->>'home')::int,(p->>'away')::int,(p->>'version')::int,(p->>'deadline')::timestamptz);end if;
 if op='error' then insert into football.predictor_runs(source_id,action,details) values(s,'error','Reconciliation unavailable; retry after checking database health');return '{"ok":true}';end if;
 if op not in ('state','admin','reconcile') then raise exception 'Unsupported operation';end if;
 begin n=football.predictor_sync_source(s);
 exception when others then
  if op<>'admin' then raise;end if;
  automation_error='Reconciliation failed; displayed fixture state may be stale. Check database health and retry.';
 end;
 if op='reconcile' then
  insert into football.predictor_runs(source_id,action,details,actor) values(s,'reconciliation_complete',left(coalesce(p->>'reason','Scheduled reconciliation'),300),p->>'actor');
  delete from football.predictor_runs where fixture_id is null and source_id=s and id not in(select id from football.predictor_runs where source_id=s and fixture_id is null order by id desc limit 100);
  return jsonb_build_object('ok',true,'checked',n);
 end if;
 if op='admin' then
  select coalesce(jsonb_agg(jsonb_build_object('match',football.predictor_match_dto(d.document),'state',pm.state,'deadline',pm.deadline,'lockedAt',pm.locked_at,'issue',pm.issue,'revision',pm.source_revision,'scoredRevision',pm.result_revision,'settledAt',pm.settled_at,'reconciliations',pm.reconciliations,'participation',(select count(*) from football.predictions where fixture_id=pm.fixture_id)) order by d.document->>'kickoff' desc),'[]') into rows
  from football.predictor_matches pm join football.matchday_documents d using(fixture_id) where d.source_id=s;
  return jsonb_build_object('serverNow',clock_timestamp(),'automationError',automation_error,'matches',rows,'runs',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from(select r.action,r.revision,r.details,r.actor,r.created_at,(select football.predictor_match_dto(d.document) from football.matchday_documents d where d.fixture_id=r.fixture_id) match from football.predictor_runs r where r.source_id=s order by r.id desc limit 40)x));
 end if;
 if p->>'visitor' is null or p->>'visitor' !~ '^[a-f0-9]{64}$' then raise exception 'Guest identity required';end if;
 select id into g from football.predictor_guests where guest_hash=p->>'visitor';
 select pm.fixture_id into chosen from football.predictor_matches pm join football.matchday_documents d using(fixture_id)
 where d.source_id=s and d.external_id=p->>'id' and football.predictor_permitted(pm.fixture_id);
 if chosen is null then
  select pm.fixture_id into chosen from football.predictor_matches pm join football.matchday_documents d using(fixture_id)
  where d.source_id=s and football.predictor_permitted(pm.fixture_id) and football.predictor_eligible(d.document)
  order by case when pm.state='open' then 0 when pm.state in ('locked','awaiting_result','under_review') then 1 else 2 end,
   case when pm.state='open' then pm.deadline end asc,pm.deadline desc nulls last limit 1;
 end if;
 select document#>>'{season,id}' into season from football.matchday_documents where fixture_id=chosen;
 select coalesce(jsonb_agg(jsonb_build_object('match',football.predictor_match_dto(d.document),'state',pm.state,'deadline',pm.deadline,'issue',pm.issue,'result',case when pm.state='scored' then jsonb_build_object('home',pm.result_home,'away',pm.result_away) end,
 'prediction',case when pr.supporter_id is not null then jsonb_build_object('home',pr.home,'away',pr.away,'points',pr.points,'version',pr.version,'updatedAt',pr.updated_at,'late',coalesce(pr.updated_at>=pm.deadline,false)) end) order by pm.deadline asc nulls last),'[]') into matches
 from football.predictor_matches pm join football.matchday_documents d using(fixture_id) left join football.predictions pr on pr.fixture_id=pm.fixture_id and pr.supporter_id=g
 where d.source_id=s and d.document#>>'{season,id}'=season and football.predictor_permitted(pm.fixture_id) and football.predictor_eligible(d.document);
 select coalesce(jsonb_agg(jsonb_build_object('match',football.predictor_match_dto(d.document),'home',pr.home,'away',pr.away,'points',pr.points,'state',case when pm.state='scored' and pr.updated_at>=pm.deadline then 'excluded' else pm.state end,'result',case when pm.state='scored' then jsonb_build_object('home',pm.result_home,'away',pm.result_away) end) order by pm.deadline asc),'[]') into history
 from football.predictions pr join football.predictor_matches pm using(fixture_id) join football.matchday_documents d using(fixture_id)
 where pr.supporter_id=g and d.source_id=s and d.document#>>'{season,id}'=season and football.predictor_permitted(pm.fixture_id) and football.predictor_eligible(d.document);
 if exists(select 1 from football.predictions where supporter_id=g and fixture_id=chosen) then
  select count(*) into n from football.predictions pr join football.predictor_matches pm using(fixture_id) where pr.fixture_id=chosen and (pm.deadline is null or pr.updated_at<pm.deadline);
  community=jsonb_build_object('available',false,'minimum',5);
  if n>=5 then
   select jsonb_build_object('available',true,'total',n,'win',count(*) filter(where case when d.document#>>'{home,id}'='193' then pr.home>pr.away else pr.away>pr.home end),
    'draw',count(*) filter(where pr.home=pr.away),'loss',count(*) filter(where case when d.document#>>'{home,id}'='193' then pr.home<pr.away else pr.away<pr.home end)) into community
   from football.predictions pr join football.matchday_documents d using(fixture_id) join football.predictor_matches pm using(fixture_id) where pr.fixture_id=chosen and (pm.deadline is null or pr.updated_at<pm.deadline);
  end if;
 end if;
 return jsonb_build_object('serverNow',clock_timestamp(),'selectedId',(select external_id from football.matchday_documents where fixture_id=chosen),'fixtures',matches,'history',history,'community',community);
end $$;
revoke all on function public.leedswire_predictor(text,jsonb) from public,anon,authenticated;
grant execute on function public.leedswire_predictor(text,jsonb) to service_role;
revoke all on function football.predictor_eligible(jsonb),football.predictor_permitted(uuid),football.predictor_regulation(jsonb),football.predictor_points(integer,integer,integer,integer),football.predictor_match_dto(jsonb),football.predictor_sync(uuid,timestamptz),football.predictor_on_match(),football.predictor_sync_source(text,timestamptz),football.predictor_submit(text,text,text,integer,integer,integer,timestamptz,timestamptz) from public,anon,authenticated,service_role;
commit;
