-- HowFar: each person's own call layout and colours.
alter table public.profiles add column if not exists call_prefs jsonb not null default '{}'::jsonb;
