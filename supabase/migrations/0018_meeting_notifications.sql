-- HowFar: notifications for the new app — invites, replies, requests, moves and cancellations.
-- Run this in the Supabase SQL Editor after 0017. Phone alerts follow automatically, because they
-- are sent for every new row in public.notifications.

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('booked', 'cancelled', 'joined', 'message', 'starting', 'request', 'invite', 'reply', 'moved'));

-- A new preference: "Someone invites me, answers me or moves a meeting". On unless switched off.
update public.profiles set notify_prefs = notify_prefs || '{"meetings": true}'::jsonb where not (notify_prefs ? 'meetings');

-- The account behind an email address, if there is one.
create or replace function public.hf_user_by_email(p_email text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.profiles where p_email is not null and lower(email) = lower(p_email) limit 1
$$;

create or replace function public.hf_first_name(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(split_part(coalesce(full_name, ''), ' ', 1), ''), 'Someone') from public.profiles where id = uid
$$;

create or replace function public.hf_push(uid uuid, p_kind text, p_title text, p_body text, p_href text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if uid is null or not public.hf_wants(uid, 'meetings') then return; end if;
  insert into public.notifications (user_id, kind, title, body, href) values (uid, p_kind, p_title, p_body, p_href);
end;
$$;

-- Invited to a meeting → the invitee. They answer, suggest a time or send a note → the host.
create or replace function public.hf_notify_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m record;
  who uuid;
begin
  select title, scheduled_for into m from public.meetings where room = new.room;
  if tg_op = 'INSERT' then
    who := public.hf_user_by_email(new.email);
    if who is not null and who <> new.owner_id then
      perform public.hf_push(who, 'invite', public.hf_first_name(new.owner_id) || ' invited you to ' || coalesce(m.title, 'a meeting'),
        case when m.scheduled_for is null then 'Open link, anytime' else public.hf_when(who, m.scheduled_for) end, '/meetings/' || new.room);
    end if;
    return new;
  end if;
  if new.status is distinct from old.status and new.status in ('accepted', 'declined') then
    perform public.hf_push(new.owner_id, 'reply',
      split_part(new.name, ' ', 1) || case when new.status = 'accepted' then ' is coming to ' when new.only_for is not null then ' is skipping one date of ' else ' can’t make ' end || coalesce(m.title, 'your meeting'),
      null, '/meetings/' || new.room);
  end if;
  if new.suggested_for is not null and new.suggested_for is distinct from old.suggested_for then
    perform public.hf_push(new.owner_id, 'reply', split_part(new.name, ' ', 1) || ' wants to move ' || coalesce(m.title, 'your meeting'),
      'Suggests ' || public.hf_when(new.owner_id, new.suggested_for), '/meetings/' || new.room);
  end if;
  if new.note is not null and new.note is distinct from old.note then
    perform public.hf_push(new.owner_id, 'reply', split_part(new.name, ' ', 1) || ': ' || new.note, coalesce(m.title, 'Your meeting'), '/meetings/' || new.room);
  end if;
  return new;
end;
$$;
drop trigger if exists hf_invite_notify on public.meeting_invites;
create trigger hf_invite_notify after insert or update on public.meeting_invites
  for each row execute function public.hf_notify_invite();

-- A meeting is moved or cancelled → everyone invited who has an account.
create or replace function public.hf_notify_meeting_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  i record;
  who uuid;
  host text := public.hf_first_name(new.host_id);
begin
  if new.cancelled_at is not null and old.cancelled_at is null then
    for i in select email from public.meeting_invites where room = new.room and status <> 'declined' loop
      who := public.hf_user_by_email(i.email);
      if who is not null and who <> new.host_id then
        perform public.hf_push(who, 'cancelled', host || ' cancelled ' || new.title, new.cancel_note, '/meetings/' || new.room);
      end if;
    end loop;
  elsif new.scheduled_for is distinct from old.scheduled_for or new.overrides is distinct from old.overrides then
    for i in select email from public.meeting_invites where room = new.room and status <> 'declined' loop
      who := public.hf_user_by_email(i.email);
      if who is not null and who <> new.host_id then
        perform public.hf_push(who, 'moved', host || ' moved ' || new.title,
          case when new.scheduled_for is distinct from old.scheduled_for and new.scheduled_for is not null then 'Now ' || public.hf_when(who, new.scheduled_for) else 'One date has a new time' end,
          '/meetings/' || new.room);
      end if;
    end loop;
  end if;
  return new;
end;
$$;
drop trigger if exists hf_meeting_change_notify on public.meetings;
create trigger hf_meeting_change_notify after update of scheduled_for, overrides, cancelled_at on public.meetings
  for each row execute function public.hf_notify_meeting_change();

-- "Ask to meet": the person asked is told; the asker is told when they pick a time or decline.
create or replace function public.hf_notify_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who uuid;
begin
  if tg_op = 'INSERT' then
    who := public.hf_user_by_email(new.to_email);
    if who is not null and who <> new.from_id then
      perform public.hf_push(who, 'request', split_part(new.from_name, ' ', 1) || ' wants to meet', new.about, '/requests/' || new.id);
    end if;
  elsif new.status is distinct from old.status then
    perform public.hf_push(new.from_id, 'reply',
      split_part(new.to_name, ' ', 1) || case when new.status = 'accepted' then ' picked a time' else ' can’t meet' end,
      case when new.picked_for is not null then public.hf_when(new.from_id, new.picked_for) else null end, '/requests/' || new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists hf_request_notify on public.meet_requests;
create trigger hf_request_notify after insert or update of status on public.meet_requests
  for each row execute function public.hf_notify_request();
