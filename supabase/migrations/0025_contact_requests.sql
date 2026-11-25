-- Zora: adding someone who is on Zora sends them a request. They accept (or not), and the
-- person who added them sees the answer. Both sides get a notification on their phone.
-- Run this in the Supabase SQL Editor after 0024. Safe to run again.

alter table public.contacts
  add column if not exists status text check (status in ('pending', 'accepted', 'declined')),
  add column if not exists owner_name text,
  add column if not exists answered_at timestamptz;

-- The person who was added can see the request addressed to them (by email or by username).
drop policy if exists "People see requests to add them" on public.contacts;
create policy "People see requests to add them" on public.contacts for select
  using (status is not null and lower(email) in (public.my_email(), public.my_tag()));

-- A new contact that points at a Zora account becomes a request, and that person is told.
create or replace function public.hf_contact_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who uuid;
begin
  if new.status is not null then return new; end if; -- already decided (e.g. the contact made for the other side)
  who := public.hf_user_by_email(new.email);
  if who is null or who = new.owner_id then return new; end if;
  new.status := 'pending';
  new.owner_name := coalesce((select nullif(full_name, '') from public.profiles where id = new.owner_id), 'Someone');
  perform public.hf_push(who, 'request', new.owner_name || ' wants to add you', 'Tap to accept or decline.', '/people');
  return new;
end;
$$;
drop trigger if exists hf_contact_request on public.contacts;
create trigger hf_contact_request before insert on public.contacts
  for each row execute function public.hf_contact_request();

-- Accept or decline a request addressed to me. Accepting also puts the sender in my People.
create or replace function public.answer_contact(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  c public.contacts;
  me_name text;
  their_tag text;
begin
  select * into c from public.contacts where id = p_id;
  if not found or c.status is null or lower(c.email) not in (public.my_email(), coalesce(public.my_tag(), '')) then
    raise exception 'Request not found';
  end if;
  update public.contacts set status = case when p_accept then 'accepted' else 'declined' end, answered_at = now() where id = p_id;
  select coalesce(nullif(full_name, ''), 'They') into me_name from public.profiles where id = auth.uid();
  if p_accept then
    perform public.hf_push(c.owner_id, 'reply', me_name || ' accepted your request', 'You can now meet and call them.', '/people/' || c.id);
    -- Put the sender in my People too (by their username, so I never see their email).
    select lower(username) || '@zora.user' into their_tag from public.profiles where id = c.owner_id and username is not null;
    if not exists (select 1 from public.contacts x where x.owner_id = auth.uid() and (lower(x.email) = their_tag or lower(x.name) = lower(coalesce(c.owner_name, '')))) then
      insert into public.contacts (owner_id, name, email, status, owner_name, answered_at)
      values (auth.uid(), coalesce(c.owner_name, 'Someone'), their_tag, 'accepted', me_name, now());
    end if;
  else
    perform public.hf_push(c.owner_id, 'reply', me_name || ' declined your request', null, '/people/' || c.id);
  end if;
end;
$$;
grant execute on function public.answer_contact(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
