-- ScholarHelm JA - migration 2300 (Stage 5e): fees recorded at the
-- school office, the admin's Alerts list, and the People directory.
--
-- Online payment stays OFF. Payments are recorded by the office after
-- cash, bank transfer, cheque or card at the office.
-- [Owner to fill in: online payment provider and budget]

-- ---------------------------------------------------------------
-- Who may handle fees: the school admin, or staff with the fees clerk
-- capability (which already needs the authenticator code).
-- ---------------------------------------------------------------
create or replace function private.can_handle_fees(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_school is not null and (rls.is_admin(p_school) or rls.has_cap(p_school, 'fees_clerk'))
$$;

-- The school year that today falls in.
create or replace function private.current_year(p_school uuid)
returns uuid language sql stable security definer set search_path = ''
as $$
  select y.id from public.academic_years y
   where y.school_id = p_school and private.today_jm() between y.starts_on and y.ends_on
   order by y.starts_on desc limit 1
$$;

-- ---------------------------------------------------------------
-- Fee statement for one student: what was charged, what was paid.
-- Parents see their own children; the office sees any student.
-- ---------------------------------------------------------------
create or replace function public.fee_statement(p_student_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_school uuid := rls.school_of_student(p_student_id); v jsonb;
begin
  perform private.require_signed_in();
  if v_school is null or not (rls.is_guardian_of(p_student_id) or private.can_handle_fees(v_school)) then
    perform private.fail('not_allowed');
  end if;
  select jsonb_build_object(
    'student', jsonb_build_object('id', s.id, 'name', coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name,
                                  'student_number', s.student_number, 'class', c.name),
    'charges', coalesce((
      select jsonb_agg(jsonb_build_object('id', fc.id, 'name', fi.name, 'amount_jmd', fc.amount_jmd, 'due_on', fc.due_on)
                       order by fc.due_on nulls last, fi.name)
        from public.fee_charges fc join public.fee_items fi on fi.id = fc.fee_item_id
       where fc.student_id = s.id and fc.voided_at is null), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'amount_jmd', p.amount_jmd, 'method', p.method,
                                          'receipt_number', p.receipt_number, 'received_on', p.received_on,
                                          'voided', p.voided_at is not null, 'void_reason', p.void_reason)
                       order by p.received_on desc, p.recorded_at desc)
        from public.payments p where p.student_id = s.id), '[]'::jsonb),
    'charged', coalesce((select sum(amount_jmd) from public.fee_charges where student_id = s.id and voided_at is null), 0),
    'paid', coalesce((select sum(amount_jmd) from public.payments where student_id = s.id and voided_at is null), 0)
  ) into v
  from public.students s left join public.classes c on c.id = s.class_id
  where s.id = p_student_id and s.deleted_at is null;
  return v || jsonb_build_object('balance', (v->>'charged')::numeric - (v->>'paid')::numeric);
end;
$$;

