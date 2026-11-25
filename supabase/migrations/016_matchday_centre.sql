-- Local candidate only. Reuses Phase 3 entities, observations, corrections, jobs and budgets.
begin;
create table football.matchday_documents (
 fixture_id uuid primary key references football.fixtures,
 source_id text not null references football.sources,
 external_id text not null,
 document jsonb not null,
 content_hash text not null,
 checked_at timestamptz not null,
 source_updated_at timestamptz,
 first_seen_at timestamptz not null,
 confirmations integer not null default 1,
 revision integer not null default 1,
 next_check_at timestamptz not null,
 summary jsonb,
 last_error text,
 review_video_url text, -- future association only; no video UI or publisher in Phase 5
 unique(source_id,external_id)
);
create table football.matchday_cache (
 path text primary key, payload jsonb, expires_at timestamptz,
 lease_token uuid, lease_until timestamptz,
 check((lease_token is null)=(lease_until is null))
);
create trigger matchday_corrections after update on football.matchday_documents for each row when (old.content_hash is distinct from new.content_hash) execute function football.audit_correction();
alter table football.matchday_documents enable row level security;
alter table football.matchday_cache enable row level security;
revoke all on football.matchday_documents,football.matchday_cache from public,anon,authenticated,service_role;

create function football.matchday_entity(s text,k text,e text,n text,o uuid,parent uuid default null,sy integer default null,ey integer default null) returns uuid
language plpgsql set search_path=football,pg_temp as $$
declare v uuid;
begin
 select coalesce(club_id,competition_id,season_id,player_id) into v from football.external_ids where source_id=s and entity_kind=k and external_id=e;
 if v is not null then return v; end if;
 v=md5(s||':'||k||':'||e)::uuid;
 case k
 when 'club' then insert into football.clubs(id,name,supported,observation_id) values(v,n,e='193',o);
 when 'competition' then insert into football.competitions(id,name,format,observation_id) values(v,n,'other',o);
 when 'season' then insert into football.seasons(id,competition_id,label,start_year,end_year,observation_id) values(v,parent,n,sy,ey,o);
 when 'player' then insert into football.players(id,full_name,observation_id) values(v,n,o);
 else raise exception 'Unsupported entity'; end case;
 insert into football.external_ids(source_id,entity_kind,external_id,club_id,competition_id,season_id,player_id)
 values(s,k,e,case when k='club' then v end,case when k='competition' then v end,case when k='season' then v end,case when k='player' then v end);
 return v;
end $$;

