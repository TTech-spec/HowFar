-- HowFar: event types, availability and bookings.
create extension if not exists btree_gist;

-- Event types (bookable templates) -------------------------------------------
create table if not exists public.event_types (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]{3,60}$'),
  title text not null,
  description text,
  duration_min int not null check (duration_min between 5 and 480),
  location text not null default 'video' check (location in ('video', 'phone', 'in-person', 'link')),
  kind text not null default 'one-on-one' check (kind in ('one-on-one', 'group', 'round-robin', 'collective')),
  capacity int,
  price_minor bigint not null default 0 check (price_minor >= 0), -- kobo/cents, never floats
  currency text not null default 'NGN',
  requires_approval boolean not null default false,
  buffer_before int not null default 0,
  buffer_after int not null default 0,
  min_notice_hours int not null default 0,
  questions jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, slug)
);
alter table public.event_types enable row level security;
create policy "Owners manage their event types" on public.event_types for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "Anyone can see active event types" on public.event_types for select using (is_active);

-- Weekly availability ---------------------------------------------------------
create table if not exists public.availability (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  timezone text not null default 'Africa/Lagos',
  -- {"Monday":[{"from":"09:00","to":"17:00"}], ...}
  weekly jsonb not null default '{"Monday":[{"from":"09:00","to":"17:00"}],"Tuesday":[{"from":"09:00","to":"17:00"}],"Wednesday":[{"from":"09:00","to":"17:00"}],"Thursday":[{"from":"09:00","to":"17:00"}],"Friday":[{"from":"09:00","to":"17:00"}],"Saturday":[],"Sunday":[]}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.availability enable row level security;
create policy "Owners manage their availability" on public.availability for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "Anyone can read availability" on public.availability for select using (true);

-- Bookings ----------------------------------------------------------------------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  event_type_id uuid not null references public.event_types (id) on delete cascade,
  host_id uuid not null references public.profiles (id) on delete cascade,
  invitee_name text not null,
  invitee_email text not null,
  invitee_phone text,
  answers jsonb not null default '{}'::jsonb,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'confirmed' check (status in ('pending_payment', 'pending_approval', 'confirmed', 'cancelled', 'completed', 'no_show')),
  amount_minor bigint not null default 0,
  currency text not null default 'NGN',
  payment_method text,
  created_at timestamptz not null default now(),
  check (end_at > start_at),
  -- No double booking: active bookings for one host can never overlap.
  constraint no_overlap exclude using gist (host_id with =, tstzrange(start_at, end_at) with &&)
    where (status in ('pending_payment', 'pending_approval', 'confirmed'))
);
create index if not exists bookings_host_start on public.bookings (host_id, start_at);
alter table public.bookings enable row level security;
create policy "Hosts read their bookings" on public.bookings for select using (auth.uid() = host_id);
create policy "Hosts update their bookings" on public.bookings for update using (auth.uid() = host_id);

-- Public helpers (guests have no account) ---------------------------------------
create or replace function public.public_profile(name text)
returns table (id uuid, full_name text, username text, timezone text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.username, p.timezone from public.profiles p where p.username = lower(name);
$$;

-- Busy times for a host, without revealing who booked them.
create or replace function public.busy_slots(host uuid, from_ts timestamptz, to_ts timestamptz)
returns table (start_at timestamptz, end_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.start_at, b.end_at from public.bookings b
  where b.host_id = host and b.status in ('pending_payment', 'pending_approval', 'confirmed')
    and b.start_at < to_ts and b.end_at > from_ts;
$$;

-- Guests create bookings through this function only.
create or replace function public.create_booking(
  p_event_type uuid, p_start timestamptz, p_name text, p_email text, p_phone text default null,
  p_answers jsonb default '{}'::jsonb, p_method text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  et public.event_types;
  new_id uuid;
  st text;
begin
  select * into et from public.event_types where id = p_event_type and is_active;
  if not found then raise exception 'This event is not available'; end if;
  if p_start < now() + make_interval(hours => et.min_notice_hours) then raise exception 'Pick a later time'; end if;
  st := case when et.price_minor > 0 then 'pending_payment' when et.requires_approval then 'pending_approval' else 'confirmed' end;
  insert into public.bookings (event_type_id, host_id, invitee_name, invitee_email, invitee_phone, answers, start_at, end_at, status, amount_minor, currency, payment_method)
  values (et.id, et.owner_id, p_name, p_email, p_phone, p_answers, p_start, p_start + make_interval(mins => et.duration_min), st, et.price_minor, et.currency, p_method)
  returning id into new_id;
  return new_id;
exception when exclusion_violation then
  raise exception 'Someone just booked this time. Please pick another.';
end;
$$;

grant execute on function public.public_profile(text) to anon, authenticated;
grant execute on function public.busy_slots(uuid, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.create_booking(uuid, timestamptz, text, text, text, jsonb, text) to anon, authenticated;
