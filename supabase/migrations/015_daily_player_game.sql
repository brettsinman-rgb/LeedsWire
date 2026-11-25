begin;
create schema games;
revoke all on schema games from public,anon,authenticated;
create table games.state (
 singleton boolean primary key default true check(singleton), epoch date not null,
 source_hash text not null, eligible integer not null, excluded integer not null,
 generation integer not null default 0, last_success timestamptz, last_error text
);
create table games.challenges (
 id text primary key check(id ~ '^[0-9a-f]{32}$'), day date not null, version integer not null check(version>0),
 snapshot jsonb not null, active boolean not null default true,
 created_at timestamptz not null default now(), reason text not null,
 disabled_at timestamptz, disabled_reason text, disabled_by text,
 unique(day,version)
);
create unique index one_active_game_per_day on games.challenges(day) where active;
create table games.attempts (
 day date not null, visitor_hash text not null check(visitor_hash ~ '^[0-9a-f]{64}$'),
 challenge_id text not null references games.challenges(id), choice text not null,
 correct boolean not null, submitted_at timestamptz not null default now(),
 primary key(day,visitor_hash)
);
create index game_attempt_challenge on games.attempts(challenge_id);
alter table games.state enable row level security;
alter table games.challenges enable row level security;
alter table games.attempts enable row level security;
revoke all on all tables in schema games from public,anon,authenticated;
-- All access passes through this service-only transactional boundary. No browser RPC.
create function public.leedswire_game(input_operation text,input_payload jsonb)
returns jsonb language plpgsql security definer set search_path=games,public,pg_temp as $$
declare s games.state; c games.challenges; a games.attempts; snap jsonb;
 d date; v text; result jsonb; current_day date := (clock_timestamp() at time zone 'Europe/London')::date;
