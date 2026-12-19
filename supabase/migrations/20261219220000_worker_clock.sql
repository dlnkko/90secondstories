-- The app's one-minute clock. It calls the worker only while something is unfinished, so an idle app costs nothing.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- The address and the secret live in Vault, never in this repository.
create function private.wake_worker() returns void
language plpgsql security definer set search_path = '' as $$
declare
  worker_url text;
  worker_secret text;
begin
  if not exists (select 1 from public.orders where emailed_at is null and paid_at > now() - interval '7 days')
    and not exists (select 1 from public.projects where payload ->> 'planStage' is not null) then
    return;
  end if;
  select decrypted_secret into worker_url from vault.decrypted_secrets where name = 'worker_url';
  select decrypted_secret into worker_secret from vault.decrypted_secrets where name = 'worker_secret';
  if worker_url is null or worker_secret is null then
    return;
  end if;
  perform net.http_get(
    url := worker_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || worker_secret),
    timeout_milliseconds := 20000
  );
end;
$$;
revoke execute on function private.wake_worker() from public, anon, authenticated;

create index projects_planning on public.projects (created_at) where payload ->> 'planStage' is not null;

select cron.schedule('wake-worker', '* * * * *', 'select private.wake_worker()');
