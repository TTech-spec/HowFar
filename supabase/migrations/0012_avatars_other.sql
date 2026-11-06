-- Profile photos + "Other" category text.
alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists industry_other text;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

-- Anyone can see photos; people can only upload/replace/delete in their own folder (<user id>/...).
drop policy if exists "avatars read" on storage.objects;
create policy "avatars read" on storage.objects for select using (bucket_id = 'avatars');
drop policy if exists "avatars insert own" on storage.objects;
create policy "avatars insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars update own" on storage.objects;
create policy "avatars update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars delete own" on storage.objects;
create policy "avatars delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Public booking page shows the host's photo.
drop function if exists public.public_profile(text);
create function public.public_profile(name text)
returns table (id uuid, full_name text, username text, timezone text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.username, p.timezone, p.avatar_url from public.profiles p where p.username = lower(name);
$$;
grant execute on function public.public_profile(text) to anon, authenticated;
