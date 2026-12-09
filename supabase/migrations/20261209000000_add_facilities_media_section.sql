-- Allow 'facilities' as a website_media section while preserving all existing records and RLS policies.

do $$
declare
  constraint_rec record;
begin
  for constraint_rec in
    select conname
    from pg_constraint
    where conrelid = 'public.website_media'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ~* '\ysection\y'
  loop
    execute format('alter table public.website_media drop constraint %I', constraint_rec.conname);
  end loop;
end $$;

alter table public.website_media
  add constraint website_media_section_check check (
    section in (
      'homepage_showcase',
      'homepage_hero',
      'gallery',
      'processing_line',
      'equipment',
      'facilities'
    )
  );
