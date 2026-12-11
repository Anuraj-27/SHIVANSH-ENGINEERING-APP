-- Support persistently hiding and restoring auto-included product photos in the public Gallery
-- while keeping the underlying product photos intact on their product pages.

create table if not exists public.hidden_gallery_defaults (
  bundled_id text primary key,
  hidden_at timestamptz not null default now()
);

do $$
declare
  constraint_rec record;
begin
  for constraint_rec in
    select conname
    from pg_constraint
    where conrelid = 'public.hidden_gallery_defaults'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ~* '\ybundled_id\y'
  loop
    execute format('alter table public.hidden_gallery_defaults drop constraint %I', constraint_rec.conname);
  end loop;
end $$;

alter table public.hidden_gallery_defaults
  add constraint hidden_gallery_defaults_bundled_id_check check (
    bundled_id ~ '^(gal|product-processing-line|product-equipment)-[a-z0-9-]+$'
    and length(bundled_id) <= 180
  );

alter table public.hidden_gallery_defaults enable row level security;

grant usage on schema public to service_role;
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
