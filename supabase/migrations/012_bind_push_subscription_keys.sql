begin;
-- Atomic key binding: an upsert cannot replace another browser's existing keys.
create function public.upsert_owned_push_subscription(input_subscription jsonb)
returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare result uuid;
begin
  insert into public.push_subscriptions as existing
    (endpoint,p256dh,auth,user_agent,platform,notification_daily_brief,notification_match_alerts,notification_full_time,is_active,failure_count,last_failure_at)
  values (input_subscription->>'endpoint',input_subscription->>'p256dh',input_subscription->>'auth',
    left(input_subscription->>'user_agent',500),left(input_subscription->>'platform',100),
    (input_subscription->>'notification_daily_brief')::boolean,(input_subscription->>'notification_match_alerts')::boolean,
    (input_subscription->>'notification_full_time')::boolean,true,0,null)
  on conflict (endpoint) do update set
    notification_daily_brief=excluded.notification_daily_brief,notification_match_alerts=excluded.notification_match_alerts,
    notification_full_time=excluded.notification_full_time,user_agent=excluded.user_agent,platform=excluded.platform,
    is_active=true,failure_count=0,last_failure_at=null
  where existing.auth=excluded.auth and existing.p256dh=excluded.p256dh
  returning id into result;
  return result;
end $$;
revoke all on function public.upsert_owned_push_subscription(jsonb) from public,anon,authenticated;
grant execute on function public.upsert_owned_push_subscription(jsonb) to service_role;
commit;