create function public.leedswire_matchday(input_operation text,input_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=football,pg_temp as $$
declare p jsonb=input_payload; op text=input_operation; s text=coalesce(p->>'source','footballdata-io'); l football.licences;
 d football.matchday_documents; m jsonb=p->'match'; o uuid; h uuid; a uuid; c uuid; seasonid uuid; f uuid; v uuid; related uuid; item jsonb; side text;
 at timestamptz; updated timestamptz; digest text; confirmed boolean; changed boolean; tok uuid; j uuid; tab jsonb; snap uuid; cache football.matchday_cache; rows jsonb;
begin
 if op='read' or op='admin' then
  select coalesce(jsonb_agg(jsonb_build_object('match',document,'checkedAt',checked_at,'confirmed',confirmations>=2,'revision',revision,'issue',last_error,'summary',case when op='admin' then summary else null end) order by (document->>'kickoff') desc),'[]') into rows
  from (select md.* from football.matchday_documents md join football.fixtures fx on fx.id=md.fixture_id join football.observations ob on ob.id=fx.observation_id join football.licences li on li.id=ob.licence_id
   where md.source_id=s and li.retain_data and (li.expires_at is null or li.expires_at>now())
   and ((s='synthetic-matchday' and li.state='test_only') or (li.state='permitted' and li.commercial_display))
   order by (document->>'kickoff') desc limit 100) x;
  select jsonb_build_object('season_id',se.external_id::bigint,'as_of',ss.as_of,'complete',true,'expectedTeams',(select count(*) from football.standings_rows where snapshot_id=ss.id),'basis',ss.basis,'synthetic',s='synthetic-matchday','rows',(
   select jsonb_agg(jsonb_build_object('team_id',ce.external_id::bigint,'name',cl.name,'position',sr.position,'played',sr.played,'won',sr.won,'drawn',sr.drawn,'lost',sr.lost,'goals_for',sr.goals_for,'goals_against',sr.goals_against,'points',sr.points,'adjustment',sr.points_adjustment)) from football.standings_rows sr join football.clubs cl on cl.id=sr.club_id join football.external_ids ce on ce.club_id=cl.id and ce.source_id=s where sr.snapshot_id=ss.id)) into tab
   from football.standings_snapshots ss join football.observations ob on ob.id=ss.observation_id join football.licences li on li.id=ob.licence_id join football.external_ids se on se.season_id=ss.season_id and se.source_id=s
   where ob.source_id=s and li.retain_data and (li.expires_at is null or li.expires_at>now()) and ((s='synthetic-matchday' and li.state='test_only') or (li.state='permitted' and li.commercial_display)) order by ss.as_of desc limit 1;
  return jsonb_build_object('matches',rows,'matchIds',case when op='admin' then (select coalesce(jsonb_agg(external_id),'[]') from football.matchday_documents where source_id=s) else null end,'table',tab,'jobs',case when op='admin' then (select coalesce(jsonb_agg(to_jsonb(jobrow)),'[]') from football.ingestion_jobs jobrow where source_id=s) else null end);
 end if;
 select * into l from football.licences where source_id=s and dataset_scope='all' and retain_data and (expires_at is null or expires_at>now())
 and ((s='synthetic-matchday' and state='test_only') or (state='permitted' and commercial_display)) limit 1;
 if l.id is null then raise exception 'Matchday permission required'; end if;
 if op='standings' then
  tab=p->'table'; select season_id into seasonid from football.external_ids where source_id=s and entity_kind='season' and external_id=tab->>'seasonId';
  if seasonid is null then return 'false'; end if;
  insert into football.observations(source_id,licence_id,dataset,source_record_key,payload_hash,fetched_at,verification,reference_urls)
  values(s,l.id,'standings',tab->>'seasonId',p->>'hash',now(),case when s='synthetic-matchday' then 'synthetic' else 'observed' end,array['https://footballdata.io/documentation/']) on conflict(source_id,dataset,source_record_key,payload_hash) do update set fetched_at=excluded.fetched_at returning id into o;
  insert into football.standings_snapshots(season_id,as_of,basis,observation_id) values(seasonid,(tab->>'asOf')::timestamptz,'official',o) on conflict(season_id,as_of,stage) do update set observation_id=o returning id into snap;
  delete from football.standings_rows where snapshot_id=snap;
  for item in select value from jsonb_array_elements(tab->'rows') loop
   v=football.matchday_entity(s,'club',item->>'team_id',item->>'name',o);
   insert into football.standings_rows values(snap,v,(item->>'position')::int,(item->>'played')::int,(item->>'won')::int,(item->>'drawn')::int,(item->>'lost')::int,(item->>'goals_for')::int,(item->>'goals_against')::int,(item->>'points')::numeric,coalesce((item->>'adjustment')::numeric,0));
  end loop;return 'true';
 elsif op='claim' then
  insert into football.ingestion_jobs(source_id,dataset,logical_key,enabled,next_due_at) values(s,'matches',coalesce(p->>'key','matchday'),true,now()) on conflict do nothing;
  select id into j from football.ingestion_jobs where source_id=s and logical_key=coalesce(p->>'key','matchday'); tok=football.claim_job(j);
  return jsonb_build_object('token',tok,'job',j);
 elsif op='finish' then
  j=(p->>'job')::uuid;tok=(p->>'token')::uuid;
  if not football.finish_job(j,tok,(p->>'ok')::boolean,p->>'error',(p->>'next')::timestamptz) then return 'false'; end if;
  insert into football.ingestion_runs(job_id,window_key,finished_at,status,requests,accepted,error_code)
  values(j,tok::text,now(),case when (p->>'ok')::boolean then 'succeeded' else 'failed' end,coalesce((p->>'requests')::int,0),coalesce((p->>'accepted')::int,0),left(p->>'error',80));
  return 'true';
 elsif op='due' then
  return (select coalesce(jsonb_agg(jsonb_build_object('match',document,'checkedAt',checked_at,'nextCheckAt',next_check_at)),'[]') from (select document,checked_at,next_check_at from football.matchday_documents where source_id=s and next_check_at<=now() order by case when document->>'status' in ('live','half_time','scheduled','suspended') then 0 else 1 end,next_check_at limit 2) due_rows);
 elsif op='cache_claim' then
  delete from football.matchday_cache where expires_at<now()-interval '1 hour' and (lease_until is null or lease_until<now());
  if s<>'footballdata-io' or (p->>'path') !~ '^/(matches|teams|leagues|seasons|account|players)' then raise exception 'Unsupported request'; end if;
  insert into football.matchday_cache(path) values(p->>'path') on conflict do nothing;
  select * into cache from football.matchday_cache where path=p->>'path' for update;
  if cache.expires_at>now() and cache.payload is not null then return jsonb_build_object('cached',cache.payload); end if;
  if cache.lease_until>now() then return jsonb_build_object('blocked','in_progress'); end if;
  if coalesce((p->>'background')::boolean,true) then
   if not football.reserve_request(s) then return jsonb_build_object('blocked','quota'); end if;
  else
   update football.request_budgets set requests_used=requests_used+1 where source_id=s and free_entitlement_verified and now()>=window_start and now()<window_end and requests_used<request_limit;
   if not found then return jsonb_build_object('blocked','quota'); end if;
  end if;
  tok=gen_random_uuid();update football.matchday_cache set lease_token=tok,lease_until=now()+interval '30 seconds' where path=p->>'path';
  return jsonb_build_object('token',tok);
 elsif op='cache_finish' then
  update football.matchday_cache set payload=p->'response',expires_at=case when p ? 'response' then now()+interval '120 seconds' else now()+interval '30 seconds' end,
  lease_token=null,lease_until=null where path=p->>'path' and lease_token=(p->>'token')::uuid and lease_until>now();
  if p#>>'{response,meta,requests_used}' ~ '^\d+$' then update football.request_budgets set requests_used=greatest(requests_used,(p#>>'{response,meta,requests_used}')::int),request_limit=least(request_limit,coalesce((p#>>'{response,meta,requests_limit}')::int,request_limit)) where source_id=s; end if;
  return to_jsonb(found);
 elsif op='summary' then
  update football.matchday_documents set summary=p->'summary',next_check_at=coalesce((p->>'next')::timestamptz,next_check_at) where source_id=s and external_id=p->>'id' and content_hash=p->>'hash';return to_jsonb(found);
 elsif op<>'store' then raise exception 'Unknown Matchday operation'; end if;

 if (m->>'synthetic')::boolean <> (s='synthetic-matchday') then raise exception 'Source identity mismatch'; end if;
 at=(p->>'checkedAt')::timestamptz;updated=(m->>'sourceUpdatedAt')::timestamptz;digest=p->>'hash';
 if at>now()+interval '1 minute' or updated>at+interval '1 minute' or digest !~ '^[a-f0-9]{64}$' then raise exception 'Invalid observation'; end if;
 perform pg_advisory_xact_lock(hashtextextended(s||':'||(m->>'id'),0));
 select * into d from football.matchday_documents where source_id=s and external_id=m->>'id';
 if d.fixture_id is not null then
  if (d.document#>>'{home,id}')<>(m#>>'{home,id}') or (d.document#>>'{away,id}')<>(m#>>'{away,id}') or (d.document#>>'{season,id}')<>(m#>>'{season,id}') then update football.matchday_documents set last_error='identity_conflict',summary=null where fixture_id=d.fixture_id;return jsonb_build_object('quarantined',true); end if;
  if at<d.checked_at or (d.source_updated_at is not null and (updated is null or updated<d.source_updated_at)) then return jsonb_build_object('stale',true); end if;
  if updated=d.source_updated_at and digest<>d.content_hash then update football.matchday_documents set last_error='source_revision_conflict',summary=null where fixture_id=d.fixture_id;return jsonb_build_object('quarantined',true); end if;
 end if;
 changed=d.fixture_id is not null and d.content_hash<>digest;
 if p->>'job' is not null and not exists(select 1 from football.ingestion_jobs where id=(p->>'job')::uuid and lease_token=(p->>'token')::uuid and lease_until>now()) then raise exception 'Lease expired'; end if;
 if d.fixture_id is not null and not changed then
  update football.matchday_documents set last_error=null,checked_at=at,source_updated_at=updated,next_check_at=(p->>'next')::timestamptz,
  confirmations=case when at>d.checked_at and at>=d.first_seen_at+interval '5 minutes' and m->>'status'='finished' then greatest(2,d.confirmations) else d.confirmations end
  where fixture_id=d.fixture_id returning * into d;
  return jsonb_build_object('hash',digest,'confirmed',d.confirmations>=2,'revision',d.revision,'changed',false);
 end if;
 insert into football.observations(source_id,licence_id,dataset,source_record_key,payload_hash,fetched_at,source_updated_at,verification,reference_urls)
 values(s,l.id,'matches',m->>'id',digest,at,updated,case when s='synthetic-matchday' then 'synthetic' else 'observed' end,array[case when s='synthetic-matchday' then 'local:synthetic-matchday' else 'https://footballdata.io/documentation/' end])
 on conflict(source_id,dataset,source_record_key,payload_hash) do update set fetched_at=excluded.fetched_at returning id into o;
 h=football.matchday_entity(s,'club',m#>>'{home,id}',m#>>'{home,name}',o);
 a=football.matchday_entity(s,'club',m#>>'{away,id}',m#>>'{away,name}',o);
 c=football.matchday_entity(s,'competition',m#>>'{competition,id}',m#>>'{competition,name}',o);
 seasonid=football.matchday_entity(s,'season',m#>>'{season,id}',m#>>'{season,label}',o,c,(m#>>'{season,start}')::int,(m#>>'{season,end}')::int);
 select fixture_id into f from football.external_ids where source_id=s and entity_kind='fixture' and external_id=m->>'id';
 f=coalesce(d.fixture_id,f,md5(s||':fixture:'||(m->>'id'))::uuid);
 insert into football.fixtures(id,season_id,home_club_id,away_club_id,kickoff_at,kickoff_precision,status,current_home_goals,current_away_goals,observation_id)
 values(f,seasonid,h,a,(m->>'kickoff')::timestamptz,m->>'precision',m->>'status',(m#>>'{score,home}')::int,(m#>>'{score,away}')::int,o)
 on conflict(id) do update set kickoff_at=excluded.kickoff_at,kickoff_precision=excluded.kickoff_precision,status=excluded.status,current_home_goals=excluded.current_home_goals,current_away_goals=excluded.current_away_goals,observation_id=o,updated_at=now();
 insert into football.external_ids(source_id,entity_kind,external_id,fixture_id) values(s,'fixture',m->>'id',f) on conflict do nothing;
 delete from football.results where fixture_id=f;
 if m->>'status' in ('finished','awarded') then
  insert into football.results values(f,(m#>>'{score,home}')::int,(m#>>'{score,away}')::int,m#>>'{score,scope}',(m#>>'{score,regulation,home}')::int,(m#>>'{score,regulation,away}')::int,(m#>>'{score,penalties,home}')::int,(m#>>'{score,penalties,away}')::int,o);
 end if;
 -- Replacements are transactional: removed/corrected events do not survive as current facts.
 delete from football.match_events where fixture_id=f;delete from football.lineups where fixture_id=f;delete from football.match_statistics where fixture_id=f;
 for item in select value from jsonb_array_elements(m->'events') loop
  v=football.matchday_entity(s,'player',item#>>'{player,id}',item#>>'{player,name}',o);related=null;
  if item#>>'{related,id}' is not null then related=football.matchday_entity(s,'player',item#>>'{related,id}',item#>>'{related,name}',o);end if;
  insert into football.match_events(fixture_id,source_id,external_id,club_id,player_id,related_player_id,kind,period,minute,added_minute,state,observation_id)
  values(f,s,item->>'id',case when item->>'side'='home' then h else a end,v,related,item->>'kind',item->>'period',(item#>>'{time,minute}')::int,(item#>>'{time,added}')::int,'confirmed',o);
 end loop;
 foreach side in array array['home','away'] loop
  for item in select value from jsonb_array_elements(m#>array['lineups',side]) loop
   v=football.matchday_entity(s,'player',item->>'id',item->>'name',o);
   insert into football.lineups(fixture_id,club_id,player_id,role,shirt_number,confirmed,observation_id) values(f,case when side='home' then h else a end,v,'starter',(item->>'number')::int,true,o);
  end loop;
  for item in select value from jsonb_array_elements(m->'stats') loop
   insert into football.match_statistics(fixture_id,club_id,metric,unit,value,observation_id) values(f,case when side='home' then h else a end,item->>'key',item->>'unit',(item->>side)::numeric,o);
  end loop;
 end loop;
 for item in select jsonb_build_object('key',key,'value',value) from jsonb_each_text(m->'coverage') loop
  insert into football.fixture_coverage values(f,item->>'key',item->>'value',o) on conflict(fixture_id,dataset) do update set completeness=excluded.completeness,observation_id=o;
 end loop;
 confirmed=d.fixture_id is not null and not changed and at>=d.first_seen_at+interval '5 minutes' and at>d.checked_at and m->>'status'='finished';
 insert into football.matchday_documents(fixture_id,source_id,external_id,document,content_hash,checked_at,source_updated_at,first_seen_at,confirmations,revision,next_check_at)
 values(f,s,m->>'id',m,digest,at,updated,at,1,1,(p->>'next')::timestamptz)
 on conflict(fixture_id) do update set last_error=null,document=m,content_hash=digest,checked_at=at,source_updated_at=updated,
 first_seen_at=case when changed then at else d.first_seen_at end,confirmations=case when changed then 1 when confirmed then greatest(2,d.confirmations) else d.confirmations end,
 revision=d.revision+case when changed then 1 else 0 end,summary=case when changed then null else d.summary end,next_check_at=(p->>'next')::timestamptz;
 select * into d from football.matchday_documents where fixture_id=f;
 return jsonb_build_object('hash',digest,'confirmed',d.confirmations>=2,'revision',d.revision,'changed',changed);
end $$;
revoke all on function public.leedswire_matchday(text,jsonb) from public,anon,authenticated;
grant execute on function public.leedswire_matchday(text,jsonb) to service_role;
revoke all on function football.matchday_entity(text,text,text,text,uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function football.matchday_entity(text,text,text,text,uuid,uuid,integer,integer) to service_role;
commit;
