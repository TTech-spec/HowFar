-- HowFar: in-app notifications (+ phone alerts via web push).

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('booked', 'cancelled', 'joined', 'message', 'starting')),
  title text not null,
  body text,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_created on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "Users read their notifications" on public.notifications;
create policy "Users read their notifications" on public.notifications for select using (auth.uid() = user_id);
drop policy if exists "Users mark their notifications read" on public.notifications;
create policy "Users mark their notifications read" on public.notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- What each person wants to hear about.
alter table public.profiles
  add column if not exists notify_prefs jsonb not null default '{"bookings": true, "starting": true, "joins": false}'::jsonb;

-- Phones/browsers that asked for alerts.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "Users manage their push subscriptions" on public.push_subscriptions;
create policy "Users manage their push subscriptions" on public.push_subscriptions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Helpers ------------------------------------------------------------------------
create or replace function public.hf_wants(uid uuid, pref text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (notify_prefs ->> pref)::boolean from public.profiles where id = uid), true)
$$;

create or replace function public.hf_when(uid uuid, ts timestamptz) returns text
language sql stable security definer set search_path = public as $$
  select to_char(ts at time zone coalesce((select timezone from public.profiles where id = uid), 'Africa/Lagos'), 'Dy DD Mon · FMHH12:MI AM')
$$;

-- New booking / cancellation → the host.
create or replace function public.hf_notify_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ev text;
begin
  select title into ev from public.event_types where id = new.event_type_id;
  if tg_op = 'INSERT' then
    if public.hf_wants(new.host_id, 'bookings') then
      insert into public.notifications (user_id, kind, title, body, href)
      values (new.host_id, 'booked', new.invitee_name || ' booked ' || coalesce(ev, 'a meeting'), public.hf_when(new.host_id, new.start_at), '/bookings');
    end if;
  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    if public.hf_wants(new.host_id, 'bookings') then
      insert into public.notifications (user_id, kind, title, body, href)
      values (new.host_id, 'cancelled', new.invitee_name || ' cancelled ' || coalesce(ev, 'a meeting'), public.hf_when(new.host_id, new.start_at) || ' is free again', '/bookings');
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists hf_booking_notify on public.bookings;
create trigger hf_booking_notify after insert or update of status on public.bookings
  for each row execute function public.hf_notify_booking();

-- Someone joined the host's room (off by default: can be chatty).
create or replace function public.hf_notify_join() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m public.meetings;
  host_name text;
begin
  select * into m from public.meetings where room = new.room;
  if m.host_id is null or not public.hf_wants(m.host_id, 'joins') then return new; end if;
  select full_name into host_name from public.profiles where id = m.host_id;
  if host_name is not null and lower(new.display_name) = lower(host_name) then return new; end if; -- not for the host themself
  insert into public.notifications (user_id, kind, title, body, href)
  values (m.host_id, 'joined', new.display_name || ' joined ' || coalesce(m.title, 'your room'), 'Tap to join them', '/room/' || m.room);
  return new;
end;
$$;
drop trigger if exists hf_attendance_notify on public.attendance;
create trigger hf_attendance_notify after insert on public.attendance
  for each row execute function public.hf_notify_join();

-- A broadcast finished sending.
create or replace function public.hf_notify_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, kind, title, body, href)
  values (new.host_id, 'message', 'Your message reached ' || new.delivered || ' of ' || new.recipients, array_to_string(new.channels, ', '), '/messages');
  return new;
end;
$$;
drop trigger if exists hf_message_notify on public.messages_sent;
create trigger hf_message_notify after insert on public.messages_sent
  for each row execute function public.hf_notify_message();

-- Live updates in the app (Supabase Realtime).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications') then
    execute 'alter publication supabase_realtime add table public.notifications';
  end if;
end $$;
