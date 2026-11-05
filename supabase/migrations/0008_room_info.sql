-- HowFar: what the call's join screen shows (meeting name + host), readable by guests.
create or replace function public.room_info(p_room text)
returns table (title text, host_name text, starts_at timestamptz)
language sql stable security definer set search_path = public as $$
  select coalesce(et.title || ' with ' || b.invitee_name, m.title, 'HowFar meeting'),
         p.full_name,
         coalesce(b.start_at, m.scheduled_for)
  from (select p_room as room) r
  left join public.meetings m on m.room = r.room
  left join public.bookings b on b.id::text = r.room or b.id = m.booking_id
  left join public.event_types et on et.id = b.event_type_id
  left join public.profiles p on p.id = coalesce(m.host_id, b.host_id)
  limit 1
$$;
grant execute on function public.room_info(text) to anon, authenticated;
