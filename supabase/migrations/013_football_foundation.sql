-- Phase 3 LOCAL CANDIDATE. Additive, private schema; never run implicitly on startup.
begin;
create schema football;
revoke all on schema football from public, anon, authenticated;
grant usage on schema football to service_role;

create table football.sources (
 id text primary key, name text not null, homepage text not null,
 kind text not null check(kind in ('provider','open_data','editorial','synthetic')),
 notes text not null default ''
);
create table football.licences (
 id text primary key, source_id text not null references football.sources,
 dataset_scope text not null check(dataset_scope in ('catalogue','players','matches','standings','all')),
 state text not null default 'unverified' check(state in ('unverified','permitted','restricted','test_only')),
 retain_data boolean not null default false, commercial_display boolean not null default false,
 raw_redistribution boolean not null default false, terms_url text not null,
 evidence_url text, reviewed_at timestamptz, expires_at timestamptz,
 unique(id,source_id), check(state not in ('permitted','test_only') or (reviewed_at is not null and evidence_url is not null))
);
create table football.observations (
 id uuid primary key default gen_random_uuid(), source_id text not null references football.sources,
 licence_id text not null, dataset text not null check(dataset in ('catalogue','players','matches','standings')),
 source_record_key text not null, payload_hash text not null check(payload_hash ~ '^[0-9a-f]{64}$'),
 fetched_at timestamptz not null default now(), source_updated_at timestamptz,
 verification text not null default 'observed' check(verification in ('observed','verified','disputed','synthetic')),
 verification_method text, reference_urls text[] not null default '{}',
 unique(source_id,dataset,source_record_key,payload_hash),
 foreign key(licence_id,source_id) references football.licences(id,source_id),
 check(verification <> 'verified' or (nullif(btrim(verification_method),'') is not null and cardinality(reference_urls)>0))
);
create function football.check_observation_licence() returns trigger language plpgsql set search_path=football,pg_temp as $$
declare permission football.licences;
begin
 select * into permission from football.licences where id=new.licence_id;
 if permission.state not in ('permitted','test_only') or not permission.retain_data
   or (permission.expires_at is not null and permission.expires_at <= now())
   or permission.dataset_scope not in ('all',new.dataset) then raise exception 'Data retention permission required'; end if;
 if (permission.state='test_only') <> (new.verification='synthetic') then raise exception 'Synthetic evidence must remain labelled'; end if;
 return new;
end $$;
create trigger licence_gate before insert or update on football.observations for each row execute function football.check_observation_licence();

create table football.clubs (
 id uuid primary key default gen_random_uuid(), name text not null check(length(btrim(name))>0),
 country text, supported boolean not null default false,
 observation_id uuid not null references football.observations
);
create table football.competitions (
 id uuid primary key default gen_random_uuid(), name text not null, country text,
 format text not null check(format in ('league','cup','other')), observation_id uuid not null references football.observations
);
create table football.seasons (
 id uuid primary key default gen_random_uuid(), competition_id uuid not null references football.competitions,
 label text not null, start_year smallint not null check(start_year between 1800 and 2200),
 end_year smallint not null, starts_on date, ends_on date,
 observation_id uuid not null references football.observations,
 unique(competition_id,label), check(end_year between start_year and start_year+2),
 check(starts_on is null or ends_on is null or ends_on>=starts_on)
);
create table football.players (
 id uuid primary key default gen_random_uuid(), full_name text not null check(length(btrim(full_name))>0),
 observation_id uuid not null references football.observations
);
create table football.player_aliases (
 id uuid primary key default gen_random_uuid(), player_id uuid not null references football.players,
 alias text not null check(length(btrim(alias))>0), language text not null default 'en',
 kind text not null check(kind in ('display','full','former','transliteration')),
 observation_id uuid not null references football.observations
);
create unique index player_alias_unique on football.player_aliases(player_id,lower(alias),language);
create index player_alias_search on football.player_aliases(lower(alias));
create table football.positions (code text primary key, name text not null);
create table football.player_positions (
 player_id uuid not null references football.players, position_code text not null references football.positions,
 is_primary boolean not null default false, observation_id uuid not null references football.observations,
 primary key(player_id,position_code)
);
create unique index one_primary_position on football.player_positions(player_id) where is_primary;
create table football.nationalities (code text primary key, name text not null);
create table football.player_nationalities (
 player_id uuid not null references football.players, nationality_code text not null references football.nationalities,
 basis text not null check(basis in ('citizenship','sporting','unknown')),
 observation_id uuid not null references football.observations,
 primary key(player_id,nationality_code,basis)
);
create table football.club_careers (
 id uuid primary key default gen_random_uuid(), player_id uuid not null references football.players,
 club_id uuid not null references football.clubs, start_year smallint, end_year smallint,
 starts_on date, ends_on date, date_precision text not null check(date_precision in ('day','year','unknown')),
 membership text not null check(membership in ('senior','loan','youth','unknown')),
 is_current boolean, observation_id uuid not null references football.observations,
 check(start_year is null or start_year between 1800 and 2200),
 check(end_year is null or (start_year is not null and end_year between start_year and 2200)),
 check(starts_on is null or ends_on is null or ends_on>=starts_on),
 check(date_precision<>'day' or starts_on is not null)
);
create index career_player_club on football.club_careers(player_id,club_id);
create table football.player_statistics (
 id uuid primary key default gen_random_uuid(), player_id uuid not null references football.players,
 club_id uuid not null references football.clubs, season_id uuid references football.seasons,
 competition_id uuid references football.competitions,
 scope text not null check(scope in ('league','all_competitions','competition','unknown')),
 period_start_year smallint, period_end_year smallint, as_of date,
 appearances integer check(appearances>=0), goals integer check(goals>=0),
 starts integer check(starts>=0), minutes integer check(minutes>=0),
 is_complete boolean not null default false,
 observation_id uuid not null references football.observations,
 check(scope<>'competition' or competition_id is not null),
 check(scope<>'all_competitions' or (competition_id is null and season_id is null)),
 check(period_start_year is null or period_end_year is null or period_end_year>=period_start_year),
 check(starts is null or appearances is null or starts<=appearances),
 unique nulls not distinct(player_id,club_id,season_id,competition_id,scope,period_start_year,period_end_year,as_of)
);
create table football.player_facts (
 id uuid primary key default gen_random_uuid(), player_id uuid not null references football.players,
 fact text not null check(length(fact) between 1 and 1000),
 observation_id uuid not null references football.observations
);

