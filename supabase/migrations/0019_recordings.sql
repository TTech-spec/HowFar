-- Zora: call recordings. The host records in their browser; the file is kept privately.
-- Run this in the Supabase SQL Editor after 0018.

alter table public.meetings
  add column if not exists recording_path text,
  add column if not exists recording_secs int;

-- A private bucket: files live under <host id>/<room>-<time>.webm.
insert into storage.buckets (id, name, public)
values ('recordings', 'recordings', false)
on conflict (id) do update set public = false;

drop policy if exists "recordings read own" on storage.objects;
create policy "recordings read own" on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "recordings insert own" on storage.objects;
create policy "recordings insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "recordings delete own" on storage.objects;
create policy "recordings delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
