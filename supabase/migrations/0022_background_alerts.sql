-- Zora: alerts reach the phone even when nobody has the app open.
-- Every 20 seconds the database (1) raises "starts in 10 minutes" for meetings and
-- (2) asks the site to send any waiting alerts to people's phones.
-- Run this in the Supabase SQL Editor after 0021. Safe to run again.

-- The two extensions this needs. If either line fails here, turn it on by hand:
-- Supabase → Database → Extensions → pg_cron and pg_net, then run this file again.
do $$ begin create extension if not exists pg_cron; exception when others then raise notice 'pg_cron: %', sqlerrm; end $$;
do $$ begin create extension if not exists pg_net; exception when others then raise notice 'pg_net: %', sqlerrm; end $$;

create or replace function public.hf_tick() returns text
language plpgsql security definer set search_path = public as $$
declare
  site text;
  waiting int;
begin
  perform public.hf_meeting_alerts();
  select count(*) into waiting from public.notifications where pushed_at is null and created_at > now() - interval '15 minutes';
  if waiting = 0 then return 'nothing waiting'; end if;
  -- The site saves its own address here the first time it sends an alert.
  select value into site from public.app_config where key = 'site_url';
  if site is null then return 'site address not known yet: open the app once'; end if;
  begin
    -- Give the site time to wake up and send (pg_net's default wait is too short for that).
    execute 'select net.http_post(url := $1, timeout_milliseconds := 20000)' using site || '/api/push/flush';
  exception when others then
    return 'pg_net is not on: ' || sqlerrm;
  end;
  return waiting || ' sent to ' || site;
end;
$$;
revoke all on function public.hf_tick() from public, anon, authenticated;
grant execute on function public.hf_tick() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('zora-meeting-alerts', 'zora-tick');
    -- Every 20 seconds: the first call after a quiet spell can fail on a stale connection
    -- between the database and the site, and the next run then delivers it.
    begin
      perform cron.schedule('zora-tick', '20 seconds', 'select public.hf_tick()');
    exception when others then
      perform cron.schedule('zora-tick', '* * * * *', 'select public.hf_tick()'); -- older pg_cron: every minute
    end;
  else
    raise notice 'pg_cron is not on, so nothing was scheduled';
  end if;
end;
$$;

-- What this shows should be one row: zora-tick, 20 seconds, active.
select jobname, schedule, active from cron.job where jobname = 'zora-tick';
