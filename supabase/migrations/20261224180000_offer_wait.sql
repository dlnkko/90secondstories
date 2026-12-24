-- The offer now waits 30 minutes instead of 15, so it doesn't reach someone who is still paying.
create or replace function public.offers_due() returns setof public.checkouts
language sql stable set search_path = '' as $$
  select c.* from public.checkouts c
  where c.offer_sent_at is null and c.stopped_at is null and c.offer_tries < 5
    and c.opened_at between now() - interval '1 day' and now() - interval '30 minutes'
    and not exists (select 1 from public.orders o where o.story_id = c.story_id)
  order by c.opened_at limit 20;
$$;
