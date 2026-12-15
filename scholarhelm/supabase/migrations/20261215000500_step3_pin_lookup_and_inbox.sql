-- ScholarHelm JA - Step 3: the PIN Edge Function reads the stored public
-- key and PIN hash of one phone when checking an unlock (service key only).
create or replace function public.pin_lookup(p_device uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('public_key', p.public_key, 'pin_hash', p.pin_hash)
    from private.trusted_phones p
   where p.id = p_device and p.kind = 'pin' and p.revoked_at is null and p.expires_at > now()
     and p.wrapping_key is not null and p.pin_hash is not null
$$;
revoke all on function public.pin_lookup(uuid) from public, anon, authenticated;
grant execute on function public.pin_lookup(uuid) to service_role;

-- The upload check decodes PNG and JPEG only; the inbox takes those and PDF.
update storage.buckets set allowed_mime_types = array['image/png', 'image/jpeg', 'application/pdf'] where id = 'inbox';

-- Found while building step 3: the request guard runs before EVERY API
-- request, including the server's own (service key) requests from Edge
-- Functions, but the service role could not use its schema, so every
-- Edge Function call to the database API failed ("permission denied for
-- schema api_guard"). send-push was affected too.
grant usage on schema api_guard to service_role;
grant execute on function api_guard.pre_request() to service_role;
