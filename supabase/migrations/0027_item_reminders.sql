-- Zora: "Remind me" on an item. The reminder arrives on the phone on the chosen day.
-- Run this in the Supabase SQL Editor after 0026. Safe to run again.

alter table public.items add column if not exists remind_on date;

create or replace function public.hf_item_nudges() returns int
language plpgsql security definer set search_path = public as $$
declare
  i record;
  who uuid;
  n int := 0;
begin
  -- Due tomorrow: one nudge per item, to whoever has to do it.
  for i in select * from public.items where done_at is null and due_on = current_date + 1 and nudged_on is null loop
    who := coalesce(public.hf_user_by_email(i.assignee_email), case when i.assignee_name is null then i.owner_id end);
    update public.items set nudged_on = current_date where id = i.id;
    if who is not null and public.hf_wants(who, 'meetings') then
      insert into public.notifications (user_id, kind, title, body, href) values (who, 'item', 'Due tomorrow', i.title, '/items?item=' || i.id);
      n := n + 1;
    end if;
  end loop;
  -- "Remind me": the person who asked is reminded on that day, once.
  for i in select * from public.items where done_at is null and remind_on is not null and remind_on <= current_date loop
    update public.items set remind_on = null where id = i.id;
    insert into public.notifications (user_id, kind, title, body, href) values (i.owner_id, 'item', 'Reminder', i.title, '/items?item=' || i.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.hf_item_nudges() from public, anon, authenticated;
grant execute on function public.hf_item_nudges() to service_role;

notify pgrst, 'reload schema';
