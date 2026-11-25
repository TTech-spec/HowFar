-- Zora: lock-screen alerts that match the design (short bold title, one line under it, two buttons),
-- and the "due tomorrow" nudge for items.
-- Run this in the Supabase SQL Editor after 0025. Safe to run again.

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('booked', 'cancelled', 'joined', 'message', 'starting', 'request', 'invite', 'reply', 'moved', 'calling', 'item'));

-- The request alert now carries which request it is, so Accept works straight from the lock screen.
create or replace function public.hf_contact_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who uuid;
begin
  if new.status is not null then return new; end if;
  who := public.hf_user_by_email(new.email);
  if who is null or who = new.owner_id then return new; end if;
  new.status := 'pending';
  new.owner_name := coalesce((select nullif(full_name, '') from public.profiles where id = new.owner_id), 'Someone');
  perform public.hf_push(who, 'request', new.owner_name || ' wants to add you', 'Accept to meet and call each other on Zora.', '/people?request=' || new.id);
  return new;
end;
$$;

-- "Due tomorrow": one nudge per item, to whoever has to do it.
alter table public.items add column if not exists nudged_on date;

create or replace function public.hf_item_nudges() returns int
language plpgsql security definer set search_path = public as $$
declare
  i record;
  who uuid;
  n int := 0;
begin
  for i in select * from public.items where done_at is null and due_on = current_date + 1 and nudged_on is null loop
    who := coalesce(public.hf_user_by_email(i.assignee_email), case when i.assignee_name is null then i.owner_id end);
    update public.items set nudged_on = current_date where id = i.id;
    if who is not null and public.hf_wants(who, 'meetings') then
      insert into public.notifications (user_id, kind, title, body, href) values (who, 'item', 'Due tomorrow', i.title, '/items?item=' || i.id);
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;
revoke all on function public.hf_item_nudges() from public, anon, authenticated;
grant execute on function public.hf_item_nudges() to service_role;

-- The background job also sends the item nudges.
create or replace function public.hf_tick() returns text
language plpgsql security definer set search_path = public as $$
declare
  site text;
  waiting int;
begin
  perform public.hf_meeting_alerts();
  perform public.hf_item_nudges();
  select count(*) into waiting from public.notifications where pushed_at is null and created_at > now() - interval '15 minutes';
  if waiting = 0 then return 'nothing waiting'; end if;
  select value into site from public.app_config where key = 'site_url';
  if site is null then return 'site address not known yet: open the app once'; end if;
  begin
    execute 'select net.http_post(url := $1, timeout_milliseconds := 20000)' using site || '/api/push/flush';
  exception when others then
    return 'pg_net is not on: ' || sqlerrm;
  end;
  return waiting || ' sent to ' || site;
end;
$$;

notify pgrst, 'reload schema';
