-- HowFar: reminders, call attendance and message history.

-- Reminder bookkeeping on bookings, so each reminder goes out once.
alter table public.bookings
  add column if not exists confirmation_sent_at timestamptz,
  add column if not exists reminded_24h_at timestamptz,
  add column if not exists reminded_1h_at timestamptz;

-- Rooms: one per booking (room name = booking id) or an instant meeting.
create table if not exists public.meetings (
  room text primary key check (room ~ '^[a-zA-Z0-9_-]{3,80}$'),
  host_id uuid references public.profiles (id) on delete cascade,
  booking_id uuid references public.bookings (id) on delete set null,
  title text not null default 'HowFar meeting',
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.meetings enable row level security;
create policy "Hosts manage their meetings" on public.meetings for all using (auth.uid() = host_id) with check (auth.uid() = host_id);

-- Attendance: filled automatically from LiveKit webhooks (join/leave);
-- hosts can override the status by hand.
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  room text not null references public.meetings (room) on delete cascade,
  identity text not null,
  display_name text not null,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  seconds_present int not null default 0,
  status text not null default 'present' check (status in ('present', 'late', 'absent', 'excused')),
  marked_manually boolean not null default false,
  unique (room, identity)
);
alter table public.attendance enable row level security;
create policy "Hosts read attendance for their meetings" on public.attendance for select
  using (exists (select 1 from public.meetings m where m.room = attendance.room and m.host_id = auth.uid()));
create policy "Hosts update attendance for their meetings" on public.attendance for update
  using (exists (select 1 from public.meetings m where m.room = attendance.room and m.host_id = auth.uid()));

-- Broadcast history.
create table if not exists public.messages_sent (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles (id) on delete cascade,
  channels text[] not null,
  subject text,
  body text not null,
  recipients int not null default 0,
  delivered int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.messages_sent enable row level security;
create policy "Hosts read their messages" on public.messages_sent for select using (auth.uid() = host_id);
