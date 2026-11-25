-- Zora: sharing between people, team workspaces for the new screens, and "starting soon" alerts.
-- Run this in the Supabase SQL Editor after 0019.

-- 1. Everyone invited to a meeting can see who else is invited.
drop policy if exists "Invitees see the guest list" on public.meeting_invites;
create policy "Invitees see the guest list" on public.meeting_invites for select using (public.invited_to(room));

-- 2. Anyone invited can fix the recap (what was decided, which topics were covered) - nothing else.
create or replace function public.save_recap(p_room text, p_decisions jsonb default null, p_agenda jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  h uuid;
begin
  select host_id into h from public.meetings where room = p_room;
  if not found then raise exception 'Meeting not found'; end if;
  if not (h = auth.uid() or public.team_role(h) = 'host' or public.invited_to(p_room)) then raise exception 'Only people in this meeting can change the recap'; end if;
  update public.meetings
     set decisions = coalesce(p_decisions, decisions), agenda = coalesce(p_agenda, agenda)
   where room = p_room;
end;
$$;
grant execute on function public.save_recap(text, jsonb, jsonb) to authenticated;

-- 3. Items given to someone show up for them, and they can tick them off.
alter table public.items add column if not exists assignee_email text;
create index if not exists items_assignee_email_idx on public.items (lower(assignee_email));
drop policy if exists "Assignees see their items" on public.items;
create policy "Assignees see their items" on public.items for select using (lower(assignee_email) = public.my_email());
drop policy if exists "Assignees tick their items" on public.items;
create policy "Assignees tick their items" on public.items for update using (lower(assignee_email) = public.my_email()) with check (lower(assignee_email) = public.my_email());

create or replace function public.hf_notify_item() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who uuid;
begin
  if tg_op = 'INSERT' or new.assignee_email is distinct from old.assignee_email then
    who := public.hf_user_by_email(new.assignee_email);
    if who is not null and who <> new.owner_id then
      perform public.hf_push(who, 'invite', public.hf_first_name(new.owner_id) || ' gave you something to do', new.title, '/items');
    end if;
  elsif new.done_at is not null and old.done_at is null and new.assignee_email is not null and auth.uid() is distinct from new.owner_id then
    perform public.hf_push(new.owner_id, 'reply', coalesce(split_part(new.assignee_name, ' ', 1), 'Someone') || ' finished: ' || new.title, new.meeting_title, '/items');
  end if;
  return new;
end;
$$;
drop trigger if exists hf_item_notify on public.items;
create trigger hf_item_notify after insert or update on public.items
  for each row execute function public.hf_notify_item();

-- 4. Team workspaces: hosts work with the owner's people, groups, invites, requests and items; helpers can look.
drop policy if exists "Team reads contacts" on public.contacts;
create policy "Team reads contacts" on public.contacts for select using (public.team_role(owner_id) in ('host', 'helper'));
drop policy if exists "Team hosts manage contacts" on public.contacts;
create policy "Team hosts manage contacts" on public.contacts for all using (public.team_role(owner_id) = 'host') with check (public.team_role(owner_id) = 'host');

drop policy if exists "Team reads groups" on public.groups;
create policy "Team reads groups" on public.groups for select using (public.team_role(owner_id) in ('host', 'helper'));
drop policy if exists "Team hosts manage groups" on public.groups;
create policy "Team hosts manage groups" on public.groups for all using (public.team_role(owner_id) = 'host') with check (public.team_role(owner_id) = 'host');

drop policy if exists "Team reads group members" on public.group_members;
create policy "Team reads group members" on public.group_members for select using (public.team_role(owner_id) in ('host', 'helper'));
drop policy if exists "Team hosts manage group members" on public.group_members;
create policy "Team hosts manage group members" on public.group_members for all using (public.team_role(owner_id) = 'host') with check (public.team_role(owner_id) = 'host');

drop policy if exists "Team reads invites" on public.meeting_invites;
create policy "Team reads invites" on public.meeting_invites for select using (public.team_role(owner_id) in ('host', 'helper'));
drop policy if exists "Team hosts manage invites" on public.meeting_invites;
create policy "Team hosts manage invites" on public.meeting_invites for all using (public.team_role(owner_id) = 'host') with check (public.team_role(owner_id) = 'host');

drop policy if exists "Team reads requests" on public.meet_requests;
create policy "Team reads requests" on public.meet_requests for select using (public.team_role(from_id) in ('host', 'helper'));
drop policy if exists "Team hosts manage requests" on public.meet_requests;
create policy "Team hosts manage requests" on public.meet_requests for all using (public.team_role(from_id) = 'host') with check (public.team_role(from_id) = 'host');

drop policy if exists "Team reads items" on public.items;
create policy "Team reads items" on public.items for select using (public.team_role(owner_id) in ('host', 'helper'));
drop policy if exists "Team hosts manage items" on public.items;
create policy "Team hosts manage items" on public.items for all using (public.team_role(owner_id) = 'host') with check (public.team_role(owner_id) = 'host');

-- 5. Recordings: files live under <host id>/<room>-<time>.webm. Invited people and the team can watch;
--    team hosts can save into the owner's folder.
create or replace function public.hf_recording_room(p_name text) returns text
language sql immutable as $$
  select regexp_replace(split_part(p_name, '/', 2), '-[0-9]+\.[a-z0-9]+$', '')
$$;
-- A folder name is only treated as an owner id when it really is one (other buckets use other names).
create or replace function public.hf_folder_role(p_folder text) returns text
language sql stable security definer set search_path = public as $$
  select case when p_folder ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then public.team_role(p_folder::uuid) end
$$;
grant execute on function public.hf_folder_role(text) to authenticated;
drop policy if exists "recordings read invited" on storage.objects;
create policy "recordings read invited" on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and (
    public.invited_to(public.hf_recording_room(name))
    or public.hf_folder_role((storage.foldername(name))[1]) in ('host', 'helper')
  ));
