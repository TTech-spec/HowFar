-- HowFar: interview scorecards (HR workspace).
create table if not exists public.scorecards (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles (id) on delete cascade,
  booking_id uuid not null unique references public.bookings (id) on delete cascade,
  candidate_name text not null,
  skills smallint not null check (skills between 1 and 5),
  communication smallint not null check (communication between 1 and 5),
  culture smallint not null check (culture between 1 and 5),
  experience smallint not null check (experience between 1 and 5),
  decision text not null check (decision in ('hire', 'maybe', 'no')),
  note text,
  created_at timestamptz not null default now()
);
alter table public.scorecards enable row level security;
drop policy if exists "Hosts manage their scorecards" on public.scorecards;
create policy "Hosts manage their scorecards" on public.scorecards for all using (auth.uid() = host_id) with check (auth.uid() = host_id);
