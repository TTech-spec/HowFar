-- HowFar: the database itself enforces working hours and days off,
-- so a booking can't be forced outside them by calling the API directly.
create or replace function public.create_booking(
  p_event_type uuid, p_start timestamptz, p_name text, p_email text, p_phone text default null,
  p_answers jsonb default '{}'::jsonb, p_method text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  et public.event_types;
  av public.availability;
  tz text;
  local_start timestamp;
  local_end timestamp;
  day_name text;
  fits boolean := false;
  r jsonb;
  new_id uuid;
  st text;
begin
  select * into et from public.event_types where id = p_event_type and is_active;
  if not found then raise exception 'This event is not available'; end if;
  if p_start < now() + make_interval(hours => et.min_notice_hours) then raise exception 'Pick a later time'; end if;
  if length(trim(coalesce(p_name, ''))) = 0 or p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter your name and a valid email'; end if;

  select * into av from public.availability where owner_id = et.owner_id;
  if found then
    tz := coalesce(nullif(av.timezone, ''), 'Africa/Lagos');
    local_start := p_start at time zone tz;
    local_end := local_start + make_interval(mins => et.duration_min);
    if to_char(local_start, 'YYYY-MM-DD') = any (coalesce(av.days_off, '{}')) then raise exception 'The host is not available that day'; end if;
    day_name := trim(to_char(local_start, 'FMDay'));
    for r in select * from jsonb_array_elements(coalesce(av.weekly -> day_name, '[]'::jsonb)) loop
      if local_start::time >= (r ->> 'from')::time and local_end::time <= (r ->> 'to')::time and local_end::date = local_start::date then
        fits := true;
      end if;
    end loop;
    if not fits then raise exception 'That time is outside the host''s working hours'; end if;
  end if;

  st := case when et.price_minor > 0 then 'pending_payment' when et.requires_approval then 'pending_approval' else 'confirmed' end;
  insert into public.bookings (event_type_id, host_id, invitee_name, invitee_email, invitee_phone, answers, start_at, end_at, status, amount_minor, currency, payment_method)
  values (et.id, et.owner_id, trim(p_name), lower(trim(p_email)), p_phone, p_answers, p_start, p_start + make_interval(mins => et.duration_min), st, et.price_minor, et.currency, p_method)
  returning id into new_id;
  return new_id;
exception when exclusion_violation then
  raise exception 'Someone just booked this time. Please pick another.';
end;
$$;
grant execute on function public.create_booking(uuid, timestamptz, text, text, text, jsonb, text) to anon, authenticated;

-- Invitees cancel their own booking: they must give the email they booked with.
create or replace function public.cancel_booking(p_id uuid, p_email text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set status = 'cancelled'
   where id = p_id and lower(invitee_email) = lower(trim(p_email)) and status <> 'cancelled' and start_at > now();
  if not found then raise exception 'Booking not found, already cancelled, or already started'; end if;
end;
$$;
grant execute on function public.cancel_booking(uuid, text) to anon, authenticated;
