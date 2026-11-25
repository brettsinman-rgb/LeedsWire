import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readdir, readFile } from 'node:fs/promises';
export async function localDatabase(maxMigration = 12, dataDir) {
  const db = new PGlite({ dataDir, extensions: { pgcrypto } });
  // Explicit local game review may retain its database across process restarts.
  if(dataDir && (await db.query("select to_regclass('games.state') present")).rows[0].present) return db;
  // Minimal managed Supabase boundaries. The application migrations are unchanged.
  await db.exec(`set timezone='UTC'; create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    create table auth.users(id uuid primary key,email_confirmed_at timestamptz,banned_until timestamptz);
    create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id),not_after timestamptz,aal text);
    create table storage.buckets(id text primary key,name text,public boolean);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,metadata jsonb);
    alter table storage.objects enable row level security;
    grant usage on schema public,storage to anon,authenticated,service_role;
    grant all on all tables in schema storage to service_role;
    grant select,insert,update,delete on storage.objects to anon,authenticated;
    alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
    alter default privileges in schema public grant all on sequences to service_role;`);
  for (const name of (await readdir('supabase/migrations')).sort()) {
    if (Number(name.slice(0,3)) <= maxMigration) await db.exec(await readFile(`supabase/migrations/${name}`, 'utf8'));
  }
  return db;
}
