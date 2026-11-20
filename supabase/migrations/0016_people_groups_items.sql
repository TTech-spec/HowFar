-- HowFar: the redesigned app — people, groups, invites, "ask to meet" requests and items.
-- Run this in the Supabase SQL Editor after 0015.

-- Meetings gain what the new create flow collects.
alter table public.meetings
  add column if not exists duration_min int not null default 30,
  add column if not exists purpose text,
  add column if not exists agenda jsonb not null default '[]',     -- [{ "title": "...", "mins": 10, "state": "covered" | "moved" | null }]
  add column if not exists decisions jsonb not null default '[]',  -- ["...", "..."], the recap anyone can fix
  add column if not exists repeats text not null default 'never' check (repeats in ('never', 'daily', 'weekly', 'monthly')),
  add column if not exists share_by_link boolean not null default true,
  add column if not exists group_id uuid,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancel_note text;

-- People: your own contact list (they don't need an account).
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  email text,
  phone text,
  created_at timestamptz not null default now()
);
create unique index if not exists contacts_owner_email on public.contacts (owner_id, lower(email)) where email is not null;
alter table public.contacts enable row level security;
drop policy if exists "Owners manage their contacts" on public.contacts;
create policy "Owners manage their contacts" on public.contacts for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Groups: private lists only you see.
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
alter table public.groups enable row level security;
drop policy if exists "Owners manage their groups" on public.groups;
create policy "Owners manage their groups" on public.groups for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  contact_id uuid not null references public.contacts (id) on delete cascade,
  unique (group_id, contact_id)
);
alter table public.group_members enable row level security;
drop policy if exists "Owners manage their group members" on public.group_members;
create policy "Owners manage their group members" on public.group_members for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- The signed-in person's email, for matching invites sent to it.
create or replace function public.my_email() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

-- Who is invited to a meeting, and what they said.
create table if not exists public.meeting_invites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade, -- the host
  room text not null references public.meetings (room) on delete cascade,
  contact_id uuid references public.contacts (id) on delete set null,
  name text not null,
  email text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  suggested_for timestamptz,   -- "can't make it, how about…"
  responded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists meeting_invites_room on public.meeting_invites (room);
create index if not exists meeting_invites_email on public.meeting_invites (lower(email));
alter table public.meeting_invites enable row level security;
drop policy if exists "Hosts manage invites" on public.meeting_invites;
create policy "Hosts manage invites" on public.meeting_invites for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "Invitees see their invites" on public.meeting_invites;
create policy "Invitees see their invites" on public.meeting_invites for select using (lower(email) = public.my_email());
drop policy if exists "Invitees answer their invites" on public.meeting_invites;
create policy "Invitees answer their invites" on public.meeting_invites for update using (lower(email) = public.my_email()) with check (lower(email) = public.my_email());

-- Invitees can read the meeting they were invited to.
create or replace function public.invited_to(p_room text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.meeting_invites i where i.room = p_room and lower(i.email) = public.my_email())
$$;
grant execute on function public.invited_to(text) to authenticated;
drop policy if exists "Invitees read their meetings" on public.meetings;
create policy "Invitees read their meetings" on public.meetings for select using (public.invited_to(room));

-- "Ask someone to meet": you offer times, they pick one.
create table if not exists public.meet_requests (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles (id) on delete cascade,
  from_name text not null,
  to_contact_id uuid references public.contacts (id) on delete set null,
  to_name text not null,
  to_email text,
  about text,
  duration_min int not null default 30,
  options timestamptz[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  picked_for timestamptz,
  room text,
  created_at timestamptz not null default now()
);
alter table public.meet_requests enable row level security;
drop policy if exists "Askers manage their requests" on public.meet_requests;
create policy "Askers manage their requests" on public.meet_requests for all using (auth.uid() = from_id) with check (auth.uid() = from_id);
drop policy if exists "Asked people see requests" on public.meet_requests;
create policy "Asked people see requests" on public.meet_requests for select using (lower(to_email) = public.my_email());
drop policy if exists "Asked people answer requests" on public.meet_requests;
create policy "Asked people answer requests" on public.meet_requests for update using (lower(to_email) = public.my_email()) with check (lower(to_email) = public.my_email());

-- Items: what was promised in a meeting. assignee_name null = yours.
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  room text references public.meetings (room) on delete set null,
  meeting_title text,
  title text not null,
  assignee_name text,
  due_on date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.items enable row level security;
drop policy if exists "Owners manage their items" on public.items;
create policy "Owners manage their items" on public.items for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
