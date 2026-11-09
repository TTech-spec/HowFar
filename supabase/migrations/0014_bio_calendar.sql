-- Host bio on the booking page + calendar busy times (iCal link).
alter table public.profiles
  add column if not exists headline text check (char_length(headline) <= 80),
  add column if not exists bio text check (char_length(bio) <= 600),
  add column if not exists languages text check (char_length(languages) <= 80),
  add column if not exists website text check (char_length(website) <= 200),
  -- Secret iCal address of the host's own calendar. Read only on the server; never public.
  add column if not exists calendar_ics_url text check (calendar_ics_url is null or calendar_ics_url ~ '^https://');

drop function if exists public.public_profile(text);
create function public.public_profile(name text)
returns table (id uuid, full_name text, username text, timezone text, avatar_url text, headline text, bio text, languages text, website text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.username, p.timezone, p.avatar_url, p.headline, p.bio, p.languages, p.website
  from public.profiles p where p.username = lower(name);
$$;
grant execute on function public.public_profile(text) to anon, authenticated;
