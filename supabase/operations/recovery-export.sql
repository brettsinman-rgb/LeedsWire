-- Read-only application data and object catalogue. Output is PRIVATE: never commit it.
begin read only;
select jsonb_build_object(
 'captured_at',now(),
 'tables',jsonb_build_object(
 'ad_settings',(select coalesce(jsonb_agg(t),'[]') from public.ad_settings t),
 'ad_settings_audit',(select coalesce(jsonb_agg(t),'[]') from public.ad_settings_audit t),
 'ad_creatives',(select coalesce(jsonb_agg(t),'[]') from public.ad_creatives t),
 'ad_creative_audit',(select coalesce(jsonb_agg(t),'[]') from public.ad_creative_audit t),
 'article_rating_articles',(select coalesce(jsonb_agg(t),'[]') from public.article_rating_articles t),
 'article_ratings',(select coalesce(jsonb_agg(t),'[]') from public.article_ratings t),
 'article_rating_aggregates',(select coalesce(jsonb_agg(t),'[]') from public.article_rating_aggregates t),
 'push_subscriptions',(select coalesce(jsonb_agg(t),'[]') from public.push_subscriptions t),
 'push_notification_events',(select coalesce(jsonb_agg(t),'[]') from public.push_notification_events t),
 'push_daily_brief_status',(select coalesce(jsonb_agg(t),'[]') from public.push_daily_brief_status t),
 'push_full_time_status',(select coalesce(jsonb_agg(t),'[]') from public.push_full_time_status t)),
 'buckets',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'public',public)),'[]') from storage.buckets),
 'objects',(select coalesce(jsonb_agg(jsonb_build_object('bucket_id',bucket_id,'name',name,'metadata',metadata)),'[]') from storage.objects)
) as recovery;
rollback;
