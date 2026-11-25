begin;
create table public.leedswire_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  require_mfa boolean not null default true
);
create table public.admin_sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  auth_mode text not null check (auth_mode in ('legacy','supabase')),
  user_id uuid references auth.users(id) on delete cascade,
  auth_session_id uuid,
  assurance text not null check (assurance in ('aal1','aal2')),
  credential_version text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '8 hours'),
  revoked_at timestamptz,
  check (expires_at > created_at and expires_at <= created_at + interval '8 hours'),
  check ((auth_mode='legacy' and user_id is null and auth_session_id is null and credential_version is not null)
      or (auth_mode='supabase' and user_id is not null and auth_session_id is not null and credential_version is null))
);
create index admin_sessions_expiry_idx on public.admin_sessions(expires_at);
create table public.security_request_limits (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  count integer not null,
  expires_at timestamptz not null
);
create index security_request_limits_expiry_idx on public.security_request_limits(expires_at);
alter table public.leedswire_admins enable row level security;
alter table public.admin_sessions enable row level security;
alter table public.security_request_limits enable row level security;
revoke all on public.leedswire_admins, public.admin_sessions, public.security_request_limits from public, anon, authenticated;
grant select, insert, update, delete on public.leedswire_admins, public.admin_sessions, public.security_request_limits to service_role;

create function public.consume_security_limit(input_key text, input_limit integer, input_seconds integer)
returns boolean language plpgsql security invoker set search_path = public, pg_temp as $$
declare attempts integer; moment timestamptz := clock_timestamp();
begin
  if input_limit < 1 or input_limit > 10000 or input_seconds < 1 or input_seconds > 86400 then raise exception 'Invalid limit'; end if;
  insert into public.security_request_limits as limits (key_hash,count,expires_at)
    values (input_key,1,moment + make_interval(secs => input_seconds))
  on conflict (key_hash) do update set
    count = case when limits.expires_at <= moment then 1 else least(limits.count+1,input_limit+1) end,
    expires_at = case when limits.expires_at <= moment then moment + make_interval(secs => input_seconds) else limits.expires_at end
  returning count into attempts;
  if random() < 0.01 then delete from public.security_request_limits where expires_at < moment - interval '1 day'; end if;
  return attempts <= input_limit;
end $$;

create function public.read_admin_session(input_hash text, input_mode text, input_credential_version text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
 select jsonb_build_object('actor',case when s.auth_mode='legacy' then 'legacy-owner' else 'supabase:' || s.user_id::text end)
 from public.admin_sessions s
 where s.token_hash=input_hash and s.auth_mode=input_mode and s.revoked_at is null
   and s.created_at <= now() and s.expires_at > now()
   and ((s.auth_mode='legacy' and s.credential_version=input_credential_version)
     or (s.auth_mode='supabase' and exists (
       select 1 from public.leedswire_admins a join auth.users u on u.id=a.user_id
       join auth.sessions upstream on upstream.user_id=u.id and upstream.id=s.auth_session_id
       where a.user_id=s.user_id and a.enabled and u.email_confirmed_at is not null
         and (u.banned_until is null or u.banned_until <= now())
         and (upstream.not_after is null or upstream.not_after > now())
         and (not a.require_mfa or (s.assurance='aal2' and upstream.aal::text='aal2'))
     )))
 limit 1;
$$;

create function public.issue_admin_session(input_hash text, input_mode text, input_user_id uuid, input_auth_session_id uuid, input_assurance text, input_credential_version text)
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  delete from public.admin_sessions where expires_at < now() - interval '1 day';
  insert into public.admin_sessions(token_hash,auth_mode,user_id,auth_session_id,assurance,credential_version)
    values(input_hash,input_mode,input_user_id,input_auth_session_id,input_assurance,input_credential_version);
end $$;
create function public.revoke_admin_session(input_hash text)
returns void language sql security invoker set search_path = public, pg_temp as $$
 update public.admin_sessions set revoked_at=now() where token_hash=input_hash and revoked_at is null;
$$;
revoke all on function public.consume_security_limit(text,integer,integer), public.read_admin_session(text,text,text), public.issue_admin_session(text,text,uuid,uuid,text,text), public.revoke_admin_session(text) from public, anon, authenticated;
grant execute on function public.consume_security_limit(text,integer,integer), public.read_admin_session(text,text,text), public.issue_admin_session(text,text,uuid,uuid,text,text), public.revoke_admin_session(text) to service_role;
commit;
