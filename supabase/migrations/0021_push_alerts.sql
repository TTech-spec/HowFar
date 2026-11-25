-- Zora: alerts on the phone's own screen (web push) with nothing to set up by hand.
-- Run this in the Supabase SQL Editor after 0020.

-- Each notification is sent to the phone once.
alter table public.notifications add column if not exists pushed_at timestamptz;
create index if not exists notifications_unpushed on public.notifications (created_at) where pushed_at is null;

-- Private settings the server keeps for itself (the keys that sign phone alerts).
-- Row-level security is on with no policies: only the server can read or write it.
create table if not exists public.app_config (
  key text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
alter table public.app_config enable row level security;

notify pgrst, 'reload schema';
