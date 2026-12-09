-- Enable server-side gallery removal (unpublishing uploaded rows and persistently hiding bundled gallery defaults).

grant usage on schema public to service_role;
grant select, insert, update on table public.website_media to service_role;
grant execute on function public.set_website_media_updated_at() to service_role;

create table if not exists public.hidden_gallery_defaults (
  bundled_id text primary key check (
    bundled_id ~ '^gal-[a-z0-9-]+$'
    and length(bundled_id) <= 64
  ),
  hidden_at timestamptz not null default now()
);

alter table public.hidden_gallery_defaults enable row level security;

revoke all on table public.hidden_gallery_defaults from anon, authenticated;
grant select on table public.hidden_gallery_defaults to anon, authenticated;
grant select, insert, update, delete on table public.hidden_gallery_defaults to service_role;

drop policy if exists "Allow public read of hidden bundled gallery defaults" on public.hidden_gallery_defaults;
create policy "Allow public read of hidden bundled gallery defaults"
  on public.hidden_gallery_defaults
  for select
  to anon, authenticated
  using (true);

notify pgrst, 'reload schema';

