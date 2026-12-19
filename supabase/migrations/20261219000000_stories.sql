-- The film itself. Only the server (service role) reads or writes it.
create table public.projects (
  id text primary key,
  owner_id text not null,
  title text not null default '',
  style text not null default 'pixar',
  payload jsonb not null,
  lease_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_generating on public.projects (id) where (payload ->> 'keepGenerating') = 'true';

-- The sale. Kept apart from the film, so saving an email never races the worker saving the film.
create table public.orders (
  story_id text primary key references public.projects (id) on delete cascade,
  payment_id text not null unique,
  paid_at timestamptz not null default now(),
  started_at timestamptz,
  email text,
  emailed_at timestamptz,
  alerted_at timestamptz
);

alter table public.projects enable row level security;
alter table public.orders enable row level security;
revoke all on public.projects, public.orders from anon, authenticated;

create function public.worker_active() returns setof text
language sql stable set search_path = '' as $$
  select id from public.projects where (payload ->> 'keepGenerating') = 'true' order by updated_at limit 50;
$$;

create function public.worker_claim(p_id text, p_seconds integer) returns jsonb
language sql set search_path = '' as $$
  update public.projects set lease_until = now() + make_interval(secs => p_seconds)
  where id = p_id and (lease_until is null or lease_until < now())
  returning payload;
$$;

create function public.worker_save(p_id text, p_payload jsonb, p_lease_seconds integer) returns void
language sql set search_path = '' as $$
  update public.projects set
    payload = p_payload,
    title = coalesce(p_payload ->> 'title', title),
    updated_at = now(),
    lease_until = case when p_lease_seconds > 0 then now() + make_interval(secs => p_lease_seconds) end
  where id = p_id;
$$;

revoke execute on function public.worker_active(), public.worker_claim(text, integer), public.worker_save(text, jsonb, integer)
  from public, anon, authenticated;
grant execute on function public.worker_active(), public.worker_claim(text, integer), public.worker_save(text, jsonb, integer)
  to service_role;
