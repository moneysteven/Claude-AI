-- 20261201000900_storage.sql
-- Private storage buckets and who may use them.
--   quote-photos    photo of the opening sent with a website quote (JPEG/PNG/WebP/HEIC, max 10 MB).
--                   The website (anon) may only UPLOAD, only as incoming/<name>.<jpg|jpeg|png|
--                   webp|heic|heif>, and can never read or list. Staff read photos of quotes
--                   they can see.
--   visit-photos    installer photos from site visits (private, JPEG/PNG/WebP/HEIC, max 10 MB),
--                   stored as <site_visit_id>/<file> (enforced on visit_photos.storage_path).
--   job-signatures  customer sign-off on install (private, PNG/JPEG/WebP, max 2 MB), stored as
--                   <job id>/<file> (enforced on jobs.signature_path).
-- None of the buckets is public, and none accepts SVG or other types that can carry script.
-- Website uploads to quote-photos/incoming/ that never become a quote are deleted after 24
-- hours by the cleanup-quote-photos Edge Function (supabase/functions/cleanup-quote-photos),
-- run every hour by pg_cron (see 20261201001200_maintenance.sql).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('quote-photos', 'quote-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('visit-photos', 'visit-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('job-signatures', 'job-signatures', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- One policy per role and command (advisor lint 0006).

-- Website visitors: upload only, only into quote-photos/incoming/<file>.
create policy hs_anon_insert on storage.objects for insert to anon
  with check (
    bucket_id = 'quote-photos'
    and name ~* '^incoming/[A-Za-z0-9][A-Za-z0-9._-]*\.(jpe?g|png|webp|heic|heif)$'
    and name not like '%..%'
  );

-- Staff: read files attached to records they can see (RLS on those tables applies). The
-- paths on those records cannot be pointed at other files: quotes.photo_path is set only by
-- the website RPC (app.guard_quotes), visit_photos.storage_path and jobs.signature_path must
-- sit in their own visit's / job's folder (CHECK constraints).
create policy hs_staff_select on storage.objects for select to authenticated
  using (
    (bucket_id = 'quote-photos' and (
        (select app.is_all_branch())
        or exists (select 1 from public.quotes q where q.photo_path = objects.name)))
    or (bucket_id = 'visit-photos' and (
        (select app.is_all_branch())
        or exists (select 1 from public.visit_photos p where p.storage_path = objects.name)
        or (owner_id = (select auth.uid())::text and (select app.is_active_staff()))))
    or (bucket_id = 'job-signatures' and (
        (select app.is_all_branch())
        or exists (select 1 from public.jobs j where j.signature_path = objects.name)
        or (owner_id = (select auth.uid())::text and (select app.is_active_staff()))))
  );

-- Staff: upload into the three buckets (active accounts only). Visit photos and signatures go
-- only into the folder of a visit / job the uploader can see (RLS on site_visits / jobs
-- applies), so nobody can drop files into another branch's records.
create policy hs_staff_insert on storage.objects for insert to authenticated
  with check (
    (select app.is_active_staff())
    and (bucket_id = 'quote-photos'
      or (bucket_id = 'visit-photos'
          and exists (select 1 from public.site_visits v where v.id::text = split_part(objects.name, '/', 1)))
      or (bucket_id = 'job-signatures'
          and exists (select 1 from public.jobs j where j.id::text = split_part(objects.name, '/', 1))))
  );

-- Staff: replace their own uploads (a moved file must still sit in a visible visit's / job's
-- folder); the owner may replace any.
create policy hs_staff_update on storage.objects for update to authenticated
  using (
    bucket_id in ('quote-photos', 'visit-photos', 'job-signatures')
    and ((select app.is_owner()) or (owner_id = (select auth.uid())::text and (select app.is_active_staff())))
  )
  with check (
    bucket_id in ('quote-photos', 'visit-photos', 'job-signatures')
    and ((select app.is_owner())
    or (owner_id = (select auth.uid())::text and (select app.is_active_staff())
        and (bucket_id = 'quote-photos'
          or (bucket_id = 'visit-photos'
              and exists (select 1 from public.site_visits v where v.id::text = split_part(objects.name, '/', 1)))
          or (bucket_id = 'job-signatures'
              and exists (select 1 from public.jobs j where j.id::text = split_part(objects.name, '/', 1))))))
  );

-- Delete: the owner, or the person who uploaded it.
create policy hs_staff_delete on storage.objects for delete to authenticated
  using (
    bucket_id in ('quote-photos', 'visit-photos', 'job-signatures')
    and ((select app.is_owner()) or (owner_id = (select auth.uid())::text and (select app.is_active_staff())))
  );
