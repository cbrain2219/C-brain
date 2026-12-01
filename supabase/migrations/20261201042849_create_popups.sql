create table public.popups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  image_path text not null unique
    check (image_path ~ '^popups/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|avif)$'),
  image_name text not null
    check (btrim(image_name) <> '' and char_length(image_name) <= 255),
  link_type text,
  internal_path text,
  product_id uuid references public.products(id) on delete set null,
  external_url text,
  placement_all boolean not null default false,
  placement_keys text[] not null default array['home']::text[],
  start_at timestamptz not null,
  end_at timestamptz not null,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp() check (isfinite(updated_at)),
  constraint popups_valid_period check (
    isfinite(start_at) and isfinite(end_at) and end_at > start_at
  ),
  constraint popups_valid_link check ((
    case link_type
      when 'page' then internal_path is not null
        and left(internal_path, 1) = '/' and left(internal_path, 2) <> '//'
        and position(chr(92) in internal_path) = 0
        and internal_path !~ '[[:space:][:cntrl:]]'
        and product_id is null and external_url is null
      when 'product' then internal_path is null and external_url is null
      when 'external' then external_url is not null
        and external_url ~* '^https?://[^[:space:][:cntrl:]]+$'
        and internal_path is null and product_id is null
      else link_type is null and internal_path is null and product_id is null and external_url is null
    end
  ) is true),
  constraint popups_valid_placement check (
    array_position(placement_keys, null) is null
    and placement_keys <@ array[
      'home', 'about', 'portfolio', 'customer-review', 'order',
      'faq-guide', 'blog', 'report', 'notice'
    ]::text[]
    and (placement_all or cardinality(placement_keys) > 0)
  )
);

create function public.set_popups_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;

create trigger popups_set_updated_at
before update on public.popups
for each row
execute function public.set_popups_updated_at();

alter table public.popups enable row level security;

create policy "public select active popups"
on public.popups
for select
to anon
using (ended_at is null and start_at <= now() and now() < end_at);

create policy "admins manage popups"
on public.popups
for all
to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

revoke all privileges on table public.popups from public, anon, authenticated;
grant select (
  id, created_at, image_path, link_type, internal_path, product_id, external_url,
  placement_all, placement_keys
) on public.popups to anon;
grant select, insert, update, delete on public.popups to authenticated;
grant all privileges on public.popups to service_role;

create function public.end_popup(
  p_popup_id uuid,
  p_expected_updated_at timestamptz default null
)
returns setof public.popups
language sql
security invoker
set search_path = ''
as $$
  update public.popups
  set ended_at = now()
  where id = p_popup_id
    and ended_at is null and now() < end_at
    and (p_expected_updated_at is null or updated_at = p_expected_updated_at)
  returning *;
$$;

create function public.reopen_popup(
  p_popup_id uuid,
  p_expected_updated_at timestamptz default null
)
returns setof public.popups
language sql
security invoker
set search_path = ''
as $$
  update public.popups
  set ended_at = null
  where id = p_popup_id
    and ended_at is not null and now() < end_at
    and (p_expected_updated_at is null or updated_at = p_expected_updated_at)
  returning *;
$$;

revoke all on function public.end_popup(uuid, timestamptz), public.reopen_popup(uuid, timestamptz)
  from public, anon, authenticated;
grant execute on function public.end_popup(uuid, timestamptz), public.reopen_popup(uuid, timestamptz)
  to authenticated;

update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'image/avif')
where id = 'public-assets'
  and not ('image/avif' = any(allowed_mime_types));

notify pgrst, 'reload schema';