create table football.fixtures (
 id uuid primary key default gen_random_uuid(), season_id uuid not null references football.seasons,
 home_club_id uuid not null references football.clubs, away_club_id uuid not null references football.clubs,
 kickoff_at timestamptz, kickoff_precision text not null default 'unknown' check(kickoff_precision in ('exact','date_only','unknown')),
 status text not null check(status in ('scheduled','live','half_time','postponed','suspended','abandoned','cancelled','finished','awarded')),
 current_home_goals smallint check(current_home_goals>=0), current_away_goals smallint check(current_away_goals>=0),
 stage text, round text, leg smallint check(leg>0), replay_of uuid references football.fixtures,
 observation_id uuid not null references football.observations, updated_at timestamptz not null default now(),
 check(home_club_id<>away_club_id), check(kickoff_precision<>'exact' or kickoff_at is not null),
 check((current_home_goals is null)=(current_away_goals is null)),
 check(replay_of is null or replay_of<>id)
);
create index fixture_schedule on football.fixtures(kickoff_at);
create index fixture_teams on football.fixtures(season_id,home_club_id,away_club_id);
create table football.results (
 fixture_id uuid primary key references football.fixtures,
 home_goals smallint not null check(home_goals>=0), away_goals smallint not null check(away_goals>=0),
 score_scope text not null check(score_scope in ('regular_time','after_extra_time','awarded','as_reported')),
 regulation_home smallint check(regulation_home>=0), regulation_away smallint check(regulation_away>=0),
 shootout_home smallint check(shootout_home>=0), shootout_away smallint check(shootout_away>=0),
 observation_id uuid not null references football.observations,
 check((regulation_home is null)=(regulation_away is null)),
 check(regulation_home is null or (regulation_home<=home_goals and regulation_away<=away_goals)),
 check((shootout_home is null)=(shootout_away is null)),
 check(shootout_home is null or (home_goals=away_goals and shootout_home<>shootout_away))
);
create table football.match_events (
 id uuid primary key default gen_random_uuid(), fixture_id uuid not null references football.fixtures,
 source_id text not null references football.sources, external_id text not null,
 club_id uuid not null references football.clubs, player_id uuid references football.players,
 related_player_id uuid references football.players,
 kind text not null check(kind in ('goal','own_goal','penalty_goal','penalty_miss','yellow_card','second_yellow','red_card','substitution','var','other')),
 period text not null check(period in ('first_half','second_half','extra_first','extra_second','shootout')),
 minute smallint check(minute between 0 and 150), added_minute smallint check(added_minute between 0 and 60),
 state text not null check(state in ('confirmed','provisional','overturned')),
 observation_id uuid not null references football.observations,
 unique(source_id,fixture_id,external_id), check(related_player_id is null or related_player_id<>player_id)
);
create table football.lineups (
 fixture_id uuid not null references football.fixtures, club_id uuid not null references football.clubs,
 player_id uuid not null references football.players, role text not null check(role in ('starter','bench','unused','unknown')),
 position_code text references football.positions, shirt_number smallint check(shirt_number between 1 and 999),
 minutes smallint check(minutes between 0 and 180), confirmed boolean not null default false,
 observation_id uuid not null references football.observations,
 primary key(fixture_id,player_id)
);
create table football.match_statistics (
 id uuid primary key default gen_random_uuid(), fixture_id uuid not null references football.fixtures,
 club_id uuid not null references football.clubs, player_id uuid references football.players,
 metric text not null, unit text not null check(unit in ('count','percent','seconds','ratio')),
 period text not null default 'full_match' check(period in ('full_match','regular_time','extra_time','first_half','second_half')),
 value numeric not null check(value>=0), observation_id uuid not null references football.observations,
 unique nulls not distinct(fixture_id,club_id,player_id,metric,period),
 check(unit<>'percent' or value<=100)
);
create table football.fixture_coverage (
 fixture_id uuid not null references football.fixtures,
 dataset text not null check(dataset in ('events','lineups','statistics')),
 completeness text not null check(completeness in ('missing','partial','complete')),
 observation_id uuid not null references football.observations, primary key(fixture_id,dataset)
);
create table football.standings_snapshots (
 id uuid primary key default gen_random_uuid(), season_id uuid not null references football.seasons,
 as_of timestamptz not null, stage text not null default 'league',
 basis text not null check(basis in ('official','live','provisional')),
 observation_id uuid not null references football.observations, unique(season_id,as_of,stage)
);
create table football.standings_rows (
 snapshot_id uuid not null references football.standings_snapshots, club_id uuid not null references football.clubs,
 position smallint not null check(position>0), played smallint not null check(played>=0),
 won smallint not null check(won>=0), drawn smallint not null check(drawn>=0), lost smallint not null check(lost>=0),
 goals_for smallint not null check(goals_for>=0), goals_against smallint not null check(goals_against>=0),
 points numeric not null, points_adjustment numeric not null default 0,
 primary key(snapshot_id,club_id), unique(snapshot_id,position), check(played=won+drawn+lost)
);
create table football.external_ids (
 source_id text not null references football.sources, entity_kind text not null check(entity_kind in ('club','competition','season','player','fixture')),
 external_id text not null, club_id uuid references football.clubs, competition_id uuid references football.competitions,
 season_id uuid references football.seasons, player_id uuid references football.players, fixture_id uuid references football.fixtures,
 primary key(source_id,entity_kind,external_id),
 check(num_nonnulls(club_id,competition_id,season_id,player_id,fixture_id)=1),
 check(case entity_kind when 'club' then club_id is not null when 'competition' then competition_id is not null
   when 'season' then season_id is not null when 'player' then player_id is not null else fixture_id is not null end)
);
create table football.correction_history (
 id bigint generated always as identity primary key, table_name text not null, record_key text not null,
 before_value jsonb not null, after_value jsonb, changed_at timestamptz not null default now(), actor text not null default current_user
);
create function football.audit_correction() returns trigger language plpgsql security definer set search_path=football,pg_temp as $$
begin
 if tg_op='UPDATE' and to_jsonb(new)=to_jsonb(old) then return new; end if;
 insert into football.correction_history(table_name,record_key,before_value,after_value,actor)
 values(tg_table_name,coalesce(to_jsonb(old)->>'id',to_jsonb(old)->>'fixture_id',to_jsonb(old)::text),to_jsonb(old),case when tg_op='DELETE' then null else to_jsonb(new) end,session_user);
 return case when tg_op='DELETE' then old else new end;
