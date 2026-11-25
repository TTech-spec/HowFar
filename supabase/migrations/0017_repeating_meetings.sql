-- HowFar: repeating meetings — every 2 weeks, moving just one date, and accepting just one week.
-- Run this in the Supabase SQL Editor after 0016.

alter table public.meetings drop constraint if exists meetings_repeats_check;
alter table public.meetings add constraint meetings_repeats_check check (repeats in ('never', 'daily', 'weekly', 'biweekly', 'monthly'));

-- One-off changes to a series: { "2026-12-02": "2026-12-02T18:30:00Z" } moves that date only.
alter table public.meetings add column if not exists overrides jsonb not null default '{}';

-- "Just this week": the invite counts for this one date only.
alter table public.meeting_invites add column if not exists only_for timestamptz;

-- A short note from an invitee to the host, e.g. "Running 5–10 min late".
alter table public.meeting_invites add column if not exists note text;
