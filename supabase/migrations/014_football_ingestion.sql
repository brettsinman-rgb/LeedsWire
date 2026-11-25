-- Phase 3 LOCAL CANDIDATE. No jobs, credentials, quotas or schedules are enabled.
begin;
create table football.ingestion_jobs (
 id uuid primary key default gen_random_uuid(), source_id text not null references football.sources,
 dataset text not null check(dataset in ('catalogue','players','matches','standings')),
 logical_key text not null, enabled boolean not null default false,
 next_due_at timestamptz not null default now(), lease_token uuid, lease_until timestamptz,
 last_success_at timestamptz, last_error_code text, consecutive_failures integer not null default 0 check(consecutive_failures>=0),
 unique(source_id,dataset,logical_key), check((lease_token is null)=(lease_until is null))
);
create table football.ingestion_runs (
 id uuid primary key default gen_random_uuid(), job_id uuid not null references football.ingestion_jobs,
 window_key text not null, started_at timestamptz not null default now(), finished_at timestamptz,
 status text not null check(status in ('running','succeeded','failed','quarantined','quota_blocked')),
 requests integer not null default 0 check(requests>=0), accepted integer not null default 0 check(accepted>=0),
 rejected integer not null default 0 check(rejected>=0), error_code text,
 unique(job_id,window_key)
);
create table football.request_budgets (
 source_id text primary key references football.sources,
 window_start timestamptz not null, window_end timestamptz not null,
 free_entitlement_verified boolean not null default false,
 request_limit integer not null default 0 check(request_limit>=0),
 requests_used integer not null default 0 check(requests_used>=0),
 safety_reserve integer not null default 0 check(safety_reserve>=0),
 evidence_url text, reviewed_at timestamptz,
 check(window_end>window_start),
 check(not free_entitlement_verified or (evidence_url is not null and reviewed_at is not null))
);
-- Counts a request BEFORE sending it, including failures and retries. Never resets itself.
-- An owner-approved allocation must already account for existing application usage.
create function football.reserve_request(p_source text) returns boolean
language plpgsql set search_path=football,pg_temp as $$
begin
 update football.request_budgets set requests_used=requests_used+1
 where source_id=p_source and free_entitlement_verified
 and now()>=window_start and now()<window_end
 and requests_used<request_limit-safety_reserve;
 return found;
end $$;
-- Short leases prevent concurrent cron invocations from duplicating the same job.
create function football.claim_job(p_id uuid) returns uuid
language plpgsql set search_path=football,pg_temp as $$
declare token uuid;
begin
 update football.ingestion_jobs set lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes'
 where id=p_id and enabled and next_due_at<=now() and (lease_until is null or lease_until<now())
 returning lease_token into token;
 return token;
end $$;
create function football.finish_job(p_id uuid,p_token uuid,p_success boolean,p_error text,p_next timestamptz) returns boolean
language plpgsql set search_path=football,pg_temp as $$
begin
 if p_next<=now() then raise exception 'Next attempt must be in the future'; end if;
 update football.ingestion_jobs set lease_token=null,lease_until=null,next_due_at=p_next,
 last_success_at=case when p_success then now() else last_success_at end,
 last_error_code=case when p_success then null else left(p_error,80) end,
 consecutive_failures=case when p_success then 0 else consecutive_failures+1 end
 where id=p_id and lease_token=p_token and lease_until>now();
 return found;
end $$;
do $$ declare n text; begin
 foreach n in array array['ingestion_jobs','ingestion_runs','request_budgets'] loop
  execute format('alter table football.%I enable row level security',n);
  execute format('revoke all on football.%I from public,anon,authenticated',n);
  execute format('grant select,insert,update,delete on football.%I to service_role',n);
 end loop;
end $$;
revoke all on all functions in schema football from public,anon,authenticated;
grant execute on all functions in schema football to service_role;
commit;