-- ---------------------------------------------------------------
-- The office's overview: totals, fee items, and students with what
-- they owe (most owed first; at most 100 rows; search by name or number).
-- ---------------------------------------------------------------
create or replace function public.fee_overview(p_school uuid, p_search text default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform private.require_signed_in();
  if not private.can_handle_fees(p_school) then perform private.fail('not_allowed'); end if;
  if v_q is not null and char_length(v_q) > 60 then perform private.fail('invalid_input', 'Search is too long.'); end if;
  return (
    with bal as (
      select s.id, coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name as name, s.student_number,
             c.name as class,
             coalesce((select sum(amount_jmd) from public.fee_charges fc where fc.student_id = s.id and fc.voided_at is null), 0) as charged,
             coalesce((select sum(amount_jmd) from public.payments p where p.student_id = s.id and p.voided_at is null), 0) as paid
        from public.students s left join public.classes c on c.id = s.class_id
       where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled'
    ), hits as (
      select * from bal
       where v_q is null or name ilike '%' || v_q || '%' or student_number ilike '%' || v_q || '%'
    )
    select jsonb_build_object(
      'totals', (select jsonb_build_object('charged', coalesce(sum(charged), 0), 'paid', coalesce(sum(paid), 0),
                                           'owing_students', count(*) filter (where charged > paid)) from bal),
      'items', coalesce((select jsonb_agg(jsonb_build_object(
                  'id', fi.id, 'name', fi.name, 'amount_jmd', fi.amount_jmd, 'grade_level', fi.grade_level,
                  'charged_count', (select count(*) from public.fee_charges fc where fc.fee_item_id = fi.id and fc.voided_at is null))
                  order by fi.name)
                 from public.fee_items fi where fi.school_id = p_school and fi.active), '[]'::jsonb),
      'students', coalesce((select jsonb_agg(to_jsonb(h) || jsonb_build_object('balance', h.charged - h.paid)
                                             order by h.charged - h.paid desc, h.name)
                              from (select * from hits order by charged - paid desc, name limit 100) h), '[]'::jsonb),
      'more', (select count(*) > 100 from hits)
    )
  );
end;
$$;

-- ---------------------------------------------------------------
-- New fee item, charged at once to every enrolled student in a grade
-- (or the whole school). Amounts are school policy, so admin only.
-- ---------------------------------------------------------------
create or replace function public.create_fee_item(
  p_school uuid, p_name text, p_amount_jmd numeric, p_grade_level smallint default null, p_due_on date default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_year uuid; v_id uuid; v_count int;
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_amount_jmd is null or p_amount_jmd <= 0 or p_amount_jmd > 1000000 then
    perform private.fail('invalid_input', 'Enter an amount between J$1 and J$1,000,000.');
  end if;
  if p_grade_level is not null and p_grade_level not between 1 and 13 then
    perform private.fail('invalid_input', 'Choose a grade from 1 to 13.');
  end if;
  if p_due_on is not null and (p_due_on < private.today_jm() - 30 or p_due_on > private.today_jm() + 400) then
    perform private.fail('invalid_input', 'Choose a due date within the next year.');
  end if;
  v_year := private.current_year(p_school);
  if v_year is null then perform private.fail('invalid_input', 'Set up the current school year first.'); end if;
  perform private.hit_rate_limit('fee_item', p_school::text, 20, interval '1 hour');

  insert into public.fee_items (school_id, academic_year_id, name, amount_jmd, grade_level)
  values (p_school, v_year, private.clean_text(p_name, 'Name', 1, 80), round(p_amount_jmd, 2), p_grade_level)
  returning id into v_id;

  insert into public.fee_charges (school_id, student_id, fee_item_id, amount_jmd, due_on, created_by)
  select p_school, s.id, v_id, round(p_amount_jmd, 2), p_due_on, v_uid
    from public.students s left join public.classes c on c.id = s.class_id
   where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled'
     and (p_grade_level is null or c.grade_level = p_grade_level);
  get diagnostics v_count = row_count;
  return jsonb_build_object('fee_item_id', v_id, 'charged', v_count);
end;
$$;

-- ---------------------------------------------------------------
-- Record a payment taken at the office. Online payment is off.
-- The receipt number must be unique in the school.
-- ---------------------------------------------------------------
create or replace function public.record_payment(
  p_student_id uuid, p_amount_jmd numeric, p_method public.payment_method, p_receipt_number text, p_received_on date)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid := rls.school_of_student(p_student_id);
        v_id uuid; v_receipt text := upper(btrim(coalesce(p_receipt_number, '')));
begin
  if not private.can_handle_fees(v_school) then perform private.fail('not_allowed'); end if;
  if p_method = 'online' then
    perform private.fail('feature_off', 'Online payments are switched off. Record cash, bank transfer, cheque or card at the office.');
  end if;
  if p_amount_jmd is null or p_amount_jmd <= 0 or p_amount_jmd > 1000000 then
    perform private.fail('invalid_input', 'Enter an amount between J$1 and J$1,000,000.');
  end if;
  if v_receipt !~ '^[A-Z0-9-]{3,30}$' then
    perform private.fail('invalid_input', 'Receipt number: 3 to 30 letters, numbers or dashes.');
  end if;
  if p_received_on is null or p_received_on > private.today_jm() or p_received_on < private.today_jm() - 365 then
    perform private.fail('invalid_input', 'Choose the day it was paid (not in the future, within the last year).');
  end if;
  perform private.hit_rate_limit('payment', v_uid::text, 300, interval '1 hour');
  begin
    insert into public.payments (school_id, student_id, amount_jmd, method, receipt_number, received_on, recorded_by)
    values (v_school, p_student_id, round(p_amount_jmd, 2), p_method, v_receipt, p_received_on, v_uid)
    returning id into v_id;
  exception when unique_violation then
    perform private.fail('conflict', 'That receipt number is already used.');
  end;
  perform private.notify_guardians(p_student_id, 'payment_recorded', 'Payment recorded',
    'J$' || to_char(round(p_amount_jmd, 2), 'FM999,999,990.00') || ', receipt ' || v_receipt || '.', '/fees');
  return v_id;
end;
$$;

-- A mistake is voided with a reason, never deleted. Admin only, so the
-- person who records a payment is not the only one who can cancel it.
create or replace function public.void_payment(p_payment_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_p public.payments;
begin
  select * into v_p from public.payments where id = p_payment_id for update;
  if not found or not rls.is_admin(v_p.school_id) then perform private.fail('not_allowed'); end if;
  if v_p.voided_at is not null then perform private.fail('conflict', 'This payment is already voided.'); end if;
  update public.payments set voided_at = now(), voided_by = v_uid,
         void_reason = private.clean_text(p_reason, 'Reason', 3, 300)
   where id = p_payment_id;
end;
$$;

-- ---------------------------------------------------------------
-- The admin's Alerts list: everything waiting for a decision.
-- ---------------------------------------------------------------
create or replace function public.admin_alerts(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  return jsonb_build_object(
    'sos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'raised_at', a.raised_at, 'acknowledged_at', a.acknowledged_at, 'note', a.note,
               'lat', a.lat, 'lng', a.lng, 'route', r.name,
               'driver', p.first_name || ' ' || p.last_name) order by a.raised_at desc)
        from public.sos_alerts a
        join public.bus_trips t on t.id = a.trip_id
        join public.bus_routes r on r.id = t.route_id
        join public.profiles p on p.id = a.raised_by
       where a.school_id = p_school and a.resolved_at is null), '[]'::jsonb),
    'reports', coalesce((
      select jsonb_agg(jsonb_build_object(
               'report_id', mr.id, 'message_id', m.id, 'reason', mr.reason, 'reported_at', mr.created_at,
               'reported_by', rp.first_name || ' ' || rp.last_name,
               'sender', sp.first_name || ' ' || sp.last_name,
               'body', m.body, 'sent_at', m.created_at, 'hidden', m.hidden_at is not null,
               'subject', cv.subject) order by mr.created_at)
        from public.message_reports mr
        join public.messages m on m.id = mr.message_id
        join public.conversations cv on cv.id = m.conversation_id
        join public.profiles rp on rp.id = mr.reported_by
        join public.profiles sp on sp.id = m.sender_user_id
       where mr.school_id = p_school and mr.status = 'open'), '[]'::jsonb),
    'data_requests', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'kind', d.kind, 'details', d.details, 'status', d.status, 'due_on', d.due_on,
               'created_at', d.created_at,
               'student', s.first_name || ' ' || s.last_name,
               'requested_by', p.first_name || ' ' || p.last_name) order by d.created_at)
        from public.data_requests d
        join public.students s on s.id = d.student_id
        join public.profiles p on p.id = d.requested_by
       where d.school_id = p_school and d.closed_at is null), '[]'::jsonb),
    'incidents', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id, 'occurred_at', i.occurred_at, 'category', i.category, 'description', i.description,
               'action_taken', i.action_taken, 'status', i.status,
               'student', s.first_name || ' ' || s.last_name, 'class', c.name,
               'reported_by', p.first_name || ' ' || p.last_name) order by i.occurred_at desc)
        from public.incidents i
        join public.students s on s.id = i.student_id
        left join public.classes c on c.id = s.class_id
        join public.profiles p on p.id = i.reported_by
       where i.school_id = p_school and i.deleted_at is null and i.status <> 'closed'), '[]'::jsonb),
    'broadcasts', coalesce((
      select jsonb_agg(x order by x->>'sent_at' desc) from (
        select jsonb_build_object('id', b.id, 'title', b.title, 'kind', b.kind, 'sent_at', b.sent_at,
                 'recipients', (select count(*) from public.broadcast_receipts r where r.broadcast_id = b.id),
                 'seen', (select count(seen_at) from public.broadcast_receipts r where r.broadcast_id = b.id)) as x
          from public.broadcasts b where b.school_id = p_school
         order by b.sent_at desc limit 10) q), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------
-- People directory for the school admin: students, staff or parents.
-- Read only. At most 200 rows; search by name (or student number).
-- ---------------------------------------------------------------
create or replace function public.people_directory(p_school uuid, p_kind text, p_search text default null)
returns table (id uuid, name text, detail text, extra text)
language plpgsql stable security definer set search_path = ''
as $$
declare v_q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_kind not in ('students', 'staff', 'parents') then perform private.fail('invalid_input', 'Choose students, staff or parents.'); end if;
  if v_q is not null and char_length(v_q) > 60 then perform private.fail('invalid_input', 'Search is too long.'); end if;

  if p_kind = 'students' then
    return query
      select s.id, s.last_name || ', ' || coalesce(s.preferred_name, s.first_name),
             coalesce(c.name, 'No class') || ' · ' || s.student_number,
             (select count(*)::text from public.guardian_links g where g.student_id = s.id and g.deleted_at is null)
        from public.students s left join public.classes c on c.id = s.class_id
       where s.school_id = p_school and s.deleted_at is null
         and (v_q is null or s.first_name ilike '%' || v_q || '%' or s.last_name ilike '%' || v_q || '%'
              or s.student_number ilike '%' || v_q || '%')
       order by c.name nulls last, s.last_name, s.first_name limit 200;
  elsif p_kind = 'staff' then
    return query
      select m.id, p.last_name || ', ' || p.first_name,
             coalesce(m.title, initcap(replace(m.role::text, '_', ' '))),
             nullif(array_to_string(array(select initcap(replace(x::text, '_', ' ')) from unnest(m.capabilities) x), ', '), '')
        from public.memberships m join public.profiles p on p.id = m.user_id
       where m.school_id = p_school and m.deleted_at is null and m.active
         and m.role in ('teacher', 'school_admin', 'driver')
         and (v_q is null or p.first_name ilike '%' || v_q || '%' or p.last_name ilike '%' || v_q || '%')
       order by m.role, p.last_name, p.first_name limit 200;
  else
    return query
      select p.id, p.last_name || ', ' || p.first_name,
             string_agg(distinct coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name, ', '),
             p.phone
        from public.guardian_links g
        join public.profiles p on p.id = g.guardian_user_id
        join public.students s on s.id = g.student_id and s.deleted_at is null
       where g.school_id = p_school and g.deleted_at is null
         and (v_q is null or p.first_name ilike '%' || v_q || '%' or p.last_name ilike '%' || v_q || '%')
       group by p.id, p.last_name, p.first_name, p.phone
       order by p.last_name, p.first_name limit 200;
  end if;
end;
$$;

-- Staff who teach a student, for the incident form: the pupils a
-- teacher may report on (their classes), with class names.
create or replace function public.my_pupils()
returns table (student_id uuid, name text, class text)
language sql stable security definer set search_path = ''
as $$
  select s.id, coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name, c.name
    from public.students s join public.classes c on c.id = s.class_id
   where s.deleted_at is null and s.status = 'enrolled' and rls.teaches_student(s.id)
   order by c.name, s.last_name, s.first_name
   limit 500
$$;

revoke all on function public.fee_statement(uuid), public.fee_overview(uuid, text),
  public.create_fee_item(uuid, text, numeric, smallint, date),
  public.record_payment(uuid, numeric, public.payment_method, text, date), public.void_payment(uuid, text),
  public.admin_alerts(uuid), public.people_directory(uuid, text, text), public.my_pupils()
  from public, anon;
grant execute on function public.fee_statement(uuid), public.fee_overview(uuid, text),
  public.create_fee_item(uuid, text, numeric, smallint, date),
  public.record_payment(uuid, numeric, public.payment_method, text, date), public.void_payment(uuid, text),
  public.admin_alerts(uuid), public.people_directory(uuid, text, text), public.my_pupils()
  to authenticated;
revoke all on function private.can_handle_fees(uuid), private.current_year(uuid) from public, anon;