drop policy if exists "recordings insert team" on storage.objects;
create policy "recordings insert team" on storage.objects for insert to authenticated
  with check (bucket_id = 'recordings' and public.hf_folder_role((storage.foldername(name))[1]) = 'host');

-- 6. Attendance for the group page: invited people can see who came to their meeting.
drop policy if exists "Invitees read attendance" on public.attendance;
create policy "Invitees read attendance" on public.attendance for select using (public.invited_to(room));

-- 7. "Starting in 10 minutes" for meetings (the bell, and the phone when alerts are on),
--    for the host and for everyone invited who has an account. Each date alerts once.
create table if not exists public.meeting_alerts (
  room text not null references public.meetings (room) on delete cascade,
  starts_at timestamptz not null,
  sent_at timestamptz not null default now(),
  primary key (room, starts_at)
);
alter table public.meeting_alerts enable row level security;

create or replace function public.hf_meeting_alerts() returns int
language plpgsql security definer set search_path = public as $$
declare
  m record;
  i record;
  step interval;
  occ timestamptz;
  moved text;
  who uuid;
  n int := 0;
begin
  for m in select * from public.meetings where scheduled_for is not null and cancelled_at is null and ended_at is null loop
    step := case m.repeats when 'daily' then interval '1 day' when 'weekly' then interval '7 days' when 'biweekly' then interval '14 days' when 'monthly' then interval '30 days' else null end;
    occ := m.scheduled_for;
    if step is not null and occ < now() then
      occ := occ + step * ceil(extract(epoch from (now() - occ)) / extract(epoch from step));
    end if;
    moved := coalesce(m.overrides, '{}'::jsonb) ->> to_char(occ, 'YYYY-MM-DD');
    if moved is not null then occ := moved::timestamptz; end if;
    continue when occ < now() or occ > now() + interval '10 minutes';
    begin
      insert into public.meeting_alerts (room, starts_at) values (m.room, occ);
    exception when unique_violation then
      continue;
    end;
    if m.host_id is not null and public.hf_wants(m.host_id, 'starting') then
      insert into public.notifications (user_id, kind, title, body, href) values (m.host_id, 'starting', m.title || ' starts in 10 minutes', 'Tap to join', '/room/' || m.room);
      n := n + 1;
    end if;
    for i in select email from public.meeting_invites where room = m.room and status <> 'declined' and email is not null loop
      who := public.hf_user_by_email(i.email);
      if who is not null and who is distinct from m.host_id and public.hf_wants(who, 'starting') then
        insert into public.notifications (user_id, kind, title, body, href) values (who, 'starting', m.title || ' starts in 10 minutes', 'Tap to join', '/room/' || m.room);
        n := n + 1;
      end if;
    end loop;
  end loop;
  return n;
end;
$$;
revoke all on function public.hf_meeting_alerts() from public, anon, authenticated;
grant execute on function public.hf_meeting_alerts() to service_role;

-- Run it every 5 minutes inside the database when pg_cron is on
-- (Supabase: Database → Extensions → pg_cron). Without it, /api/cron/reminders does the same job.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'zora-meeting-alerts';
    perform cron.schedule('zora-meeting-alerts', '*/5 * * * *', 'select public.hf_meeting_alerts()');
  end if;
exception when others then
  raise notice 'pg_cron not set up: %', sqlerrm;
end;
$$;

notify pgrst, 'reload schema';

-- 8. What a booking link allows inside its call (chat, reactions, questions, polls, music, record by default).
create or replace function public.room_settings(p_room text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((
    select et.settings
      from public.bookings b
      join public.event_types et on et.id = b.event_type_id
      left join public.meetings m on m.booking_id = b.id
     where b.id::text = p_room or m.room = p_room
     limit 1), '{}'::jsonb)
$$;
grant execute on function public.room_settings(text) to anon, authenticated;

notify pgrst, 'reload schema';
