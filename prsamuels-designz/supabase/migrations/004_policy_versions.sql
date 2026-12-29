-- PRSamuels Designz: policy versions. Run this ONCE, after 003_my_orders.sql.
-- Supabase > SQL Editor > New query > paste all of this > Run.
--
-- It updates two functions. No table, order, request, chart or setting is changed
-- or removed. Everything runs as one step: if any line fails, nothing changes.
-- Do NOT run setup.sql, 001, 002 or 003 by themselves afterwards.

begin;

do $$ begin
  if to_regclass('public.order_tokens') is null then raise exception 'Run 003_my_orders.sql first, then this file.'; end if; end $$;

-- The policies have two versions: one for the text in the website files, and one
-- for the details the owner saves under Website > Legal. The website now sends both,
-- as "site+saved". The saved part must still match what is stored here, so nobody
-- can agree to details that have since changed. Both are kept with the order.
create or replace function public.check_sender(s jsonb, agreed jsonb, trap text, pass uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_variable
declare now_version text := nullif(s #>> '{legal,version}', ''); theirs text := trim(coalesce(agreed ->> 'version', '')); saved text := case when position('+' in theirs) > 0 then split_part(theirs, '+', 2) else theirs end; begin
  if coalesce(trap, '') <> '' then raise exception 'This could not be sent. Please call PRSamuels Designz.'; end if;
  if coalesce((s #>> '{orders,paused}')::boolean, false) then raise exception '%', coalesce(nullif(s #>> '{orders,message}', ''), 'New orders are paused for now. Please check back soon.'); end if;
  if (agreed ->> 'adult') is distinct from 'true' or theirs !~ '^[0-9A-Za-z.:-]{1,40}(\+[0-9A-Za-z.:-]{1,40})?$' then raise exception 'Please confirm that you are 18 or older and agree to the terms.'; end if;
  if now_version is not null and now_version <> saved then raise exception 'Our terms were updated while this page was open. Please read them and tick the box again.' using hint = 'terms'; end if;
  if coalesce(s #>> '{security,turnstile}', '') <> '' then
    delete from public.human_passes h where h.expires_at < now();
    delete from public.human_passes h where h.id = pass;
    if not found then raise exception 'Please complete the "I am human" check, then try again.' using hint = 'human'; end if;
  end if;
  return jsonb_build_object('version', theirs, 'adult', true, 'at', now()); end $$;

-- As before, but old spam-limit notes are now cleared on every tracking, not only
-- when one does not match.
create or replace function public.track_order(ref text, contact text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare o public.orders; me text := public.visitor(); key text := regexp_replace(regexp_replace(upper(coalesce(ref, '')), '[^A-Z0-9]', '', 'g'), '^PRS', ''); c text := trim(coalesce(contact, '')); ok boolean := false; begin
  if (select count(*) from public.attempts a where a.kind = 'track' and a.who = me and a.at > now() - interval '15 minutes') >= 10
    -- The short references of the first orders get a limit of their own, whoever is asking.
    or (length(key) = 4 and (select count(*) from public.attempts a where a.kind = 'track' and a.about = key and a.at > now() - interval '1 hour') >= 20) then
    raise exception 'Too many tries. Please wait 15 minutes, or call PRSamuels Designz.'; end if;
  delete from public.attempts where at < now() - interval '1 day';
  select * into o from public.orders where reference = 'PRS-' || key;
  if found and o.erased_at is null then
    if position('@' in c) > 0 then ok := lower(c) = lower(coalesce(o.customer ->> 'email', ''));
    else ok := length(public.phone_key(c)) >= 7 and public.phone_key(c) = public.phone_key(o.customer ->> 'phone'); end if;
  end if;
  if ok then return public.order_view(o); end if;
  insert into public.attempts (kind, who, about) values ('track', me, left(key, 12));
  return null; end $$;

revoke execute on function public.check_sender(jsonb, jsonb, text, uuid), public.track_order(text, text) from public, anon, authenticated;
grant execute on function public.track_order(text, text) to anon, authenticated;

commit;
notify pgrst, 'reload schema';
