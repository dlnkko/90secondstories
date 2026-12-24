-- Everyone who left an email and opened the payment page. Whoever doesn't pay gets one email with a lower price.
-- Kept apart from the film, like orders, so it never races the worker saving the film.
create table public.checkouts (
  story_id text primary key references public.projects (id) on delete cascade,
  email text not null,
  opened_at timestamptz not null default now(),
  -- The lower price, saved just before its email goes out. From then on it is this story's price.
  offer_usd integer,
  offer_sent_at timestamptz,
  offer_tries integer not null default 0,
  -- They asked for no offers, on the payment form or from the email.
  stopped_at timestamptz
);
create index checkouts_email on public.checkouts (email);

alter table public.checkouts enable row level security;
revoke all on public.checkouts from anon, authenticated;
grant select, insert, update, delete on public.checkouts to service_role;

-- Offers that are due: 15 minutes after the payment page, unpaid, for at most a day.
create function public.offers_due() returns setof public.checkouts
language sql stable set search_path = '' as $$
  select c.* from public.checkouts c
  where c.offer_sent_at is null and c.stopped_at is null and c.offer_tries < 5
    and c.opened_at between now() - interval '1 day' and now() - interval '15 minutes'
    and not exists (select 1 from public.orders o where o.story_id = c.story_id)
  order by c.opened_at limit 20;
$$;
revoke execute on function public.offers_due() from public, anon, authenticated;
grant execute on function public.offers_due() to service_role;

-- The same clock as before, which now also wakes the worker for an offer.
create or replace function private.wake_worker() returns void
language plpgsql security definer set search_path = '' as $$
declare
  worker_url text;
  worker_secret text;
begin
  if not exists (select 1 from public.orders where emailed_at is null and paid_at > now() - interval '7 days')
    and not exists (select 1 from public.projects where payload ->> 'planStage' is not null)
    and not exists (select 1 from public.offers_due()) then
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
