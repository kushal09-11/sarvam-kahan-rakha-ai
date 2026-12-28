-- Run once in Supabase: SQL Editor > New query > Run
create table if not exists homes (
  id text primary key,
  code text unique not null,
  version integer not null default 0,
  data jsonb not null
);
create table if not exists photos (
  id text primary key,
  home_id text not null references homes(id) on delete cascade,
  b64 text not null
);
-- No policies on purpose: only the server's service key can read these tables.
alter table homes enable row level security;
alter table photos enable row level security;
