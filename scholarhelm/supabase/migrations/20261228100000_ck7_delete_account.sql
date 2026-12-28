-- Checkpoint 7 (owner, Monday 28 December 2026): "Add a "Delete my account" flow in Settings
-- (Apple requires it)."
--
-- Anyone signed in can delete their own sign-in account from Settings, without emailing
-- anyone. The app asks them to confirm it is them (password, authenticator code, or a fresh
-- Google or Apple sign-in), to type DELETE, and to confirm once more. Then:
--
--   1. public.delete_my_account('DELETE') (this file), as the person, removes everything that
--      is theirs alone and keeps the school's records:
--        removed: devices and passkeys (remembered phones, Face ID unlock, phone PIN), push
--          subscriptions, their notifications and read marks, personal settings (the bus
--          switch), My Bus Zone, "notify me" bus requests, a parent's links to children, a
--          student's login on their student record, their roles at every school;
--        kept (they belong to the school, under the school's own retention rules): attendance,
--          marks, reports, messages, notes, consents and data requests already made, and the
--          audit log. Where those records name the person, the name now reads "Deleted account".
--   2. The Edge Function delete-account then deletes the sign-in itself (Supabase Auth admin
--      API, with the service key that only the server holds). That ends every sign-in at once:
--      Supabase deletes the sessions and refresh tokens with the account.
--
-- Rules:
--   - Only the person themselves, after a fresh proof (under 5 minutes, private.require_fresh_sign_in).
--   - The last school admin of a school cannot delete their account until another admin exists.
--   - Demo accounts (profiles.is_demo) are never deleted: the answer is "Demo account: nothing
--     was deleted", and the attempt is written in the audit log.
--   - At most 5 tries an hour per person.
--   - Linked parents are told when a student deletes their login; the school's admins are told
--     when a parent or a member of staff deletes their account (as the existing safety notices do).
--   - The audit log gets one row per school with ids and roles only (no name, email or phone),
--     and the rows written by the audit trigger during the deletion keep ids only.
--
-- The exact wording of what the school keeps is [Awaiting attorney] (docs/CHANGES-2026-12-28-checkpoint7.md).

-- ---------------------------------------------------------------
-- 1. Which accounts were deleted (ids only), so a sign-in that is still
--    open somewhere is refused at once, and a failed Auth delete can be retried.
-- ---------------------------------------------------------------
create table private.account_deletions (
  user_id uuid primary key,
  roles text[] not null default '{}',
  requested_at timestamptz not null default now(),
  auth_deleted_at timestamptz
);
revoke all on private.account_deletions from public, anon, authenticated;

-- A deleted account gets nothing more from any server function, even with a
-- token that has not expired yet (tokens live up to an hour).
create or replace function private.require_signed_in()
returns uuid language plpgsql stable set search_path = ''
as $$
declare v uuid := auth.uid();
begin
  if v is null then perform private.fail('not_signed_in'); end if;
  if exists (select 1 from private.account_deletions d where d.user_id = v) then perform private.fail('not_signed_in'); end if;
  return v;
end;
$$;

-- ---------------------------------------------------------------
-- 2. The profile stays when the sign-in goes, so the school's records that
--    name the person (attendance taken by, messages sent by, ...) are kept.
--    Before, profiles.id cascaded from auth.users and the school's records
--    would have blocked any account deletion.
-- ---------------------------------------------------------------
alter table public.profiles drop constraint profiles_id_fkey;

-- When a sign-in is deleted (by delete-account, or by Steven Scale Solutions
-- in the Supabase dashboard), its profile goes too if nothing refers to it;
-- otherwise it is kept as "Deleted account" with no contact details.
create or replace function private.on_auth_user_deleted()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update private.account_deletions set auth_deleted_at = now() where user_id = old.id;
  perform set_config('app.account_deletion', 'on', true);
  begin
    delete from public.profiles where id = old.id;
  exception when foreign_key_violation then
    update public.profiles
       set first_name = 'Deleted', last_name = 'account', phone = null, email = null,
           deleted_at = coalesce(deleted_at, now())
     where id = old.id;
  end;
  perform set_config('app.account_deletion', '', true);
  return old;
end;
$$;
revoke all on function private.on_auth_user_deleted() from public, anon, authenticated;
create trigger scholarhelm_account_deleted after delete on auth.users
  for each row execute function private.on_auth_user_deleted();

-- ---------------------------------------------------------------
-- 3. A guardian link removed because the parent deleted their account.
-- ---------------------------------------------------------------
alter table public.guardian_links drop constraint guardian_links_removed_how_check;
alter table public.guardian_links add constraint guardian_links_removed_how_check
  check (removed_how is null or removed_how in ('parent', 'student_request', 'admin_emergency', 'school', 'account_deleted'));

-- ---------------------------------------------------------------
-- 4. The audit trigger keeps ids only while an account is being deleted,
--    so the log never gets a copy of the details that were just removed.
-- ---------------------------------------------------------------
create or replace function private.write_audit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_action public.audit_action;
  v_hidden text[] := array['body_ciphertext', 'code_hash', 'auth_secret', 'p256dh', 'original_body', 'secret_hash'];
  v_ids text[] := array['id', 'school_id', 'user_id', 'student_id', 'guardian_user_id', 'role', 'deleted_at', 'removed_how', 'active'];
begin
  v_old := v_old - v_hidden;
  v_new := v_new - v_hidden;
  if current_setting('app.account_deletion', true) = 'on' then
    v_old := (select jsonb_object_agg(k, v) from jsonb_each(v_old) e(k, v) where k = any(v_ids));
    v_new := (select jsonb_object_agg(k, v) from jsonb_each(v_new) e(k, v) where k = any(v_ids));
  end if;
  v_action := case
    when tg_op = 'INSERT' then 'create'
    when tg_op = 'DELETE' then 'delete'
    when v_old ? 'deleted_at' and (v_old ->> 'deleted_at') is null and (v_new ->> 'deleted_at') is not null then 'delete'
    when v_old ? 'deleted_at' and (v_old ->> 'deleted_at') is not null and (v_new ->> 'deleted_at') is null then 'restore'
    else 'update' end::public.audit_action;
  perform private.audit(
    v_action,
    nullif(v_row ->> 'school_id', '')::uuid,
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'key',
             concat_ws(':', v_row ->> 'homework_id', v_row ->> 'notice_id', v_row ->> 'broadcast_id',
                       v_row ->> 'message_id', v_row ->> 'student_id', v_row ->> 'user_id',
                       v_row ->> 'school_id', v_row ->> 'data_kind')),
    v_old, v_new);
  return null;
