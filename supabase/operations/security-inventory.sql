begin read only;
select jsonb_build_object(
 'tables', (select jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,'rls',c.relrowsecurity,'forceRls',c.relforcerowsecurity,'options',c.reloptions)) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','storage') and c.relkind in ('r','v')),
 'grants', (select jsonb_agg(t) from (select table_schema,table_name,grantee,privilege_type from information_schema.role_table_grants where table_schema in ('public','storage') and grantee in ('anon','authenticated','service_role','PUBLIC')) t),
 'policies', (select jsonb_agg(t) from (select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies where schemaname in ('public','storage')) t),
 'functions', (select jsonb_agg(jsonb_build_object('name',p.proname,'arguments',pg_get_function_identity_arguments(p.oid),'definer',p.prosecdef,'config',p.proconfig,'acl',p.proacl)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'),
 'buckets', (select jsonb_agg(jsonb_build_object('id',id,'public',public,'file_size_limit',file_size_limit,'allowed_mime_types',allowed_mime_types)) from storage.buckets),
 'authUserCount', (select count(*) from auth.users),
 'authSessionColumns', (select jsonb_agg(column_name) from information_schema.columns where table_schema='auth' and table_name='sessions')
) as inventory;
rollback;
