-- HowFar: meeting links created ahead of time (optional date/time).
alter table public.meetings add column if not exists scheduled_for timestamptz;
