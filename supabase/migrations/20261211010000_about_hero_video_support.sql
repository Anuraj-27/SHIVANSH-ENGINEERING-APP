-- Support the dedicated About Us hero video slot in public.website_media
-- and ensure the public website-media Storage bucket permits MP4 uploads up to 50 MB.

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
      'facilities',
      'about_hero_video'
    )
  );

grant usage on schema public to service_role;
grant select, insert, update on table public.website_media to service_role;
grant execute on function public.set_website_media_updated_at() to service_role;

-- Allow MP4 uploads up to 50 MB in the existing website-media bucket without restricting existing image types.
update storage.buckets
set
  file_size_limit = greatest(coalesce(file_size_limit, 0), 52428800),
  allowed_mime_types = case
    when allowed_mime_types is null then null
    when 'video/mp4' = any(allowed_mime_types) then allowed_mime_types
    else array_append(allowed_mime_types, 'video/mp4')
  end
where id = 'website-media';

notify pgrst, 'reload schema';
