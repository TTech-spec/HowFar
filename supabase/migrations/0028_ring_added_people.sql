-- Zora (Flow 11): people added during a call are rung too. The 3-minute wait is now per person, not per call.
-- Run this in the Supabase SQL Editor after 0027. Safe to run again.

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('booked', 'cancelled', 'joined', 'message', 'starting', 'request', 'invite', 'reply', 'moved', 'calling'));

-- Called by the host's app as they join. Rings each invited person who has an account,
-- at most once every 3 minutes per call. Returns how many people were rung.
create or replace function public.ring_meeting(p_room text) returns int
language plpgsql security definer set search_path = public as $$
declare
  m record;
  i record;
  who uuid;
  caller text;
  n int := 0;
begin
  select * into m from public.meetings where room = p_room;
  if not found then raise exception 'Meeting not found'; end if;
  if not (m.host_id = auth.uid() or public.team_role(m.host_id) = 'host') then raise exception 'Only the host can ring everyone'; end if;
  caller := coalesce(public.hf_first_name(auth.uid()), 'Someone');
  for i in select distinct lower(email) as email from public.meeting_invites where room = p_room and status <> 'declined' and email is not null loop
    who := public.hf_user_by_email(i.email);
    if who is not null and who <> auth.uid() and public.hf_wants(who, 'starting')
       and not exists (select 1 from public.notifications where user_id = who and kind = 'calling' and href = '/room/' || p_room and created_at > now() - interval '3 minutes') then
      insert into public.notifications (user_id, kind, title, body, href)
      values (who, 'calling', caller || ' is calling · ' || coalesce(m.title, 'Meeting'), 'The call has started. Tap to join.', '/room/' || p_room);
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;
grant execute on function public.ring_meeting(text) to authenticated;

notify pgrst, 'reload schema';