begin
 if input_operation='init' then
   insert into games.state(singleton,epoch,source_hash,eligible,excluded)
   values(true,(input_payload->>'epoch')::date,input_payload->>'sourceHash',(input_payload->>'eligible')::int,(input_payload->>'excluded')::int)
   on conflict do nothing;
   select * into s from games.state;
   return jsonb_build_object('epoch',s.epoch,'sourceHash',s.source_hash);
 elsif input_operation='context' then
   select * into s from games.state;
   select coalesce(jsonb_agg(jsonb_build_object('id',id,'day',day,'version',version,'active',active,'snapshot',snapshot,
     'reason',reason,'disabledReason',disabled_reason,'disabledBy',disabled_by,'createdAt',created_at) order by day,version),'[]') into result
   from games.challenges where day>=current_day-400;
   return jsonb_build_object('epoch',s.epoch,'generation',s.generation,'eligible',s.eligible,'excluded',s.excluded,
     'lastSuccess',s.last_success,'lastError',s.last_error,'history',result,
     'participation',(select jsonb_build_object('attempts',count(*),'correct',count(*) filter(where attempt_row.correct and challenge_row.active),
       'withdrawn',count(*) filter(where not challenge_row.active)) from games.attempts attempt_row join games.challenges challenge_row on challenge_row.id=attempt_row.challenge_id where attempt_row.day>=current_day-29));
 elsif input_operation in ('publish','replace','disable') then
   select * into s from games.state for update;
   if s.generation is null or s.generation<>(input_payload->>'expected')::int then return '{"ok":false,"conflict":true}'; end if;
   if input_operation in ('replace','disable') then
     select * into c from games.challenges where id=input_payload->>'id' and active for update;
     if c.id is null then return '{"ok":false,"conflict":true}'; end if;
     if length(coalesce(input_payload->>'reason','')) not between 5 and 300 then raise exception 'Reason required'; end if;
   end if;
   if input_operation<>'disable' then
     snap=input_payload->'snapshot';d=(snap->>'day')::date;
     if snap->>'sourceHash'<>s.source_hash or jsonb_array_length(snap->'options')<>3
       or (select count(distinct x->>'token') from jsonb_array_elements(snap->'options') x)<>3
       or (select count(*) from jsonb_array_elements(snap->'options') x where x->>'token'=snap->>'correctToken')<>1
       or snap->'player'->>'verificationStatus'<>'verified' or snap->'player'->>'statisticsScope'<>'league'
       or coalesce((snap->'player'->'commercialUsage'->>'permitted')::boolean,false)=false
       then raise exception 'Invalid challenge'; end if;
     if input_operation='publish' and exists(select 1 from games.challenges where day=d) then return '{"ok":false,"conflict":true}'; end if;
     if input_operation='replace' and (d<>c.day or (snap->>'version')::int<>c.version+1) then raise exception 'Replacement identity mismatch'; end if;
   end if;
   if input_operation in ('replace','disable') then
     update games.challenges set active=false,disabled_at=now(),disabled_reason=input_payload->>'reason',disabled_by=input_payload->>'actor' where id=c.id;
   end if;
   if input_operation<>'disable' then
     insert into games.challenges(id,day,version,snapshot,reason) values(snap->>'id',d,(snap->>'version')::int,snap,input_payload->>'reason');
   end if;
   update games.state set generation=generation+1;
   return '{"ok":true}';
 elsif input_operation='replace_disabled' then
   -- Re-enable through a NEW immutable revision, never by changing an old answer.
   select * into s from games.state for update;
   if s.generation<>(input_payload->>'expected')::int then return '{"ok":false,"conflict":true}'; end if;
   select * into c from games.challenges where id=input_payload->>'id' for update;
   if c.id is null or c.active or exists(select 1 from games.challenges where day=c.day and active) then return '{"ok":false,"conflict":true}'; end if;
   -- Temporarily mark the old revision active inside this transaction; replace validates and withdraws it.
   update games.challenges set active=true where id=c.id;
   result=public.leedswire_game('replace',input_payload);
   if result->>'ok'<>'true' then raise exception 'Replacement conflict'; end if;
   return result;
 elsif input_operation='status' then
   update games.state set last_error=input_payload->>'error',last_success=case when input_payload->>'error' is null then now() else last_success end;
   delete from games.attempts where day<current_day-29;
   return '{"ok":true}';
 elsif input_operation in ('get','answer') then
   d=current_day;v=input_payload->>'visitor';
   -- One lock serialises concurrent submissions from the same anonymous browser/day.
   perform pg_advisory_xact_lock(hashtextextended(d::text||coalesce(v,''),0));
   select * into a from games.attempts where day=d and visitor_hash=v;
   if a.challenge_id is not null then
     select * into c from games.challenges where id=a.challenge_id;
   else
     select * into c from games.challenges where day=d and active for share;
     if input_operation='answer' then
       if c.id is null then return '{"unavailable":true}'; end if;
       if c.id<>input_payload->>'challengeId' then return '{"stale":true}'; end if;
       if not exists(select 1 from jsonb_array_elements(c.snapshot->'options') o where o->>'token'=input_payload->>'choice') then return '{"invalid":true}'; end if;
       insert into games.attempts(day,visitor_hash,challenge_id,choice,correct)
       values(d,v,c.id,input_payload->>'choice',input_payload->>'choice'=c.snapshot->>'correctToken') returning * into a;
     end if;
   end if;
   return jsonb_build_object('snapshot',c.snapshot,'active',c.active,'attempt',case when a.challenge_id is null then null else to_jsonb(a)-'visitor_hash' end,
     'exists',exists(select 1 from games.challenges where day=d),
     'withdrawnIds',(select coalesce(jsonb_agg(attempt_row.challenge_id),'[]') from games.attempts attempt_row join games.challenges challenge_row on challenge_row.id=attempt_row.challenge_id where attempt_row.visitor_hash=v and not challenge_row.active));
 end if;
 raise exception 'Unsupported game operation';
end $$;
revoke all on function public.leedswire_game(text,jsonb) from public,anon,authenticated;
grant execute on function public.leedswire_game(text,jsonb) to service_role;
commit;
