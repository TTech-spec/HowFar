-- HowFar: waiting room. Guests ask to join; the host admits or rejects.

create table if not exists public.join_requests (
  id uuid primary key default gen_random_uuid(),
  room text not null,
  name text not null check (length(trim(name)) between 1 and 60),
  status text not null default 'waiting' check (status in ('waiting', 'admitted', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists join_requests_room on public.join_requests (room, created_at desc);
alter table public.join_requests enable row level security;

-- Who hosts a room: a meeting link's owner, or the host of the booking whose id is the room.
create or replace function public.room_host(p_room text) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select host_id from public.meetings where room = p_room),
    (select host_id from public.bookings where id::text = p_room)
  )
$$;
grant execute on function public.room_host(text) to anon, authenticated;

drop policy if exists "Hosts see requests for their rooms" on public.join_requests;
create policy "Hosts see requests for their rooms" on public.join_requests for select using (public.room_host(room) = auth.uid());
drop policy if exists "Hosts decide requests for their rooms" on public.join_requests;
create policy "Hosts decide requests for their rooms" on public.join_requests for update using (public.room_host(room) = auth.uid()) with check (public.room_host(room) = auth.uid());

-- A guest asks to join (no account needed). Returns the request id.
create or replace function public.request_join(p_room text, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  host uuid := public.room_host(p_room);
begin
  if host is null then raise exception 'This meeting link is not valid'; end if;
  insert into public.join_requests (room, name) values (p_room, left(trim(p_name), 60)) returning id into rid;
  insert into public.notifications (user_id, kind, title, body, href)
  values (host, 'request', left(trim(p_name), 60) || ' wants to join', 'Tap to admit or reject', '/room/' || p_room);
  return rid;
end;
$$;
grant execute on function public.request_join(text, text) to anon, authenticated;

-- A guest checks their request (they only know their own id).
create or replace function public.join_status(p_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select status from public.join_requests where id = p_id
$$;
grant execute on function public.join_status(uuid) to anon, authenticated;

-- Allow the new notification kind.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in ('booked', 'cancelled', 'joined', 'message', 'starting', 'request'));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'join_requests') then
    execute 'alter publication supabase_realtime add table public.join_requests';
  end if;
end $$;