end;
$$;

-- ---------------------------------------------------------------
-- 5. Delete my account
-- ---------------------------------------------------------------
create or replace function public.delete_my_account(p_confirm text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_roles text[];
  v_schools uuid[];
  v_school record;
  v_name text;
  v_st record;
  v_link record;
begin
  if v_uid is null then perform private.fail('not_signed_in'); end if;
  if p_confirm is distinct from 'DELETE' then
    perform private.fail('invalid_input', 'Type DELETE to confirm.');
  end if;
  -- Asked again after the sign-in itself could not be deleted: the details are
  -- already gone, so the Edge Function only tries the sign-in again.
  if exists (select 1 from private.account_deletions d where d.user_id = v_uid) then
    return jsonb_build_object('deleted', true, 'user_id', v_uid, 'again', true);
  end if;
  perform private.require_fresh_sign_in(5);
  perform private.hit_rate_limit('account_delete', v_uid::text, 5, interval '1 hour');

  select * into v_profile from public.profiles where id = v_uid;
  select coalesce(array_agg(distinct m.role::text order by m.role::text), '{}') into v_roles
    from public.memberships m where m.user_id = v_uid and m.deleted_at is null;
  select coalesce(array_agg(distinct m.school_id), '{}') into v_schools
    from public.memberships m where m.user_id = v_uid and m.deleted_at is null and m.school_id is not null;

  -- Demo accounts are never deleted (the demo and the tests rely on them).
  if v_profile.id is not null and v_profile.is_demo then
    perform private.audit('security_alert', null, 'accounts', v_uid::text, null,
      jsonb_build_object('roles', v_roles, 'deleted', false), 'Delete my account on a demo account: nothing was deleted');
    return jsonb_build_object('deleted', false, 'demo', true);
  end if;

  -- The last school admin of a school stays until another admin exists.
  for v_school in
    select s.id, s.name from public.memberships m join public.schools s on s.id = m.school_id
     where m.user_id = v_uid and m.role = 'school_admin' and m.active and m.deleted_at is null
  loop
    if not exists (select 1 from public.memberships o join public.profiles p on p.id = o.user_id
                    where o.school_id = v_school.id and o.role = 'school_admin' and o.active and o.deleted_at is null
                      and o.user_id <> v_uid and p.deleted_at is null) then
      perform private.fail('last_admin',
        format('You are the only school admin at %s. Add another school admin first, then delete your account.', v_school.name));
    end if;
  end loop;

  v_name := coalesce(private.person_name(v_uid), 'Someone');
  perform set_config('app.account_deletion', 'on', true);
  perform set_config('app.change_reason', 'Account deleted by its owner (Delete my account)', true);

  -- Who is told, before anything changes.
  -- A student's linked parents: the login is gone, the school record stays.
  for v_st in
    select st.id, st.school_id, coalesce(st.preferred_name, st.first_name) as first
      from public.students st where st.user_id = v_uid
  loop
    insert into public.notifications (school_id, user_id, kind, title, body, link)
    select v_st.school_id, g.guardian_user_id, 'account_deleted',
           left(format('%s deleted their student sign-in.', v_st.first), 120),
           left(format('%s can no longer sign in. The school keeps their school record, and your link to %s stays.', v_st.first, v_st.first), 500),
           '/children'
      from public.guardian_links g
     where g.student_id = v_st.id and g.deleted_at is null and g.guardian_user_id <> v_uid;
    insert into public.notifications (school_id, user_id, kind, title, body, link)
    select v_st.school_id, m.user_id, 'account_deleted',
           left(format('%s deleted their student sign-in.', v_st.first), 120),
           'Their school record is kept. A new set-up code can give them a sign-in again.', '/people'
      from public.memberships m
     where m.school_id = v_st.school_id and m.role = 'school_admin' and m.active and m.deleted_at is null and m.user_id <> v_uid;
  end loop;
  -- A parent's links: the school's admins hear about each child (as for the safety notice when a parent links).
  for v_link in
    select g.school_id, string_agg(coalesce(st.preferred_name, st.first_name), ', ' order by st.first_name) as kids
      from public.guardian_links g join public.students st on st.id = g.student_id
     where g.guardian_user_id = v_uid and g.deleted_at is null
     group by g.school_id
  loop
    insert into public.notifications (school_id, user_id, kind, title, body, link)
    select v_link.school_id, m.user_id, 'account_deleted',
           'A parent account was deleted.',
           left(format('%s deleted their account, so their link to %s was removed. The school keeps its records.', v_name, v_link.kids), 500),
           '/people'
      from public.memberships m
     where m.school_id = v_link.school_id and m.role = 'school_admin' and m.active and m.deleted_at is null and m.user_id <> v_uid;
  end loop;
  -- Staff: the school's other admins.
  for v_school in
    select distinct m.school_id, m.role from public.memberships m
     where m.user_id = v_uid and m.role in ('teacher', 'school_admin') and m.deleted_at is null
  loop
    insert into public.notifications (school_id, user_id, kind, title, body, link)
    select v_school.school_id, o.user_id, 'account_deleted',
           'A staff account was deleted.',
           left(format('%s (%s) deleted their account. Their work in the school''s records is kept.', v_name,
                       case v_school.role when 'teacher' then 'teacher' else 'school admin' end), 500),
           '/people'
      from public.memberships o
     where o.school_id = v_school.school_id and o.role = 'school_admin' and o.active and o.deleted_at is null and o.user_id <> v_uid;
  end loop;

  -- What is theirs alone goes.
  delete from public.push_subscriptions where user_id = v_uid;
  delete from public.notifications where user_id = v_uid;
  delete from public.notice_reads where user_id = v_uid;
  delete from public.bus_zones where user_id = v_uid;
  delete from public.bus_prefs where user_id = v_uid;
  delete from public.bus_leave_alerts where user_id = v_uid;
  delete from private.trusted_sessions where user_id = v_uid;
  delete from private.trusted_phones where user_id = v_uid;
  delete from public.platform_operators where user_id = v_uid;

  -- A parent's links to children end; a student's request to unlink is closed.
  update public.guardian_links set deleted_at = now(), removed_by = v_uid, removed_how = 'account_deleted'
   where guardian_user_id = v_uid and deleted_at is null;
  update public.parent_unlink_requests set status = 'accepted', resolved_at = now()
   where parent_id = v_uid and status = 'pending';
  -- A student's school record stays; only the login is taken off it.
  update public.students set user_id = null where user_id = v_uid;
  -- Their roles at every school end.
  update public.memberships set active = false, deleted_at = now() where user_id = v_uid and deleted_at is null;
  -- The profile stays for the school's records, with no name or contact details.
  update public.profiles
     set first_name = 'Deleted', last_name = 'account', phone = null, email = null, deleted_at = now()
   where id = v_uid;

  insert into private.account_deletions (user_id, roles) values (v_uid, v_roles);

  -- One audit row per school (ids and roles only).
  insert into public.audit_log (school_id, actor_user_id, actor_role, action, table_name, row_id, new_data, note)
  select x.school_id, v_uid, 'authenticated', 'delete', 'accounts', v_uid::text,
         jsonb_build_object('roles', v_roles, 'school_records_kept', true),
         'Account deleted by its owner (Delete my account); school records kept'
    from (select unnest(v_schools) as school_id
          union all select null::uuid where cardinality(v_schools) = 0) x;

  perform set_config('app.change_reason', '', true);
  perform set_config('app.account_deletion', '', true);
  return jsonb_build_object('deleted', true, 'user_id', v_uid, 'again', false);
end;
$$;

revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;

-- Before the sheet opens: is this the last admin of a school, and is it a demo account?
-- (The same rules are checked again when deleting.)
-- Volatile (POST only, like the logged list functions): it reads only the caller's own account and
-- answers no person's name, so it is not a list to log (tests/database/20_loopholes_round).
create or replace function public.delete_my_account_check()
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_last text;
begin
  select s.name into v_last
    from public.memberships m join public.schools s on s.id = m.school_id
   where m.user_id = v_uid and m.role = 'school_admin' and m.active and m.deleted_at is null
     and not exists (select 1 from public.memberships o join public.profiles p on p.id = o.user_id
                      where o.school_id = m.school_id and o.role = 'school_admin' and o.active and o.deleted_at is null
                        and o.user_id <> v_uid and p.deleted_at is null)
   order by s.name limit 1;
  return jsonb_build_object(
    'demo', coalesce((select is_demo from public.profiles where id = v_uid), false),
    'last_admin_of', v_last);
end;
$$;
revoke all on function public.delete_my_account_check() from public, anon;
grant execute on function public.delete_my_account_check() to authenticated;
