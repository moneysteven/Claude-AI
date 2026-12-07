-- ScholarHelm JA - migration 1700: incidents, counsellor confidential
-- notes (encrypted, every open logged), emergency broadcasts, soft
-- delete and restore, and the admin audit search.

-- ---------------------------------------------------------------
-- Encryption key for counsellor notes, kept in Supabase Vault. A new
-- random key is made in each environment when this migration runs; it
-- never appears in code, files or the browser.
-- ---------------------------------------------------------------
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'counsellor_notes_key_v1') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'counsellor_notes_key_v1',
                                'ScholarHelm: encrypts counsellor confidential notes. Do not delete.');
  end if;
end;
$$;

create or replace function private.counsellor_key()
returns text language sql stable security definer set search_path = ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = 'counsellor_notes_key_v1' $$;

-- ---------------------------------------------------------------
-- Incidents and behaviour
-- ---------------------------------------------------------------
create or replace function public.report_incident(
  p_student_id uuid, p_occurred_at timestamptz, p_category text, p_description text, p_action_taken text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid := rls.school_of_student(p_student_id); v_id uuid;
begin
  if v_school is null or not (rls.teaches_student(p_student_id) or rls.is_admin(v_school) or rls.has_cap(v_school, 'behaviour_lead')) then
    perform private.fail('not_allowed');
  end if;
  if p_occurred_at is null or p_occurred_at > now() + interval '5 minutes' or p_occurred_at < now() - interval '60 days' then
    perform private.fail('invalid_input', 'Choose when it happened (within the last 60 days).');
  end if;
  insert into public.incidents (school_id, student_id, reported_by, occurred_at, category, description, action_taken)
  values (v_school, p_student_id, v_uid, p_occurred_at, private.clean_text(p_category, 'Category', 2, 40),
          private.clean_text(p_description, 'Description', 3, 2000), private.clean_text(p_action_taken, 'Action taken', 0, 1000))
  returning id into v_id;
  return v_id;
end;
$$;

-- Review: decide whether parents see a short summary.
create or replace function public.review_incident(
  p_incident_id uuid, p_status public.incident_status, p_share_with_parent boolean, p_parent_summary text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_i public.incidents;
begin
  select * into v_i from public.incidents where id = p_incident_id and deleted_at is null for update;
  if not found or not (rls.is_admin(v_i.school_id) or rls.has_cap(v_i.school_id, 'behaviour_lead')) then
    perform private.fail('not_allowed');
  end if;
  if p_share_with_parent and coalesce(btrim(p_parent_summary), '') = '' then
    perform private.fail('invalid_input', 'Write the summary parents will see.');
  end if;
  update public.incidents
     set status = p_status, reviewed_by = v_uid, reviewed_at = now(), share_with_parent = p_share_with_parent,
         parent_summary = private.clean_text(p_parent_summary, 'Parent summary', 0, 1000)
   where id = p_incident_id;
  if p_share_with_parent and not v_i.share_with_parent then
    perform private.notify_guardians(v_i.student_id, 'incident_shared', 'A note from the school about your child',
                                     'Open the app to read it.', '/welfare');
  end if;
end;
$$;

-- What a parent sees: only shared summaries, never the full report.
create or replace function public.parent_incident_summaries(p_student_id uuid)
returns table (incident_id uuid, occurred_at timestamptz, category text, summary text, status public.incident_status)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.is_guardian_of(p_student_id) then perform private.fail('not_allowed'); end if;
  return query
    select i.id, i.occurred_at, i.category, i.parent_summary, i.status
      from public.incidents i
     where i.student_id = p_student_id and i.share_with_parent and i.deleted_at is null
     order by i.occurred_at desc;
end;
$$;

-- ---------------------------------------------------------------
-- Counsellor confidential notes
-- ---------------------------------------------------------------
create or replace function public.add_counsellor_note(p_student_id uuid, p_text text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_school uuid := rls.school_of_student(p_student_id); v_member uuid; v_id uuid; v_text text;
begin
  perform private.require_signed_in();
  perform private.require_mfa();
  if v_school is null or not rls.has_cap(v_school, 'counsellor') then perform private.fail('not_allowed'); end if;
  v_member := coalesce(
    (select m.id from public.memberships m where m.user_id = auth.uid() and m.school_id = v_school
        and 'counsellor' = any (m.capabilities) and m.active and m.deleted_at is null limit 1), null);
  v_text := private.clean_text(p_text, 'Note', 1, 10000);
  insert into public.counsellor_notes (school_id, student_id, author_membership_id, body_ciphertext)
  values (v_school, p_student_id, v_member, extensions.pgp_sym_encrypt(v_text, private.counsellor_key()))
  returning id into v_id;
  return v_id;
end;
$$;

-- Reading notes: the counsellor, or the principal ONLY if the school
-- allows it. Every call is logged as read_confidential.
create or replace function public.read_counsellor_notes(p_student_id uuid)
returns table (note_id uuid, written_at timestamptz, author text, note text)
language plpgsql security definer set search_path = ''
as $$
declare v_school uuid := rls.school_of_student(p_student_id); v_allowed boolean;
begin
  perform private.require_signed_in();
  perform private.require_mfa();
  v_allowed := v_school is not null and (
    rls.has_cap(v_school, 'counsellor')
    or (rls.has_cap(v_school, 'principal')
        and coalesce((select counsellor_notes_principal_access from public.school_settings where school_id = v_school), false)));
  if not v_allowed then perform private.fail('not_allowed'); end if;
  perform private.audit('read_confidential', v_school, 'counsellor_notes', p_student_id::text, null, null,
                        'Opened counsellor notes for a student');
  return query
    select n.id, n.created_at, p.first_name || ' ' || p.last_name,
           extensions.pgp_sym_decrypt(n.body_ciphertext, private.counsellor_key())
      from public.counsellor_notes n
      join public.memberships m on m.id = n.author_membership_id
      join public.profiles p on p.id = m.user_id
     where n.student_id = p_student_id and n.deleted_at is null
     order by n.created_at desc;
end;
$$;

-- ---------------------------------------------------------------
-- Emergency broadcast
-- ---------------------------------------------------------------
create or replace function public.send_emergency_broadcast(
  p_school_id uuid, p_kind public.broadcast_kind, p_title text, p_body text,
  p_to_parents boolean default true, p_to_staff boolean default true, p_to_drivers boolean default true)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid; v_count int;
begin
  if not rls.is_admin(p_school_id) then perform private.fail('not_allowed'); end if;
  if not (p_to_parents or p_to_staff or p_to_drivers) then perform private.fail('invalid_input', 'Choose who receives it.'); end if;
  perform private.hit_rate_limit('broadcast', p_school_id::text, 5, interval '1 hour');
  insert into public.broadcasts (school_id, kind, title, body, to_parents, to_staff, to_drivers, sent_by)
  values (p_school_id, p_kind, private.clean_text(p_title, 'Title', 1, 120), private.clean_text(p_body, 'Message', 1, 1000),
          p_to_parents, p_to_staff, p_to_drivers, v_uid)
  returning id into v_id;
  insert into public.broadcast_receipts (broadcast_id, user_id, school_id)
  select distinct v_id, m.user_id, p_school_id
    from public.memberships m
   where m.school_id = p_school_id and m.active and m.deleted_at is null
     and ((p_to_parents and m.role = 'parent')
          or (p_to_staff and m.role in ('teacher', 'school_admin'))
          or (p_to_drivers and m.role = 'driver'));
  get diagnostics v_count = row_count;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select p_school_id, r.user_id, 'emergency', left(p_title, 120), left(p_body, 500), '/broadcast/' || v_id
    from public.broadcast_receipts r where r.broadcast_id = v_id;
  return jsonb_build_object('broadcast_id', v_id, 'recipients', v_count);
end;
$$;

create or replace function public.mark_broadcast_seen(p_broadcast_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  update public.broadcast_receipts set seen_at = coalesce(seen_at, now())
   where broadcast_id = p_broadcast_id and user_id = v_uid;
  if not found then perform private.fail('not_found'); end if;
end;
$$;

create or replace function public.broadcast_status(p_broadcast_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_school uuid;
begin
  perform private.require_signed_in();
  select school_id into v_school from public.broadcasts where id = p_broadcast_id;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  return (select jsonb_build_object('recipients', count(*), 'seen', count(seen_at),
                                    'not_seen', count(*) - count(seen_at))
            from public.broadcast_receipts where broadcast_id = p_broadcast_id);
end;
$$;

-- ---------------------------------------------------------------
-- Soft delete and restore (30-day recovery window)
-- ---------------------------------------------------------------
create or replace function private.soft_delete_table_ok(p_table text)
returns boolean language sql immutable set search_path = ''
as $$
  select p_table = any (array['students', 'classes', 'homework', 'notices', 'calendar_events', 'incidents',
                              'assessments', 'absence_notes', 'guardian_links', 'memberships'])
$$;

create or replace function public.soft_delete(p_table text, p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_school uuid;
begin
  perform private.require_signed_in();
  if not private.soft_delete_table_ok(p_table) then perform private.fail('invalid_input', 'This kind of record cannot be deleted here.'); end if;
  execute format('select school_id from public.%I where id = $1 and deleted_at is null', p_table) into v_school using p_id;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  perform set_config('app.change_reason', private.clean_text(p_reason, 'Reason', 3, 300), true);
  execute format('update public.%I set deleted_at = now() where id = $1', p_table) using p_id;
  perform set_config('app.change_reason', '', true);
end;
$$;

create or replace function public.restore(p_table text, p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_school uuid; v_deleted timestamptz;
begin
  perform private.require_signed_in();
  if not private.soft_delete_table_ok(p_table) then perform private.fail('invalid_input'); end if;
  execute format('select school_id, deleted_at from public.%I where id = $1', p_table) into v_school, v_deleted using p_id;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  if v_deleted is null then perform private.fail('conflict', 'This record is not deleted.'); end if;
  if v_deleted < now() - interval '30 days' then perform private.fail('not_allowed', 'The 30-day recovery window has passed.'); end if;
  execute format('update public.%I set deleted_at = null where id = $1', p_table) using p_id;
end;
$$;

-- Nightly: permanently remove records deleted more than 30 days ago.
-- Tables whose rows are referenced elsewhere are only purged when
-- nothing points at them; otherwise they stay hidden.
create or replace function private.purge_soft_deleted()
returns void language plpgsql security definer set search_path = ''
as $$
declare t text;
begin
  foreach t in array array['homework', 'notices', 'calendar_events', 'absence_notes', 'incidents', 'counsellor_notes'] loop
    begin
      execute format('delete from public.%I where deleted_at < now() - interval ''30 days''', t);
    exception when foreign_key_violation then
      null;  -- still referenced; left hidden
    end;
  end loop;
end;
$$;

-- ---------------------------------------------------------------
-- Admin audit search (read-only; the search itself is logged)
-- ---------------------------------------------------------------
create or replace function public.audit_search(
  p_school_id uuid, p_table text default null, p_row_id text default null,
  p_from timestamptz default now() - interval '30 days', p_to timestamptz default now(), p_limit int default 200)
returns table (at timestamptz, actor_user_id uuid, action public.audit_action, table_name text, row_id text,
               old_data jsonb, new_data jsonb, device text, note text)
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school_id) then perform private.fail('not_allowed'); end if;
  perform private.audit('read_confidential', p_school_id, 'audit_log', null, null,
                        jsonb_build_object('table', p_table, 'row_id', p_row_id), 'Searched the audit log');
  return query
    select a.at, a.actor_user_id, a.action, a.table_name, a.row_id,
           -- counsellor notes are never shown, even in the log
           case when a.table_name = 'counsellor_notes' then null else a.old_data end,
           case when a.table_name = 'counsellor_notes' then null else a.new_data end,
           a.device, a.note
      from public.audit_log a
     where a.school_id = p_school_id
       and (p_table is null or a.table_name = p_table)
       and (p_row_id is null or a.row_id = p_row_id)
       and a.at between p_from and p_to
     order by a.at desc
     limit least(greatest(coalesce(p_limit, 200), 1), 1000);
end;
$$;

grant execute on function
  public.report_incident(uuid, timestamptz, text, text, text),
  public.review_incident(uuid, public.incident_status, boolean, text),
  public.parent_incident_summaries(uuid),
  public.add_counsellor_note(uuid, text), public.read_counsellor_notes(uuid),
  public.send_emergency_broadcast(uuid, public.broadcast_kind, text, text, boolean, boolean, boolean),
  public.mark_broadcast_seen(uuid), public.broadcast_status(uuid),
  public.soft_delete(text, uuid, text), public.restore(text, uuid),
  public.audit_search(uuid, text, text, timestamptz, timestamptz, int)
to authenticated;
