-- HowFar: teams (staff who can work in an owner's workspace) and in-call co-hosts.

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  member_id uuid references public.profiles (id) on delete cascade,
  invite_name text check (char_length(invite_name) <= 80),
  invite_email text check (char_length(invite_email) <= 200),
  role text not null default 'host' check (role in ('host', 'helper')),
  token uuid not null default gen_random_uuid() unique,
  status text not null default 'invited' check (status in ('invited', 'active')),
  created_at timestamptz not null default now(),
  unique (owner_id, member_id)
);
create index if not exists team_members_member on public.team_members (member_id);
grant select, insert, update, delete on public.team_members to authenticated;
alter table public.team_members enable row level security;
drop policy if exists "Owners manage their team" on public.team_members;
create policy "Owners manage their team" on public.team_members for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "Members see their own membership" on public.team_members;
create policy "Members see their own membership" on public.team_members for select using (member_id = auth.uid());
drop policy if exists "Members can leave" on public.team_members;
create policy "Members can leave" on public.team_members for delete using (member_id = auth.uid());

-- 'owner', 'host', 'helper' or null: what the signed-in person may do in p_owner's workspace.
create or replace function public.team_role(p_owner uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when p_owner = auth.uid() then 'owner'
    else (select role from public.team_members where owner_id = p_owner and member_id = auth.uid() and status = 'active' limit 1)
  end
$$;
grant execute on function public.team_role(uuid) to authenticated;

-- Workspaces I belong to (other than my own).
create or replace function public.my_teams()
returns table (owner_id uuid, owner_name text, owner_username text, owner_avatar text, role text)
language sql stable security definer set search_path = public as $$
  select t.owner_id, p.full_name, p.username, p.avatar_url, t.role
  from public.team_members t join public.profiles p on p.id = t.owner_id
  where t.member_id = auth.uid() and t.status = 'active'
  order by p.full_name
$$;
grant execute on function public.my_teams() to authenticated;

-- Invite links: who invited you (shown before you accept), then accept.
create or replace function public.team_invite_info(p_token uuid)
returns table (owner_name text, owner_avatar text, role text, status text)
language sql stable security definer set search_path = public as $$
  select p.full_name, p.avatar_url, t.role, t.status
  from public.team_members t join public.profiles p on p.id = t.owner_id where t.token = p_token
$$;
grant execute on function public.team_invite_info(uuid) to anon, authenticated;

create or replace function public.accept_team_invite(p_token uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  t public.team_members;
begin
  if auth.uid() is null then raise exception 'Log in to accept the invite'; end if;
  select * into t from public.team_members where token = p_token;
  if t.id is null then raise exception 'This invite link is not valid any more'; end if;
  if t.owner_id = auth.uid() then raise exception 'This is your own workspace'; end if;
  if t.status = 'active' and t.member_id <> auth.uid() then raise exception 'This invite was already used'; end if;
  delete from public.team_members where owner_id = t.owner_id and member_id = auth.uid() and id <> t.id;
  update public.team_members set member_id = auth.uid(), status = 'active' where id = t.id;
  insert into public.notifications (user_id, kind, title, body, href)
  values (t.owner_id, 'joined', coalesce((select full_name from public.profiles where id = auth.uid()), 'Someone') || ' joined your team', 'As ' || t.role, '/settings#team');
  return t.owner_id;
end;
$$;
grant execute on function public.accept_team_invite(uuid) to authenticated;

-- Team access to the owner's data. Owners keep their existing policies.
drop policy if exists "Team reads bookings" on public.bookings;
create policy "Team reads bookings" on public.bookings for select using (public.team_role(host_id) in ('host', 'helper'));
drop policy if exists "Team hosts update bookings" on public.bookings;
create policy "Team hosts update bookings" on public.bookings for update using (public.team_role(host_id) = 'host');

drop policy if exists "Team reads event types" on public.event_types;
create policy "Team reads event types" on public.event_types for select using (public.team_role(owner_id) in ('host', 'helper'));
drop policy if exists "Team hosts edit event types" on public.event_types;
create policy "Team hosts edit event types" on public.event_types for all using (public.team_role(owner_id) = 'host') with check (public.team_role(owner_id) = 'host');

drop policy if exists "Team hosts edit availability" on public.availability;
create policy "Team hosts edit availability" on public.availability for all using (public.team_role(owner_id) = 'host') with check (public.team_role(owner_id) = 'host');

drop policy if exists "Team reads meetings" on public.meetings;
create policy "Team reads meetings" on public.meetings for select using (public.team_role(host_id) in ('host', 'helper'));
drop policy if exists "Team hosts manage meetings" on public.meetings;
create policy "Team hosts manage meetings" on public.meetings for all using (public.team_role(host_id) = 'host') with check (public.team_role(host_id) = 'host');

drop policy if exists "Team reads attendance" on public.attendance;
create policy "Team reads attendance" on public.attendance for select
  using (exists (select 1 from public.meetings m where m.room = attendance.room and public.team_role(m.host_id) in ('host', 'helper')));
drop policy if exists "Team updates attendance" on public.attendance;
create policy "Team updates attendance" on public.attendance for update
  using (exists (select 1 from public.meetings m where m.room = attendance.room and public.team_role(m.host_id) in ('host', 'helper')));

-- In-call co-hosts (signed-in people the host promotes during a call).
create table if not exists public.room_cohosts (
  room text not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (room, user_id)
);
alter table public.room_cohosts enable row level security; -- only reachable through the functions below

-- 'host', 'cohost' or null for the signed-in person in this room. Team members are co-hosts in all the owner's rooms.
create or replace function public.my_room_role(p_room text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then null
    when public.room_host(p_room) = auth.uid() then 'host'
    when public.team_role(public.room_host(p_room)) = 'host' then 'host'
    when public.team_role(public.room_host(p_room)) = 'helper' then 'cohost'
    when exists (select 1 from public.room_cohosts where room = p_room and user_id = auth.uid()) then 'cohost'
    else null
  end
$$;
grant execute on function public.my_room_role(text) to anon, authenticated;

create or replace function public.set_cohost(p_room text, p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_room_role(p_room) is distinct from 'host' then raise exception 'Only the host can choose co-hosts'; end if;
  if p_on then
    insert into public.room_cohosts (room, user_id, added_by) values (p_room, p_user, auth.uid()) on conflict do nothing;
  else
    delete from public.room_cohosts where room = p_room and user_id = p_user;
  end if;
end;
$$;
grant execute on function public.set_cohost(text, uuid, boolean) to authenticated;

-- Co-hosts and team members can run the waiting room too.
drop policy if exists "Hosts see requests for their rooms" on public.join_requests;
create policy "Hosts see requests for their rooms" on public.join_requests for select using (public.my_room_role(room) is not null);
drop policy if exists "Hosts decide requests for their rooms" on public.join_requests;
create policy "Hosts decide requests for their rooms" on public.join_requests for update using (public.my_room_role(room) is not null) with check (public.my_room_role(room) is not null);