end $$;
create function football.check_match_participant() returns trigger language plpgsql set search_path=football,pg_temp as $$
begin
 if not exists(select 1 from football.fixtures f where f.id=new.fixture_id and new.club_id in(f.home_club_id,f.away_club_id)) then raise exception 'Club is not a fixture participant'; end if;
 return new;
end $$;
create trigger event_participant before insert or update on football.match_events for each row execute function football.check_match_participant();
create trigger lineup_participant before insert or update on football.lineups for each row execute function football.check_match_participant();
create trigger statistic_participant before insert or update on football.match_statistics for each row execute function football.check_match_participant();

create function football.check_statistics_season() returns trigger language plpgsql set search_path=football,pg_temp as $$
begin
 if new.season_id is not null and not exists(
  select 1 from football.seasons s join football.competitions c on c.id=s.competition_id
  where s.id=new.season_id and s.competition_id=new.competition_id
   and (new.scope<>'league' or c.format='league')
 ) then raise exception 'Statistics season and competition must agree'; end if;
 return new;
end $$;
create trigger statistics_season before insert or update on football.player_statistics for each row execute function football.check_statistics_season();

-- No future public API exposure is granted by this foundation.
do $$ declare t record; begin
 for t in select tablename from pg_tables where schemaname='football' loop
  execute format('alter table football.%I enable row level security',t.tablename);
  execute format('revoke all on football.%I from public,anon,authenticated',t.tablename);
  if t.tablename<>'correction_history' then
   execute format('grant select,insert,update,delete on football.%I to service_role',t.tablename);
   if t.tablename not in ('positions','nationalities') then
    execute format('create trigger audit_correction after update or delete on football.%I for each row execute function football.audit_correction()',t.tablename);
   end if;
  end if;
 end loop;
end $$;
grant select on football.correction_history to service_role;
revoke all on all sequences in schema football from public,anon,authenticated;
revoke all on all functions in schema football from public,anon,authenticated;
grant execute on all functions in schema football to service_role;
-- Reference vocabulary only; no football player/result data in migrations.
insert into football.positions values ('GK','Goalkeeper'),('DF','Defender'),('MF','Midfielder'),('FW','Forward');
commit;
