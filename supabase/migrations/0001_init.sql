-- Job tracker schema. Single-user app: every table is readable/writable only
-- by the allow-listed email (via RLS). The checker uses the service role key,
-- which bypasses RLS.

create extension if not exists pgcrypto;

create table applications (
  id uuid primary key default gen_random_uuid(),
  company text not null default '',
  role text not null default '',
  category text not null default '',
  location text not null default '',
  link text not null default '',
  status text not null default 'not_started'
    check (status in ('not_started','applied','online_assessment','interview','final_round','offer','rejected','withdrawn')),
  applied_on date,
  next_step text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  careers_url text not null,
  source jsonb not null,
  baseline_done boolean not null default false,
  consecutive_failures int not null default 0,
  last_checked_at timestamptz,
  last_success_at timestamptz,
  created_at timestamptz not null default now()
);

create table postings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  external_id text not null,
  title text not null,
  location text,
  url text not null,
  first_seen_at timestamptz not null default now(),
  is_priority boolean not null default false,
  is_baseline boolean not null default false,
  notified_at timestamptz,
  unique (company_id, external_id)
);

create table keywords (
  id uuid primary key default gen_random_uuid(),
  term text not null unique
);

create table portals (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  url text not null,
  last_hash text,
  last_snippet text,
  changed_at timestamptz,
  consecutive_failures int not null default 0,
  last_checked_at timestamptz,
  created_at timestamptz not null default now()
);

create table portal_changes (
  id uuid primary key default gen_random_uuid(),
  portal_id uuid not null references portals(id) on delete cascade,
  before_snippet text not null default '',
  after_snippet text not null default '',
  is_priority boolean not null default false,
  changed_at timestamptz not null default now(),
  notified_at timestamptz
);

create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table settings (
  id int primary key default 1 check (id = 1),
  digest_hour int not null default 8 check (digest_hour between 0 and 23),
  timezone text not null default 'America/New_York',
  last_digest_date date
);
insert into settings (id) values (1) on conflict do nothing;

-- RLS: only the allow-listed account may touch data through the anon/auth keys.
do $$
declare t text;
begin
  foreach t in array array['applications','companies','postings','keywords','portals','portal_changes','push_subscriptions','settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "allowed_email_only" on %I for all
         using (auth.jwt()->>''email'' = current_setting(''app.allowed_email'', true))
         with check (auth.jwt()->>''email'' = current_setting(''app.allowed_email'', true))', t);
  end loop;
end $$;
