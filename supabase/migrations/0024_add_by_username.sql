-- Zora: add people by their Zora username (@tolu) instead of an email address.
-- A person added this way is stored with the address "<username>@zora.user", which stands for
-- their account without showing anyone their real email.
-- Run this in the Supabase SQL Editor after 0023. Safe to run again.

create or replace function public.my_tag() returns text
language sql stable security definer set search_path = public as $$
  select lower(username) || '@zora.user' from public.profiles where id = auth.uid() and username is not null
$$;
grant execute on function public.my_tag() to authenticated;

-- Finding the account behind an address now understands usernames too (used by every alert).
create or replace function public.hf_user_by_email(p_email text) returns uuid
language sql stable security definer set search_path = public as $$
  select case
    when p_email is null then null
    when lower(p_email) like '%@zora.user' then (select id from public.profiles where username = split_part(lower(p_email), '@', 1) limit 1)
    else (select id from public.profiles where lower(email) = lower(p_email) limit 1)
  end
$$;

create or replace function public.invited_to(p_room text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.meeting_invites i where i.room = p_room and lower(i.email) in (public.my_email(), public.my_tag()))
$$;

drop policy if exists "Invitees see their invites by username" on public.meeting_invites;
create policy "Invitees see their invites by username" on public.meeting_invites for select using (lower(email) = public.my_tag());
drop policy if exists "Invitees answer their invites by username" on public.meeting_invites;
create policy "Invitees answer their invites by username" on public.meeting_invites for update using (lower(email) = public.my_tag()) with check (lower(email) = public.my_tag());

drop policy if exists "Asked people see requests by username" on public.meet_requests;
create policy "Asked people see requests by username" on public.meet_requests for select using (lower(to_email) = public.my_tag());
drop policy if exists "Asked people answer requests by username" on public.meet_requests;
create policy "Asked people answer requests by username" on public.meet_requests for update using (lower(to_email) = public.my_tag()) with check (lower(to_email) = public.my_tag());

drop policy if exists "Assignees see their items by username" on public.items;
create policy "Assignees see their items by username" on public.items for select using (lower(assignee_email) = public.my_tag());
drop policy if exists "Assignees tick their items by username" on public.items;
create policy "Assignees tick their items by username" on public.items for update using (lower(assignee_email) = public.my_tag()) with check (lower(assignee_email) = public.my_tag());

notify pgrst, 'reload schema';
