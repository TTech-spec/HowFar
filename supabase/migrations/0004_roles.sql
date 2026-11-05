-- HowFar: who the user is (chosen in onboarding).
alter table public.profiles
  add column if not exists business_size text,
  add column if not exists team text,
  add column if not exists industry text;

-- Days off (date overrides) on availability: ["2026-12-25", ...]
alter table public.availability
  add column if not exists days_off text[] not null default '{}';
