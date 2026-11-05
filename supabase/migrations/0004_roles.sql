-- HowFar: who the user is (chosen in onboarding).
alter table public.profiles
  add column if not exists business_size text,
  add column if not exists team text,
  add column if not exists industry text;
