-- Local candidate only. Requires separately approved production migration.
begin;
revoke create on schema public from public, anon, authenticated;
do $$
declare table_name text;
begin
  foreach table_name in array array['ad_settings','ad_settings_audit','ad_creatives','ad_creative_audit','article_rating_articles','article_ratings','article_rating_aggregates','push_subscriptions','push_notification_events','push_daily_brief_status','push_full_time_status'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from public, anon, authenticated', table_name);
    execute format('grant select, insert, update, delete on table public.%I to service_role', table_name);
  end loop;
end $$;
-- The application already reads/writes these through protected server routes.
do $$
declare policy record;
begin
  for policy in select tablename, policyname from pg_policies where schemaname='public'
    and tablename in ('article_rating_articles','article_ratings','article_rating_aggregates') loop
    execute format('drop policy %I on public.%I', policy.policyname, policy.tablename);
  end loop;
end $$;
do $$
declare view_name text;
begin
  foreach view_name in array array['article_ratings_most_rated','article_ratings_highest_rated','article_ratings_lowest_rated','article_ratings_by_source','article_ratings_by_team'] loop
    execute format('alter view public.%I set (security_invoker=true)', view_name);
    execute format('revoke all on public.%I from public, anon, authenticated', view_name);
    execute format('grant select on public.%I to service_role', view_name);
  end loop;
end $$;
revoke all on function public.refresh_article_rating_aggregate(text), public.article_ratings_refresh_aggregate_trigger(), public.set_push_subscription_updated_at() from public, anon, authenticated;
grant execute on function public.refresh_article_rating_aggregate(text), public.article_ratings_refresh_aggregate_trigger(), public.set_push_subscription_updated_at() to service_role;
alter function public.refresh_article_rating_aggregate(text) set search_path = public, pg_temp;
alter function public.article_ratings_refresh_aggregate_trigger() set search_path = public, pg_temp;
alter function public.set_push_subscription_updated_at() set search_path = public, pg_temp;
-- Restrictive policies also protect ads if another permissive policy is added later.
-- Public asset downloads from the intentionally public bucket remain supported.
drop policy if exists ads_server_only on storage.objects;
create policy ads_server_only on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'ads') with check (bucket_id <> 'ads');
commit;
