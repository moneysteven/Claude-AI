-- ScholarHelm JA - DEMO SEED. FAKE DATA ONLY.
--
-- Loads one fake school ("Demo High School") with invented people, so the
-- app can be tried. Every name, phone number and email here is made up:
-- phones use the 876-555 range, emails end in .example (a name reserved
-- for examples, never .edu.jm). Nothing here is a real person or school.
--
-- Load it with scripts/load-demo.sh. It is NEVER loaded by
-- `supabase db push`, and it refuses to run while live mode is on.
-- Remove it before real data with supabase/seed/remove-demo.sql
-- (the live-mode switch refuses to turn on while any demo data exists).
--
-- Demo logins (all marked DEMO; password for all: Demo-only-2027-JA)
--   Student   demo.student@demohigh.example    (Kemar, 7A; student number DHS-0001)
--   Parent    demo.parent@demohigh.example     (two children)
--   Parent    demo.coparent@demohigh.example    (Kemar's second parent, with Kemar's unlink request)
--   Teacher   demo.teacher@demohigh.example    (form teacher of 7A, Mathematics)
--   Admin     demo.admin@demohigh.example      (principal; MFA required)
--   Ministry  demo.ministry@ministry-demo.example   (national view; MFA required)
-- The admin and Ministry accounts come with a DEMO authenticator key,
-- JBSWY3DPEHPK3PXP, so anyone trying the demo can add it to an
-- authenticator app. A real account always sets up its own key.

begin;

do $$
begin
  if (select live_mode from public.app_settings where id) then
    raise exception 'Live mode is on. The demo seed is never loaded on a live system.';
  end if;
  if exists (select 1 from public.schools where short_code = 'DHS' and is_demo) then
    raise exception 'The demo school is already loaded. Run remove-demo.sql first to reload it.';
  end if;
end;
$$;

-- Stable fake ids, so the demo is the same every time it is loaded.
create function pg_temp.u(p text) returns uuid language sql immutable as $$ select md5('scholarhelm-demo:' || p)::uuid $$;
-- A repeatable "random" number between 0 and 1 for a piece of text.
create function pg_temp.r(p text) returns float8 language sql immutable as $$
  select ('x' || substr(md5(p), 1, 8))::bit(32)::bigint / 4294967296.0 $$;

-- A fake account: an auth user, its email identity and a profile.
create function pg_temp.person(p_key text, p_first text, p_last text, p_email text, p_phone text)
returns uuid language plpgsql as $$
declare v_id uuid := pg_temp.u('user:' || p_key);
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email,
          extensions.crypt('Demo-only-2027-JA', extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"],"demo":true}', '{}', now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values (v_id::text, v_id, jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true), 'email', now(), now());
  insert into public.profiles (id, first_name, last_name, email, phone, is_demo)
  values (v_id, p_first, p_last, case when p_email like '%.example' then p_email end, p_phone, true);
  return v_id;
end;
$$;

create function pg_temp.member(p_key text, p_user uuid, p_school uuid, p_role public.member_role,
                                p_caps public.staff_capability[] default '{}', p_title text default null)
returns uuid language sql as $$
  insert into public.memberships (id, user_id, school_id, role, capabilities, title)
  values (pg_temp.u('m:' || p_key), p_user, p_school, p_role, p_caps, p_title) returning id
$$;

-- The DEMO privacy notice (a draft for the attorney; not legal advice).
insert into public.privacy_notices (id, school_id, version, body_md, attorney_reviewed, published_at)
select pg_temp.u('privacy_v1'), null, '0.1',
$notice$**DEMO privacy notice - draft for attorney review. Not in force.**

ScholarHelm JA is a school app run by Steven Scale Solutions for your school.

**What we keep:** names, class, attendance, marks, homework, messages with the school, bus check-ins, and contact details for parents and guardians. We do not keep home addresses or health records.

**Why:** to run the school day: registers, reports, messages, bus safety and emergency alerts.

**Who can see it:** only the people who need it. Parents see their own children. Teachers see their own classes. The Ministry sees totals only, never names.

**How long:** [Owner to fill in: retention periods, attorney to confirm].

**Your choices:** you can ask to see, correct or delete your child's data from the Privacy page. You can withdraw consent at any time.

**Contact:** [Owner to fill in: data protection officer name and contact].

Designed to support compliance with Jamaica's Data Protection Act, 2020, pending attorney review.$notice$,
false, now() - interval '90 days'
where not exists (select 1 from public.privacy_notices where id = pg_temp.u('privacy_v1'));

do $$
declare
  s uuid := pg_temp.u('school');
  yr uuid := pg_temp.u('year');
  today date := (now() at time zone 'America/Jamaica')::date;
  first_names text[] := array['Kemar','Shanique','Tyrese','Alicia','Jordan','Tamara','Romario','Kimberley','Dwayne','Sasha-Kay',
                              'Andre','Brianna','Javier','Nadine','Omari','Chantelle','Rushane','Danielle','Matthew','Tiana',
                              'Jaheim','Gabrielle','Shamar','Annalisa','Kevaughn','Rochelle','Nathan','Abigail','Damani','Kerry-Ann',
                              'Joel','Monique','Akeem','Stephanie','Ricardo','Latoya','Isaiah','Jada','Malik','Renee'];
  last_names text[] := array['Demoford','Samplewood','Testbridge','Mockley','Placeton','Fakeham','Specimen','Trialson','Dummett','Examplar'];
  teacher uuid[] := '{}'; teacher_m uuid[] := '{}';
  class_ids uuid[] := '{}';
  subj uuid[] := '{}';
  subj_names text[] := array['Mathematics','English Language','Integrated Science','Social Studies','Information Technology','Physical Education'];
  subj_codes text[] := array['MATH','ENG','SCI','SOC','IT','PE'];
  periods time[] := array['08:00','08:45','09:45','10:30','12:00']::time[];
  v uuid; v2 uuid; st uuid; cls int; i int; j int; k int; d date; reg uuid; r float8; status public.attendance_status;
  admin_u uuid; ministry_u uuid; parent_u uuid; student_u uuid; ministry_m uuid;
begin
  -- School, year, terms (term dates are DEMO values; each school sets its own)
  -- [Owner to fill in: 2026-27 term dates from the Ministry calendar]
  insert into public.schools (id, name, short_code, parish, region, school_type, is_demo, dpo_name, dpo_email, dpo_phone)
  values (s, 'Demo High School', 'DHS', 'st_andrew', null, 'high', true,
          'DEMO Data Protection Contact', 'demo.dpo@demohigh.example', '+18765550199');
  -- An invented DEMO pin at Half Way Tree (there is no real school here).
  insert into public.school_locations (school_id, lat, lng, label, is_demo_pin)
  values (s, 18.012700, -76.796900, 'Demo pin - Half Way Tree (not a real school)', true);
  insert into public.academic_years (id, school_id, label, starts_on, ends_on)
  values (yr, s, '2026-2027', '2026-09-07', '2027-07-02');
  insert into public.terms (id, school_id, academic_year_id, term_no, name, starts_on, ends_on) values
    (pg_temp.u('term1'), s, yr, 1, 'Christmas term', '2026-09-07', '2026-12-18'),
    (pg_temp.u('term2'), s, yr, 2, 'Easter term', '2027-01-06', '2027-04-01'),
    (pg_temp.u('term3'), s, yr, 3, 'Summer term', '2027-04-19', '2027-07-02');
  insert into public.school_settings (school_id, attendance_alert_percent, messaging_opens, messaging_closes, feature_bus)
  values (s, 85, '07:30', '16:30', true);

  -- Staff
  admin_u := pg_temp.person('admin', 'Paula', 'Demogrant', 'demo.admin@demohigh.example', '+18765550100');
  perform pg_temp.member('admin', admin_u, s, 'school_admin', '{principal}', 'Principal (DEMO)');
  insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
  values (pg_temp.u('mfa:admin'), admin_u, 'DEMO key', 'totp', 'verified', 'JBSWY3DPEHPK3PXP', now(), now());

  for i in 1..6 loop
    v := pg_temp.person('teacher' || i,
           (array['Marcia','Devon','Simone','Garfield','Yvonne','Clive'])[i],
           (array['Democampbell','Sampleton','Testwell','Mockridge','Placewood','Fakesbury'])[i],
           case when i = 1 then 'demo.teacher@demohigh.example' else 'demo.teacher' || i || '@demohigh.example' end,
           '+1876555' || lpad((110 + i)::text, 4, '0'));
    teacher := teacher || v;
    -- Teachers must use the authenticator app (owner decision): same DEMO key as the admin.
    insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
    values (pg_temp.u('mfa:teacher' || i), v, 'DEMO key', 'totp', 'verified', 'JBSWY3DPEHPK3PXP', now(), now());
    teacher_m := teacher_m || pg_temp.member('teacher' || i, v, s, 'teacher',
                   case when i = 5 then '{counsellor}'::public.staff_capability[]
                        when i = 6 then '{behaviour_lead}'::public.staff_capability[] else '{}' end);
  end loop;

  -- (No bus drivers: Checkpoint 4, 27 December 2026. GPS trackers replace the driver role.)

  ministry_u := pg_temp.person('ministry', 'Morris', 'Demoministry', 'demo.ministry@ministry-demo.example', null);
  ministry_m := pg_temp.member('ministry', ministry_u, null, 'ministry_viewer', '{}', 'Ministry viewer (DEMO)');
  insert into public.ministry_scopes (membership_id, scope_level) values (ministry_m, 'national');
  insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
  values (pg_temp.u('mfa:ministry'), ministry_u, 'DEMO key', 'totp', 'verified', 'JBSWY3DPEHPK3PXP', now(), now());

  -- Subjects, classes (grades 7 to 10, ten pupils each), who teaches what
  for i in 1..6 loop
    insert into public.subjects (id, school_id, name, code, exam_track)
    values (pg_temp.u('subj' || i), s, subj_names[i], subj_codes[i], 'school');
    subj := subj || pg_temp.u('subj' || i);
  end loop;
  for cls in 1..4 loop
    insert into public.classes (id, school_id, academic_year_id, name, grade_level, form_teacher_id, room)
    values (pg_temp.u('class' || cls), s, yr, (6 + cls) || 'A', 6 + cls, teacher_m[cls], 'Room ' || (6 + cls));
    class_ids := class_ids || pg_temp.u('class' || cls);
    for j in 1..6 loop
      insert into public.class_subjects (id, school_id, class_id, subject_id, teacher_id)
      values (pg_temp.u('cs' || cls || '-' || j), s, pg_temp.u('class' || cls), subj[j],
              teacher_m[case when j = 1 then 1 when j = 2 then 2 when j = 3 then 3 when j = 4 then 4
                             when j = 5 then 5 else 6 end]);
      -- Teacher 1 teaches Mathematics to every class; the others one subject each.
    end loop;
    for k in 1..5 loop          -- weekday
      for j in 1..5 loop        -- period
        insert into public.timetable_slots (school_id, class_subject_id, weekday, starts_at, ends_at, room)
        values (s, pg_temp.u('cs' || cls || '-' || (1 + (k + j + cls) % 6)), k, periods[j], periods[j] + interval '45 minutes',
                'Room ' || (6 + cls));
      end loop;
    end loop;
  end loop;

  -- Students and their parents. Student 1 (7A) and student 21 (9A) share
  -- the demo parent. Student 1 is the demo student login.
  parent_u := pg_temp.person('parent', 'Andrea', 'Demofamily', 'demo.parent@demohigh.example', '+18765550101');
  perform pg_temp.member('parent', parent_u, s, 'parent');
  student_u := pg_temp.person('student', 'Kemar', 'Demofamily', 'demo.student@demohigh.example', null);
  perform pg_temp.member('student', student_u, s, 'student');

  for i in 1..40 loop
    cls := 1 + (i - 1) / 10;
    st := pg_temp.u('student' || i);
    insert into public.students (id, school_id, student_number, first_name, last_name, date_of_birth, class_id, user_id, enrolled_on)
    values (st, s, 'DHS-' || lpad(i::text, 4, '0'), first_names[i],
            case when i in (1, 21) then 'Demofamily' else last_names[1 + i % 10] end,
            make_date(2014 - cls, 1 + i % 12, 1 + i % 27), class_ids[cls],
            case when i = 1 then student_u end, '2026-09-07');
    if i in (1, 21) then
      v := parent_u;
    else
      v := pg_temp.person('parent' || i, (array['Sharon','Michael','Karen','Patrick','Natalie','Courtney','Sandra','Leon'])[1 + i % 8],
                          case when i in (1, 21) then 'Demofamily' else last_names[1 + i % 10] end,
                          'demo.parent' || i || '@demohigh.example', '+1876555' || lpad((200 + i)::text, 4, '0'));
      perform pg_temp.member('parent' || i, v, s, 'parent');
    end if;
    insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, is_primary, receives_alerts,
                                       emergency_contact, verified_at, verified_by)
    values (s, st, v, (array['mother','father','guardian','grandparent']::public.guardian_relationship[])[1 + i % 4],
            true, true, true, now(), admin_u);
    -- Consent recorded for every child except demo child 21, so the demo
    -- parent sees what "consent needed" looks like.
    if i <> 21 then
      insert into public.consents (school_id, student_id, guardian_user_id, privacy_notice_id, purposes, given_at)
      values (s, st, v, pg_temp.u('privacy_v1'), '{school_records,attendance_alerts,bus_tracking}', now() - interval '60 days');
    end if;
  end loop;

  -- Buses, routes, stops (fake place names) and riders. Route lines along the real roads
  -- and the afternoon routes are added by demo-bus-routes.sql (loaded at the end).
  for k in 1..3 loop
    insert into public.buses (id, school_id, name, plate_number, capacity)
    values (pg_temp.u('bus' || k), s, 'Bus ' || k, 'DEMO-' || (100 + k), 30);
    insert into public.bus_routes (id, school_id, bus_id, name, direction, run_starts, run_ends)
    values (pg_temp.u('route' || k), s, pg_temp.u('bus' || k), 'Route ' || k || ' (morning)', 'to_school', '06:30', '07:30');
    for j in 1..4 loop
      insert into public.route_stops (id, school_id, route_id, seq, name, lat, lng, planned_time)
      values (pg_temp.u('stop' || k || '-' || j), s, pg_temp.u('route' || k), j,
              'Demo Stop ' || chr(64 + j) || k,
              18.000 + k * 0.012 + j * 0.006, -76.800 + k * 0.010 - j * 0.008,
              '06:40'::time + (j - 1) * interval '9 minutes');
    end loop;
    -- Every route ends at the school gate (within 300 m of the school pin).
    insert into public.route_stops (id, school_id, route_id, seq, name, lat, lng, planned_time)
    values (pg_temp.u('stop' || k || '-gate'), s, pg_temp.u('route' || k), 5, 'Demo High School gate',
            18.012700, -76.796900, '07:20');
  end loop;
  for i in 1..24 loop
    k := 1 + (i - 1) % 3;
    if i = 1 or i = 21 then k := 1; end if;
    insert into public.route_riders (school_id, route_id, student_id, stop_id)
    values (s, pg_temp.u('route' || k), pg_temp.u('student' || i), pg_temp.u('stop' || k || '-' || (1 + i % 4)));
  end loop;

  -- Attendance for the last 15 school days of this term (made up, repeatable)
  for k in 1..21 loop
    d := today - k;
    continue when extract(isodow from d) > 5 or d < '2026-09-07';
    for cls in 1..4 loop
      reg := pg_temp.u('reg' || cls || ':' || d);
      insert into public.attendance_registers (id, school_id, class_id, register_date, session, taken_by, taken_at)
      values (reg, s, class_ids[cls], d, 'day', teacher[cls], (d + time '08:05') at time zone 'America/Jamaica');
      for i in (cls - 1) * 10 + 1 .. cls * 10 loop
        r := pg_temp.r(i || ':' || d);
        -- Jaheim (pupil 21) is also absent every fifth day of the year, so he stays under the 90%
        -- early-warning line whatever the date (at least 2 of the last 15 school days).
        status := case when r < case when i = 21 then 0.16 else 0.05 end
                         or (i = 21 and extract(doy from d)::int % 5 = 0) then 'absent'
                       when r < 0.11 then 'late' else 'present' end;
        insert into public.attendance_marks (school_id, register_id, student_id, status, minutes_late, updated_by)
        values (s, reg, pg_temp.u('student' || i), status,
                case when status = 'late' then 5 + (r * 100)::int % 25 end, teacher[cls]);
      end loop;
    end loop;
  end loop;

  -- Homework, a test with marks, notices, calendar
  for cls in 1..4 loop
    insert into public.homework (school_id, class_subject_id, title, details, set_on, due_on, posted_by) values
      (s, pg_temp.u('cs' || cls || '-1'), 'Fractions practice sheet', 'Questions 1 to 10 on page 34. Show your working.', today - 1, today + 2, teacher[1]),
      (s, pg_temp.u('cs' || cls || '-2'), 'Write a short letter', 'A letter to a friend about your weekend, about 120 words.', today, today + 5, teacher[2]),
      (s, pg_temp.u('cs' || cls || '-3'), 'Plant cells diagram', 'Draw and label a plant cell.', today - 3, today + 1, teacher[3]);
    -- Released, so the demo student and parent see a mark.
    insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, due_on, created_by,
                                    released_at, released_by)
    values (pg_temp.u('assess' || cls), s, pg_temp.u('cs' || cls || '-1'), pg_temp.u('term1'), 'Mid-term Mathematics test', 'test', 50,
            today - 10, teacher[1], now() - interval '7 days', teacher[1]);
    for i in (cls - 1) * 10 + 1 .. cls * 10 loop
      -- Checkpoint 3: a short DEMO teacher comment for the demo parent's two children, so the
      -- parent's Home shows the latest note from a teacher.
      insert into public.marks (school_id, assessment_id, student_id, score, comment, updated_by)
      values (s, pg_temp.u('assess' || cls), pg_temp.u('student' || i), 18 + floor(pg_temp.r('mark' || i) * 32),
              case i when 1 then 'Great improvement on fractions this week. Keep showing your working.'
                     when 21 then 'Good effort on the test. Practise long division before Friday.' end, teacher[1]);
    end loop;
  end loop;

  insert into public.notices (school_id, title, body, audience, publish_at, created_by) values
    (s, 'Sports day on Friday (DEMO)', 'Sports day is on Friday. Students wear their house colours. Parents are welcome from 10 am.', 'everyone', now() - interval '1 day', admin_u),
    (s, 'Parent-teacher meeting (DEMO)', 'The term meeting is next Thursday from 4 pm to 6 pm in the school hall.', 'parents', now() - interval '2 days', admin_u),
    (s, 'Staff briefing (DEMO)', 'Short staff briefing tomorrow at 7:40 am in the staff room.', 'staff', now() - interval '3 hours', admin_u);
  insert into public.notices (school_id, title, body, audience, class_id, publish_at, created_by)
  values (s, '7A library visit (DEMO)', '7A visits the library on Wednesday during period 3. Bring your library card.', 'class', class_ids[1], now() - interval '5 hours', teacher[1]);
  insert into public.calendar_events (school_id, title, starts_at, ends_at, all_day, audience, created_by, kind) values
    (s, 'End of term (DEMO date)', '2026-12-18 08:00-05', '2026-12-18 12:00-05', true, 'everyone', admin_u, 'event'),
    (s, 'Christmas concert (DEMO date)', '2026-12-17 17:00-05', '2026-12-17 19:00-05', false, 'everyone', admin_u, 'event'),
    (s, 'Christmas holiday (DEMO dates)', '2026-12-21 08:00-05', '2027-01-05 15:00-05', true, 'everyone', admin_u, 'holiday'),
    (s, 'Term starts (DEMO date)', '2027-01-06 08:00-05', '2027-01-06 15:00-05', true, 'everyone', admin_u, 'event'),
    (s, 'Parent-teacher meeting (DEMO date)', '2027-01-21 16:00-05', '2027-01-21 18:00-05', false, 'parents', admin_u, 'meeting'),
    (s, 'Sports day (DEMO date)', '2027-02-19 08:00-05', '2027-02-19 15:00-05', true, 'everyone', admin_u, 'sports'),
    (s, 'Mid-term exams begin (DEMO date)', '2027-03-01 08:00-05', '2027-03-01 15:00-05', true, 'students', admin_u, 'exam');

  -- Fees (DEMO amounts, not a real school's fees). Every pupil owes the
  -- school fee. Kemar has paid part of it, Jaheim all of it. Receipts
  -- are numbered in order by the database (DHS-000001, DHS-000002).
  insert into public.fee_items (id, school_id, academic_year_id, name, amount_jmd, due_on)
  values (pg_temp.u('fee1'), s, yr, 'School fee 2026-2027 (DEMO)', 12000.00, '2026-10-02');
  insert into public.fee_charges (school_id, student_id, fee_item_id, amount_jmd, due_on, created_by)
  select s, pg_temp.u('student' || g), pg_temp.u('fee1'), 12000.00, '2026-10-02', admin_u from generate_series(1, 40) g;
  insert into public.payments (school_id, student_id, amount_jmd, method, receipt_number, received_on, recorded_by, recorded_at)
  values (s, pg_temp.u('student1'), 5000.00, 'cash', null, '2026-09-14', admin_u, '2026-09-14 10:00-05'),
         (s, pg_temp.u('student21'), 12000.00, 'bank_transfer', null, '2026-09-21', admin_u, '2026-09-21 10:00-05');

  -- Welfare: one shared incident summary for demo child 21
  insert into public.incidents (school_id, student_id, reported_by, occurred_at, category, description, status,
                                share_with_parent, parent_summary, reviewed_by, reviewed_at)
  values (s, pg_temp.u('student21'), teacher[3], now() - interval '4 days', 'Lateness',
          'DEMO: arrived after registration three times this week.', 'closed', true,
          'Late three times this week. Please help with getting to school on time.', teacher[6], now() - interval '3 days');

  -- DEMO grading scale. GUESS: each school sets its own in School settings.
  -- [Owner to fill in: grading scale per school]
  insert into public.grading_bands (school_id, min_percent, letter, label) values
    (s, 80, 'A', 'Excellent (DEMO)'), (s, 70, 'B', 'Very good (DEMO)'), (s, 60, 'C', 'Good (DEMO)'),
    (s, 50, 'D', 'Fair (DEMO)'), (s, 0, 'U', 'Not yet (DEMO)');

  -- Incident types (GUESS list; the school's admin edits it in School settings)
  insert into public.incident_categories (school_id, name, sort) values
    (s, 'Behaviour', 1), (s, 'Lateness', 2), (s, 'Bullying', 3), (s, 'Injury', 4),
    (s, 'Health', 5), (s, 'Uniform', 6), (s, 'Other', 7);

  -- Emergency templates (plain wording; each school edits its own)
  insert into public.broadcast_templates (school_id, kind, title, body) values
    (s, 'closure', 'School closed today', 'School is closed today. Students should stay home. We will send an update by 3 pm.'),
    (s, 'early_dismissal', 'Early dismissal', 'School will dismiss early today at 12 noon. Please arrange collection.'),
    (s, 'weather', 'Weather warning', 'Because of the weather warning, school is closed until further notice. Stay safe.'),
    (s, 'lockdown', 'Lockdown in progress', 'The school is in lockdown. Do not come to the school. We will update you here.');

  -- A recent alert for the demo parent
  insert into public.notifications (school_id, user_id, kind, title, body, link, created_at)
  select s, parent_u, 'attendance_absent', 'Jaheim was marked absent', 'Marked absent at registration. Tap to send an absence note.',
         '/attendance', now() - interval '2 days';

  -- ---------------------------------------------------------------
  -- V11 Academics (DEMO): SBA stages, What to study, merit points,
  -- and marks that put one 7A pupil on the early-warning list.
  -- ---------------------------------------------------------------
  -- Mathematics SBAs for 7A and 9A, four stages each. Stage 1 is done
  -- for most pupils (including Kemar and Jaheim), so they are on
  -- "Stage 2 of 4: Collect information, due Monday 11 January 2027".
  for cls in 1..4 loop
    continue when cls not in (1, 3);
    insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, due_on, created_by)
    values (pg_temp.u('sba' || cls), s, pg_temp.u('cs' || cls || '-1'), pg_temp.u('term2'),
            'Mathematics SBA: our school survey (DEMO)', 'sba', 100, '2027-03-08', teacher[1]);
    insert into public.sba_stages (id, school_id, assessment_id, seq, title, due_on) values
      (pg_temp.u('sba' || cls || '-1'), s, pg_temp.u('sba' || cls), 1, 'Plan and topic', '2026-12-04'),
      (pg_temp.u('sba' || cls || '-2'), s, pg_temp.u('sba' || cls), 2, 'Collect information', '2027-01-11'),
      (pg_temp.u('sba' || cls || '-3'), s, pg_temp.u('sba' || cls), 3, 'First draft', '2027-02-08'),
      (pg_temp.u('sba' || cls || '-4'), s, pg_temp.u('sba' || cls), 4, 'Final copy', '2027-03-08');
    for i in (cls - 1) * 10 + 1 .. cls * 10 loop
      continue when i % 10 in (5, 8);   -- two pupils per class have not finished stage 1
      insert into public.sba_stage_done (stage_id, student_id, school_id, ticked_by, done_at)
      values (pg_temp.u('sba' || cls || '-1'), pg_temp.u('student' || i), s, teacher[1], '2026-12-04 14:00-05');
    end loop;
  end loop;

  -- What to study: a Mathematics test for 7A and 9A next week.
  d := today + 4;
  while extract(isodow from d) > 5 loop d := d + 1; end loop;
  for cls in 1..4 loop
    continue when cls not in (1, 3);
    insert into public.study_lists (id, school_id, class_subject_id, test_on, note, posted_by, created_at)
    values (pg_temp.u('study' || cls), s, pg_temp.u('cs' || cls || '-1'), d, 'Bring a ruler and a calculator. (DEMO)', teacher[1], now() - interval '1 day');
    for j in 1..5 loop
      insert into public.study_topics (id, school_id, list_id, seq, topic)
      values (pg_temp.u('study' || cls || '-' || j), s, pg_temp.u('study' || cls), j,
              (array['Adding and subtracting fractions', 'Multiplying fractions', 'Fractions to decimals', 'Percentages', 'Word problems'])[j]);
    end loop;
    -- Kemar and Jaheim have revised 2 topics; three pupils per class have revised all 5.
    for i in (cls - 1) * 10 + 1 .. cls * 10 loop
      k := case when i in (1, 21) then 2 when i % 10 in (2, 3, 4) then 5 else 0 end;
      for j in 1..k loop
        insert into public.study_ticks (topic_id, student_id, school_id, ticked_at)
        values (pg_temp.u('study' || cls || '-' || j), pg_temp.u('student' || i), s, now() - interval '5 hours');
      end loop;
    end loop;
  end loop;
  insert into public.notifications (school_id, user_id, kind, title, body, link, created_at)
  values (s, parent_u, 'study_list', 'What to study: Mathematics',
          'Test on ' || trim(to_char(d, 'FMDay')) || ' ' || to_char(d, 'FMDD') || ' ' || trim(to_char(d, 'FMMonth')) || ' ' || to_char(d, 'YYYY') || '. 5 topics to revise.',
          '/study', now() - interval '1 day');

  -- Merit points this term (Christmas term), from the class teachers.
  for i in 1..40 loop
    continue when i % 3 = 0 and i not in (1, 21);
    cls := 1 + (i - 1) / 10;
    insert into public.merit_points (school_id, student_id, term_id, points, reason, given_by, given_at)
    values (s, pg_temp.u('student' || i), pg_temp.u('term1'), 1 + (i % 3),
            (array['excellent_work','big_effort','helping_others','good_conduct','leadership','most_improved']::public.merit_reason[])[1 + i % 6],
            teacher[cls], now() - (i || ' days')::interval);
  end loop;
  insert into public.merit_points (school_id, student_id, term_id, points, reason, given_by, given_at) values
    (s, pg_temp.u('student1'), pg_temp.u('term1'), 3, 'excellent_work', teacher[1], now() - interval '2 days'),
    (s, pg_temp.u('student21'), pg_temp.u('term1'), 2, 'helping_others', teacher[3], now() - interval '3 days');

  -- Early warning: two released English and two released Science tests
  -- for 7A. Tyrese (DHS-0003) drops in both; everyone else holds steady.
  for j in 2..3 loop
    for k in 1..2 loop
      insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, due_on, created_by,
                                      created_at, released_at, released_by)
      values (pg_temp.u('ew' || j || '-' || k), s, pg_temp.u('cs1-' || j), pg_temp.u('term1'),
              (array['', 'English class test', 'Science class test'])[j] || ' ' || k || ' (DEMO)', 'test', 50, today - 30 + k * 14,
              teacher[j], now() - ((32 - k * 14) || ' days')::interval, now() - ((30 - k * 14) || ' days')::interval, teacher[j]);
      for i in 1..10 loop
        insert into public.marks (school_id, assessment_id, student_id, score, updated_by)
        values (s, pg_temp.u('ew' || j || '-' || k), pg_temp.u('student' || i),
                case when i = 3 then (case k when 1 then 38 else 28 end) - (j - 2) * 3
                     else 30 + floor(pg_temp.r('ew' || i || j) * 15) + k end,
                teacher[j]);
      end loop;
    end loop;
  end loop;

  -- ---------------------------------------------------------------
  -- Checkpoint 5 (DEMO): released coursework with topics for 7A and 9A in all six
  -- subjects, so the Progress screen has a term average, subject bars, weak topics
  -- (orange and red), a trend and a Teacher Spotlight to show. Every name, mark and
  -- comment is invented demo data. The work was released before the early-warning
  -- tests above, and each pupil's newer marks are never 5 points lower than the
  -- older ones, so the early-warning lists stay exactly as before.
  -- ---------------------------------------------------------------
  update public.assessments set topic = 'Fractions' where id in (pg_temp.u('assess1'), pg_temp.u('assess2'), pg_temp.u('assess3'), pg_temp.u('assess4'));
  update public.assessments set topic = 'Comprehension' where id in (pg_temp.u('ew2-1'), pg_temp.u('ew2-2'));
  update public.assessments set topic = 'Cells' where id in (pg_temp.u('ew3-1'), pg_temp.u('ew3-2'));
  declare
    ck5_topics text[] := array[
      'Number patterns', 'Decimals', 'Word problems',
      'Grammar', 'Essay writing', 'Poetry',
      'Forces', 'Mixtures', 'Energy',
      'Map skills', 'Jamaican history', 'Government',
      'Spreadsheets', 'Word processing', 'Internet safety',
      'Fitness', 'Athletics', 'Team games'];
    -- Kemar (7A) and Jaheim (9A), the demo parent's children: chosen so every band shows.
    kemar int[] := array[40, 62, 50,  70, 84, 88,  52, 60, 72,  82, 88, 90,  86, 90, 94,  74, 80, 90];
    jaheim int[] := array[30, 38, 38,  60, 66, 72,  50, 54, 58,  70, 76, 80,  80, 84, 88,  84, 88, 92];
    ck5_kinds public.assessment_kind[] := array['classwork', 'homework', 'test']::public.assessment_kind[];
    t int; pc numeric; base numeric; step numeric; cap numeric; aid uuid;
  begin
    for cls in 1..4 loop
      continue when cls not in (1, 3);
      for j in 1..6 loop
        for t in 1..3 loop
          aid := pg_temp.u('ck5-' || cls || '-' || j || '-' || t);
          insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, due_on, created_by,
                                          created_at, released_at, released_by, topic)
          values (aid, s, pg_temp.u('cs' || cls || '-' || j), pg_temp.u('term1'),
                  ck5_topics[(j - 1) * 3 + t] || ' ' || (array['classwork', 'homework', 'test'])[t] || ' (DEMO)', ck5_kinds[t], 50,
                  today - (77 - (t - 1) * 20), teacher[j],
                  now() - ((77 - (t - 1) * 20) || ' days')::interval, now() - ((75 - (t - 1) * 20) || ' days')::interval, teacher[j],
                  ck5_topics[(j - 1) * 3 + t]);
          for i in (cls - 1) * 10 + 1 .. cls * 10 loop
            if i = 1 then pc := kemar[(j - 1) * 3 + t];
            elsif i = 21 then pc := jaheim[(j - 1) * 3 + t];
            else
              base := 50 + floor(pg_temp.r('ck5' || i || ':' || j) * 45);
              step := 1 + floor(pg_temp.r('ck5s' || i || ':' || j) * 5);
              -- Mathematics already has a newer released test: stay under it plus 3 points.
              if j = 1 then
                select 100.0 * mk.score / 50 + 3 into cap from public.marks mk
                 where mk.assessment_id = pg_temp.u('assess' || cls) and mk.student_id = pg_temp.u('student' || i);
                base := least(base, coalesce(cap, base));
              end if;
              pc := greatest(10, base - (3 - t) * step);
            end if;
            insert into public.marks (school_id, assessment_id, student_id, score, comment, updated_by, updated_at)
            values (s, aid, pg_temp.u('student' || i), round(pc / 2),
                    case when i = 1 and j = 2 and t = 3 then 'Kemar read his poem aloud with real confidence today.'
                         when i = 1 and j = 5 and t = 3 then 'Kemar helped two classmates set up their spreadsheets.'
                         when i = 21 and j = 6 and t = 3 then 'Jaheim led the warm-up for the whole class today.' end,
                    teacher[j], now() - ((75 - (t - 1) * 20) || ' days')::interval + (case when j = 2 then interval '1 hour' else interval '0' end));
          end loop;
        end loop;
      end loop;
    end loop;
  end;
end;
$$;

-- ---------------------------------------------------------------
-- DEMO PRIMARY SCHOOL (grades 1 to 6). Children here have no sign-in:
-- it is between the teacher and the parent; the admin sees everything.
-- Class names are the school's own (the admin can rename them).
-- ---------------------------------------------------------------
do $$
declare
  s uuid := pg_temp.u('p:school');
  yr uuid := pg_temp.u('p:year');
  today date := (now() at time zone 'America/Jamaica')::date;
  class_names text[] := array['1 Blue','1 Yellow','2 Red','3 Blue','4 Green','5 Yellow','6 Red'];
  class_grades int[] := array[1,1,2,3,4,5,6];
  first_names text[] := array['Zaria','Kai','Amari','Leah','Jayden','Ayanna','Elijah','Nia','Josiah','Imani','Micah','Aaliyah',
                              'Noah','Zoe','Liam','Maya','Ethan','Ava','Caleb','Sienna','Isaac','Jada','Levi','Kayla',
                              'Mason','Chloe','Aiden','Mia','Lucas','Ella','Jaden','Anaya','Owen','Lily','Xavier','Naomi',
                              'Tristan','Grace','Ezra','Ruby','Adrian','Hannah'];
  last_names text[] := array['Primford','Samplebury','Testington','Mockwood','Demoson','Fakely'];
  subj_names text[] := array['Mathematics','English Language','Science','Social Studies'];
  -- Two DEMO comments per subject (Maths, English, Science, Social Studies).
  comments text[] := array['Good with adding and taking away.','Needs a little more practice with times tables.',
                           'Reading is coming along well. Keep reading at home.','Neat handwriting. Try longer sentences.',
                           'Asks good questions about plants and animals.','Enjoyed the weather project.',
                           'Knows the parishes of Jamaica well.','Works well in a group.'];
  teacher uuid[] := '{}'; teacher_m uuid[] := '{}'; class_ids uuid[] := '{}';
  admin_u uuid; parent_u uuid; v uuid; st uuid; cls int; i int; j int; k int; d date; reg uuid; r float8;
  status public.attendance_status;
begin
  insert into public.schools (id, name, short_code, parish, region, school_type, is_demo, dpo_name, dpo_email, dpo_phone)
  values (s, 'Demo Primary School', 'DPS', 'st_andrew', null, 'primary', true,
          'DEMO Data Protection Contact', 'demo.dpo@demoprimary.example', '+18765550198');
  -- An invented DEMO pin near Papine (there is no real school here).
  insert into public.school_locations (school_id, lat, lng, label, is_demo_pin)
  values (s, 18.017500, -76.742000, 'Demo pin - Papine (not a real school)', true);
  insert into public.academic_years (id, school_id, label, starts_on, ends_on) values (yr, s, '2026-2027', '2026-09-07', '2027-07-02');
  insert into public.terms (id, school_id, academic_year_id, term_no, name, starts_on, ends_on) values
    (pg_temp.u('p:term1'), s, yr, 1, 'Christmas term', '2026-09-07', '2026-12-18'),
    (pg_temp.u('p:term2'), s, yr, 2, 'Easter term', '2027-01-06', '2027-04-01'),
    (pg_temp.u('p:term3'), s, yr, 3, 'Summer term', '2027-04-19', '2027-07-02');
  insert into public.school_settings (school_id, attendance_alert_percent, messaging_opens, messaging_closes, feature_bus)
  values (s, 85, '07:30', '16:30', false);

  admin_u := pg_temp.person('p:admin', 'Beverley', 'Demoprincipal', 'demo.primary.admin@demoprimary.example', '+18765550160');
  perform pg_temp.member('p:admin', admin_u, s, 'school_admin', '{principal}', 'Principal (DEMO)');
  insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
  values (pg_temp.u('mfa:p:admin'), admin_u, 'DEMO key', 'totp', 'verified', 'JBSWY3DPEHPK3PXP', now(), now());

  for i in 1..7 loop
    v := pg_temp.person('p:teacher' || i,
           (array['Hyacinth','Delroy','Claudette','Marlon','Joan','Trevor','Pauline'])[i],
           (array['Demowilliams','Sampleking','Testgordon','Mockfrancis','Placeholder','Fakeroberts','Specimenson'])[i],
           case when i = 4 then 'demo.primary.teacher@demoprimary.example' else 'demo.primary.teacher' || i || '@demoprimary.example' end,
           '+1876555' || lpad((160 + i)::text, 4, '0'));
    teacher := teacher || v;
    insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
    values (pg_temp.u('mfa:p:teacher' || i), v, 'DEMO key', 'totp', 'verified', 'JBSWY3DPEHPK3PXP', now(), now());
    teacher_m := teacher_m || pg_temp.member('p:teacher' || i, v, s, 'teacher');
  end loop;

  for j in 1..4 loop
    insert into public.subjects (id, school_id, name, code, exam_track)
    values (pg_temp.u('p:subj' || j), s, subj_names[j], (array['MATH','ENG','SCI','SOC'])[j], 'school');
  end loop;
  for cls in 1..7 loop
    insert into public.classes (id, school_id, academic_year_id, name, grade_level, form_teacher_id, room)
    values (pg_temp.u('p:class' || cls), s, yr, class_names[cls], class_grades[cls], teacher_m[cls], 'Room ' || cls);
    class_ids := class_ids || pg_temp.u('p:class' || cls);
    for j in 1..4 loop
      insert into public.class_subjects (id, school_id, class_id, subject_id, teacher_id)
      values (pg_temp.u('p:cs' || cls || '-' || j), s, pg_temp.u('p:class' || cls), pg_temp.u('p:subj' || j), teacher_m[cls]);
    end loop;
  end loop;

  parent_u := pg_temp.person('p:parent', 'Tanya', 'Primfamily', 'demo.primary.parent@demoprimary.example', '+18765550170');
  perform pg_temp.member('p:parent', parent_u, s, 'parent');
  for i in 1..42 loop
    cls := 1 + (i - 1) / 6;
    st := pg_temp.u('p:student' || i);
    insert into public.students (id, school_id, student_number, first_name, last_name, date_of_birth, class_id, enrolled_on)
    values (st, s, 'DPS-' || lpad(i::text, 4, '0'), first_names[i],
            case when i in (4, 19) then 'Primfamily' else last_names[1 + i % 6] end,
            make_date(2020 - class_grades[cls], 1 + i % 12, 1 + i % 27), class_ids[cls], '2026-09-07');
    if i in (4, 19) then
      v := parent_u;
    else
      v := pg_temp.person('p:parent' || i, (array['Sharon','Michael','Karen','Patrick','Natalie','Courtney'])[1 + i % 6],
                          last_names[1 + i % 6], 'demo.primary.parent' || i || '@demoprimary.example', '+1876555' || lpad((300 + i)::text, 4, '0'));
      perform pg_temp.member('p:parent' || i, v, s, 'parent');
    end if;
    insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, is_primary, receives_alerts,
                                       emergency_contact, verified_at, verified_by)
    values (s, st, v, (array['mother','father','guardian','grandparent']::public.guardian_relationship[])[1 + i % 4],
            true, true, true, now(), admin_u);
    insert into public.consents (school_id, student_id, guardian_user_id, privacy_notice_id, purposes, given_at)
    values (s, st, v, pg_temp.u('privacy_v1'), '{school_records,attendance_alerts}', now() - interval '60 days');
  end loop;

  -- Attendance for the last 15 school days
  for k in 1..21 loop
    d := today - k;
    continue when extract(isodow from d) > 5 or d < '2026-09-07';
    for cls in 1..7 loop
      reg := pg_temp.u('p:reg' || cls || ':' || d);
      insert into public.attendance_registers (id, school_id, class_id, register_date, session, taken_by, taken_at)
      values (reg, s, class_ids[cls], d, 'day', teacher[cls], (d + time '08:05') at time zone 'America/Jamaica');
      for i in (cls - 1) * 6 + 1 .. cls * 6 loop
        r := pg_temp.r('p' || i || ':' || d);
        status := case when r < case when i = 9 then 0.22 else 0.05 end then 'absent' when r < 0.1 then 'late' else 'present' end;
        insert into public.attendance_marks (school_id, register_id, student_id, status, minutes_late, updated_by)
        values (s, reg, pg_temp.u('p:student' || i), status, case when status = 'late' then 5 + (r * 100)::int % 20 end, teacher[cls]);
      end loop;
    end loop;
  end loop;

  -- One released piece of work per subject, with a mark and a comment
  for cls in 1..7 loop
    for j in 1..4 loop
      insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, due_on, created_by, released_at, released_by)
      values (pg_temp.u('p:assess' || cls || '-' || j), s, pg_temp.u('p:cs' || cls || '-' || j), pg_temp.u('p:term1'),
              subj_names[j] || ' check-up', 'test', 20, today - 8, teacher[cls], now() - interval '5 days', teacher[cls]);
      for i in (cls - 1) * 6 + 1 .. cls * 6 loop
        insert into public.marks (school_id, assessment_id, student_id, score, comment, updated_by)
        values (s, pg_temp.u('p:assess' || cls || '-' || j), pg_temp.u('p:student' || i),
                case when i = 9 then 7 + floor(pg_temp.r('pm' || i || j) * 5) else 10 + floor(pg_temp.r('pm' || i || j) * 11) end,
                comments[(j - 1) * 2 + 1 + (i % 2)], teacher[cls]);
      end loop;
    end loop;
  end loop;

  insert into public.notices (school_id, title, body, audience, publish_at, created_by) values
    (s, 'Reading week (DEMO)', 'Next week is reading week. Please read with your child for 15 minutes each night.', 'parents', now() - interval '1 day', admin_u);
  insert into public.grading_bands (school_id, min_percent, letter, label) values
    (s, 85, 'A', 'Excellent (DEMO)'), (s, 70, 'B', 'Good (DEMO)'), (s, 55, 'C', 'Developing (DEMO)'), (s, 0, 'D', 'Needs support (DEMO)');
  insert into public.incident_categories (school_id, name, sort) values (s, 'Behaviour', 1), (s, 'Lateness', 2), (s, 'Injury', 3), (s, 'Health', 4), (s, 'Other', 5);
end;
$$;

-- Step 4b (DEMO only): a permission slip, meeting times and a term report.
do $$
declare
  s uuid := pg_temp.u('school');
  ps uuid := pg_temp.u('p:school');
  today date := (now() at time zone 'America/Jamaica')::date;
  t1 uuid := (select id from auth.users where email = 'demo.teacher@demohigh.example');
  pt uuid := (select id from auth.users where email = 'demo.primary.teacher@demoprimary.example');
  pt1 uuid := (select id from auth.users where email = 'demo.primary.teacher1@demoprimary.example');
  c7a uuid := (select id from public.classes where school_id = s and name = '7A');
  c1b uuid := (select id from public.classes where school_id = ps and name = '1 Blue');
begin
  -- Permission slips (DEMO trips).
  insert into public.permission_slips (school_id, class_id, title, details, event_on, reply_by, created_by) values
    (s, c7a, 'Trip to Hope Gardens (DEMO)', 'Science walk. Bring lunch, water and a hat. Back by 2:30 pm.', today + 9, today + 5, t1);
  if c1b is not null and pt1 is not null then
    insert into public.permission_slips (school_id, class_id, title, details, event_on, reply_by, created_by) values
      (ps, c1b, 'Visit to the fire station (DEMO)', 'A short walk with the class. Back before lunch.', today + 7, today + 4, pt1);
  end if;
  -- A released term report for Kemar (DEMO comment).
  insert into public.report_cards (school_id, student_id, term_id, status, form_teacher_comment, published_at, published_by)
  select s, st.id, pg_temp.u('term1'), 'published', 'A steady term (DEMO comment). Kemar works well in groups and should keep reading every night.', now(), t1
    from public.students st where st.school_id = s and st.student_number = 'DHS-0001';
  -- Meeting times (DEMO): four 15-minute times next week.
  insert into public.meeting_slots (school_id, teacher_id, starts_at, minutes, place)
  select s, t1, ((today + 6)::timestamp + time '15:00' + make_interval(mins => g * 15)) at time zone 'America/Jamaica', 15, 'Room 7A (DEMO)'
    from generate_series(0, 3) g;
  if pt is not null then
    insert into public.meeting_slots (school_id, teacher_id, starts_at, minutes, place)
    select ps, pt, ((today + 6)::timestamp + time '14:00' + make_interval(mins => g * 10)) at time zone 'America/Jamaica', 10, '3 Blue classroom (DEMO)'
      from generate_series(0, 2) g;
  end if;
end;
$$;

-- The hidden Ministry role stays switched off on the server (step 4). A
-- check run may switch it on; loading the demo again switches it off. The
-- driver role is removed (Checkpoint 4) and stays off.
update private.role_switches set enabled = false where role in ('driver', 'ministry_viewer');

-- Checkpoint 4: the demo buses' route lines along the real OpenStreetMap
-- roads into the demo school, and their afternoon (dismissal) routes.
\ir demo-bus-routes.sql

-- Checkpoint 4: each demo bus has a registered GPS tracker, so its routes are
-- ready. DEMO: the secrets are made here at random and thrown away; nobody
-- knows them. The demo buses are moved by scripts/demo-buses.mjs through the
-- server-only demo_bus_position function, never through a tracker secret.
insert into public.bus_trackers (school_id, bus_id, label, secret_hash)
select b.school_id, b.id, 'DEMO tracker (moved by the demo feeder)', extensions.digest(encode(extensions.gen_random_bytes(32), 'hex'), 'sha256')
  from public.buses b join public.schools sc on sc.id = b.school_id
 where sc.is_demo and not exists (select 1 from public.bus_trackers t where t.bus_id = b.id and t.revoked_at is null);

-- 28 December 2026: parent codes and QR linking (DEMO only, clearly fake).
-- Every demo student got a random parent code when added (the trigger). Two
-- get a fixed code here so the demo can be tried by typing:
--   Kemar Demofamily (Demo High, 7A):       SH-7KQM-4XR2-9D, born 2 February 2013
--   Kai Testington (Demo Primary, 1 Blue):  SH-8K4M-92QX-7P, born 3 March 2019
--     (not linked to demo.parent: add Kai as a child at a second school)
-- A second demo parent, demo.coparent@demohigh.example (Dwayne Demofamily),
-- linked Kemar with the code 3 days ago, and Kemar has asked to unlink him:
-- sign in as Dwayne to see the banner and Accept or Decline.
do $$
declare
  s uuid := pg_temp.u('school');
  kemar uuid := (select id from public.students where school_id = pg_temp.u('school') and student_number = 'DHS-0001');
  kai uuid := (select id from public.students where school_id = pg_temp.u('p:school') and student_number = 'DPS-0002');
  kemar_u uuid := (select user_id from public.students where school_id = pg_temp.u('school') and student_number = 'DHS-0001');
  dwayne uuid; link uuid;
begin
  update public.student_link_codes set code = 'SH-7KQM-4XR2-9D' where student_id = kemar;
  update public.student_link_codes set code = 'SH-8K4M-92QX-7P' where student_id = kai;
  -- Friday 1 January 2027: Kemar's school-only ID code (attendance, library, canteen, gate), fixed so the
  -- staff "Check an ID code" screen can be tried by typing. It can never link a parent. DEMO only.
  update public.student_id_codes set code = 'ID-4KMR-7Q2X-9DHS' where student_id = kemar;
  dwayne := pg_temp.person('parent-second', 'Dwayne', 'Demofamily', 'demo.coparent@demohigh.example', '+18765550199');
  perform pg_temp.member('parent-second', dwayne, s, 'parent');
  insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, verified_at, source)
  values (s, kemar, dwayne, 'guardian', now() - interval '3 days', 'qr_code') returning id into link;
  insert into public.consents (school_id, student_id, guardian_user_id, privacy_notice_id, purposes, given_at)
  values (s, kemar, dwayne, pg_temp.u('privacy_v1'), '{school_records,attendance_alerts,bus_tracking}', now() - interval '3 days');
  insert into public.notifications (school_id, user_id, kind, title, body, link, created_at) values
    (s, kemar_u, 'parent_linked', 'A new parent account linked to Kemar.',
     'Dwayne Demofamily added Kemar with the parent code. Not someone you know? Tell the school office: the school can remove the link.', '/me', now() - interval '3 days');
  insert into public.parent_unlink_requests (school_id, link_id, student_id, parent_id, created_at)
  values (s, link, kemar, dwayne, now() - interval '1 hour');
  insert into public.notifications (school_id, user_id, kind, title, body, link, created_at) values
    (s, dwayne, 'unlink_request', 'Kemar Demofamily requested to unlink your account.',
     'Open My Children to accept or decline. Nothing changes until you choose.', '/children', now() - interval '1 hour');
end;
$$;

-- Stage 1, Checkpoint 3 (1 January 2027, DEMO only, clearly fake): a medical and safety card for
-- the demo parent's two children, a teacher Spotlight and a concern note for Kemar, a graded
-- homework with feedback, a late note, fee kinds with a booklist and an exam fee, a mid-term
-- break and an end-of-term exam on the calendar. Every phone number is in the 876-555 range.
do $$
declare
  s uuid := pg_temp.u('school');
  admin_u uuid := pg_temp.u('user:admin');
  t1 uuid := pg_temp.u('user:teacher1');
  parent_u uuid := pg_temp.u('user:parent');
  yr uuid := (select academic_year_id from public.terms where id = pg_temp.u('term1'));
  today date := (now() at time zone 'America/Jamaica')::date;
  hw uuid := pg_temp.u('hw:graded');
begin
  insert into public.student_safety (student_id, school_id, allergies, medical_notes, contact1_name, contact1_relationship, contact1_phone,
                                     contact2_name, contact2_relationship, contact2_phone, updated_by)
  values (pg_temp.u('student1'), s, 'Peanuts (DEMO)', 'Mild asthma; inhaler kept in his school bag (DEMO).',
          'Andrea Demofamily', 'Mother', '876-555-0101', 'Dwayne Demofamily', 'Father', '876-555-0199', admin_u),
         (pg_temp.u('student21'), s, null, 'No medical notes (DEMO).',
          'Andrea Demofamily', 'Mother', '876-555-0101', 'Joan Demofamily', 'Grandmother', '876-555-0190', admin_u);
  insert into public.student_notes (school_id, student_id, kind, body, created_by, created_at) values
    (s, pg_temp.u('student1'), 'spotlight', 'Kemar explained his fraction method to the whole class today. Lovely confidence. (DEMO)', t1, now() - interval '2 days'),
    (s, pg_temp.u('student1'), 'concern', 'Kemar seemed tired in the afternoon twice this week; I will check in. (DEMO)', t1, now() - interval '1 day');
  insert into public.homework (id, school_id, class_subject_id, title, details, set_on, due_on, posted_by)
  values (hw, s, pg_temp.u('cs1-1'), 'Decimals warm-up', 'Questions 1 to 8 on page 29. (DEMO)', today - 9, today - 4, t1);
  insert into public.homework_completions (homework_id, student_id, school_id, done_at) values (hw, pg_temp.u('student1'), s, now() - interval '5 days');
  insert into public.homework_feedback (homework_id, student_id, school_id, grade, feedback, graded_by, graded_at)
  values (hw, pg_temp.u('student1'), s, '7/8', 'Neat working. Check question 6: line up the decimal points. (DEMO)', t1, now() - interval '3 days');
  -- The late note is already approved by the teacher (fixes, 1 January 2027): a note left waiting here sat
  -- first in the teacher's "Absence notes to review" list, ahead of any note a family sends during a demo.
  insert into public.absence_notes (school_id, student_id, submitted_by, from_date, to_date, reason, kind, status, reviewed_by, reviewed_at)
  values (s, pg_temp.u('student21'), parent_u, today - 2, today - 2, 'The bus was late because of road works. (DEMO)', 'late',
          'approved', t1, now() - interval '1 day');
  update public.fee_items set category = 'auxiliary' where id = pg_temp.u('fee1');
  insert into public.fee_items (id, school_id, academic_year_id, name, amount_jmd, due_on, category) values
    (pg_temp.u('fee2'), s, yr, 'Booklist and uniform (DEMO)', 8500.00, '2027-01-15', 'uniform_booklist'),
    (pg_temp.u('fee3'), s, yr, 'End-of-year exam fee (DEMO)', 1500.00, '2027-03-05', 'exam');
  insert into public.fee_charges (school_id, student_id, fee_item_id, amount_jmd, due_on, created_by) values
    (s, pg_temp.u('student1'), pg_temp.u('fee2'), 8500.00, '2027-01-15', admin_u),
    (s, pg_temp.u('student21'), pg_temp.u('fee2'), 8500.00, '2027-01-15', admin_u),
    (s, pg_temp.u('student1'), pg_temp.u('fee3'), 1500.00, '2027-03-05', admin_u),
    (s, pg_temp.u('student21'), pg_temp.u('fee3'), 1500.00, '2027-03-05', admin_u);
  insert into public.calendar_events (school_id, title, starts_at, ends_at, all_day, audience, created_by, kind) values
    (s, 'Mid-term break (DEMO dates)', '2027-02-22 08:00-05', '2027-02-26 15:00-05', true, 'everyone', admin_u, 'holiday'),
    (s, 'End-of-term exams begin (DEMO date)', '2027-03-22 08:00-05', '2027-03-22 15:00-05', true, 'everyone', admin_u, 'exam');
end;
$$;


-- Stage 2, Checkpoint 3 (1 January 2027, DEMO only, clearly fake): a sample uniform and booklist for
-- grades 7 to 11 (not any real school's list; a real school's list is "[Owner to fill in: ...]"), a few
-- report comments in the staff comment bank, one scheduled notice and one urgent notice with two reads.
do $$
declare
  s uuid := pg_temp.u('school');
  admin_u uuid := pg_temp.u('user:admin');
  t1 uuid := pg_temp.u('user:teacher1');
  parent_u uuid := pg_temp.u('user:parent');
  g int;
  urgent_id uuid := pg_temp.u('notice:urgent');
begin
  for g in 7..11 loop
    insert into public.supply_items (school_id, grade_level, kind, item, detail, sort, created_by) values
      (s, g, 'uniform', 'School shirt or blouse (DEMO)', 'Sample item. [Owner to fill in: the school''s own uniform list]', 1, admin_u),
      (s, g, 'uniform', 'Skirt or trousers in the school colour (DEMO)', 'Sample item', 2, admin_u),
      (s, g, 'uniform', 'Black school shoes (DEMO)', 'Sample item', 3, admin_u),
      (s, g, 'uniform', 'Physical education kit (DEMO)', 'Sample item', 4, admin_u),
      (s, g, 'book', 'Mathematics textbook for Grade ' || g || ' (DEMO)', 'Sample title. [Owner to fill in: the school''s booklist]', 10, admin_u),
      (s, g, 'book', 'English Language textbook for Grade ' || g || ' (DEMO)', 'Sample title', 11, admin_u),
      (s, g, 'book', 'Atlas (DEMO)', 'Sample title', 12, admin_u),
      (s, g, 'stationery', 'Exercise books, 6 (DEMO)', 'Sample item', 20, admin_u),
      (s, g, 'stationery', 'Geometry set and calculator (DEMO)', 'Sample item', 21, admin_u);
  end loop;
  -- Friday 1 January 2027: the PEP, CSEC and CAPE topics now live in the database, kept by the school admin
  -- (School setup). These are SAMPLE topics, not the official syllabus:
  -- [Owner to fill in: the official PEP, CSEC and CAPE syllabus topics for each subject].
  perform private.seed_sample_revision_topics(s, admin_u);
  perform private.seed_sample_revision_topics(pg_temp.u('p:school'),
    (select m.user_id from public.memberships m where m.school_id = pg_temp.u('p:school') and m.role = 'school_admin' order by m.created_at limit 1));
  insert into public.comment_bank (school_id, category, body, created_by) values
    (s, 'strength', '{name} works carefully and takes pride in neat, accurate work. (DEMO)', t1),
    (s, 'strength', '{name} explains ideas clearly and helps classmates. (DEMO)', t1),
    (s, 'effort', '{name} tries hard in every lesson and never gives up on a difficult question. (DEMO)', t1),
    (s, 'effort', '{name} would do even better by handing in homework on time. (DEMO)', t1),
    (s, 'next_step', 'Next term, {name} should practise long division a little each week. (DEMO)', t1),
    (s, 'next_step', 'Next term, {name} should read for fifteen minutes every evening. (DEMO)', t1),
    (s, 'general', 'A pleasant, respectful member of the class. Well done this term. (DEMO)', admin_u);
  insert into public.notices (id, school_id, title, body, audience, publish_at, created_by, urgent) values
    (urgent_id, s, 'School closes at noon on Friday (DEMO)', 'Staff training in the afternoon. Please collect your child at 12:00. (DEMO)',
     'everyone', now() - interval '3 hours', admin_u, true),
    (pg_temp.u('notice:scheduled'), s, 'Sports day reminder (DEMO)', 'Sports day is next week. Students wear house colours. (DEMO)',
     'everyone', now() + interval '2 days', admin_u, false);
  insert into public.notice_reads (notice_id, user_id, school_id, read_at) values
    (urgent_id, parent_u, s, now() - interval '2 hours'),
    (urgent_id, t1, s, now() - interval '1 hour');
end;
$$;


-- Stage 3 (Helm AI, Part 2, Friday 1 January 2027): the demo school's knowledge documents, which Helm AI
-- answers from with a source chip ("From: Student Handbook (DEMO) p.4"). Every school fact here is a DEMO
-- value (the same dates, fees and items as the demo records above), marked "(DEMO)". Real-world facts that
-- nobody has confirmed yet are left as "[Owner to fill in: ...]", never guessed.
do $$
declare
  s uuid := pg_temp.u('school');
  admin_u uuid := pg_temp.u('user:admin');
  d record;
begin
  for d in select * from (values
    ('helm:handbook', 'Student Handbook (DEMO)', 'handbook', $doc$[Page 1]
# Welcome
Welcome to Demo High School. This handbook is sample text for testing ScholarHelm JA. (DEMO)

[Page 2]
# The school day
Gates open at 7:00 am and registration is at 7:45 am. Lessons end at 2:30 pm from Monday to Thursday and at 1:30 pm on Friday. (DEMO times)
Students who arrive after registration sign the late book at the office. Three late marks in a term means a note home to parents. (DEMO)

[Page 3]
# Absence
If your child is absent, send an absence note through ScholarHelm JA on the first day back, or before if you know in advance. A doctor's note is needed after three days of sickness in a row. (DEMO)
Holidays during term time are not approved. (DEMO)

[Page 4]
# Uniform and appearance
Students wear the full school uniform every day: school shirt or blouse, skirt or trousers in the school colour and black school shoes. Physical education kit is worn only on PE days. (DEMO)
No jewellery except one pair of plain stud earrings. Hair must be neat and in a natural colour. (DEMO)

[Page 5]
# Phones and behaviour
Phones stay switched off and in bags during lessons. A phone used in class is kept at the office until a parent collects it. (DEMO)
Respect, punctuality and kindness are expected of every student. Merits and Spotlights are given for good work and good conduct. (DEMO)
$doc$),
    ('helm:calendar', 'Term calendar 2026-2027 (DEMO)', 'calendar', $doc$# Terms
Christmas term: Monday 7 September 2026 to Friday 18 December 2026. (DEMO dates)
Easter term: Wednesday 6 January 2027 to Thursday 1 April 2027. School reopens after the Christmas holiday on Wednesday 6 January 2027. (DEMO dates)
Summer term: Monday 19 April 2027 to Friday 2 July 2027. (DEMO dates)

# Holidays and breaks
Christmas holiday: Monday 21 December 2026 to Tuesday 5 January 2027. (DEMO dates)
Mid-term break: Monday 22 February 2027 to Friday 26 February 2027. (DEMO dates)
Public holidays follow the official Jamaican list. [Owner to fill in: confirm this year's public holiday dates]

# Exams
Mid-term exams begin on Monday 1 March 2027. End-of-term exams begin on Monday 22 March 2027. (DEMO dates)
$doc$),
    ('helm:fees', 'Fee list 2026-2027 (DEMO)', 'fees', $doc$# Fees
School fee (auxiliary fee) 2026-2027: J$12,000, due Friday 2 October 2026. (DEMO amount)
Booklist and uniform: J$8,500, due Friday 15 January 2027. (DEMO amount)
End-of-year exam fee: J$1,500, due Friday 5 March 2027. (DEMO amount)

# How to pay
Pay at the school office or by bank transfer, and keep your receipt. Receipts for every payment are in ScholarHelm JA under Fees. Online card payments are not switched on. (DEMO)
If you cannot pay on time, speak to the bursar about a payment plan. (DEMO)
$doc$),
    ('helm:uniform', 'Uniform and booklist (DEMO)', 'uniform_booklist', $doc$# Uniform
School shirt or blouse, skirt or trousers in the school colour, black school shoes and a physical education kit. [Owner to fill in: the school's own uniform list] (DEMO)

# Booklist
Mathematics textbook for your grade, English Language textbook for your grade and an atlas. [Owner to fill in: the school's booklist] (DEMO)

# Stationery
Six exercise books, a geometry set and a calculator. (DEMO)
$doc$),
    ('helm:bus', 'Bus rules (DEMO)', 'bus_rules', $doc$# Riding the school bus
Be at your stop five minutes before the bus is due. The bus does not wait after its time. (DEMO)
Stay seated with your seatbelt on. Eating and loud music are not allowed on the bus. (DEMO)
Parents can follow the bus on the Map and set a My Bus Zone alert to be told when the bus is near home. The alert can be switched off at any time. (DEMO)

# If the bus is late
The school posts a delay on ScholarHelm JA. If the bus is more than 20 minutes late, call the school office. (DEMO)
$doc$),
    ('helm:exams', 'Exam information (DEMO)', 'exams', $doc$# PEP
PEP (the Primary Exit Profile) is for Grade 6 students at primary schools. [Owner to fill in: this year's PEP dates from the Ministry of Education]

# CSEC and CAPE
CSEC and CAPE exams are set by CXC and sat in May and June. [Owner to fill in: this year's CSEC and CAPE timetable from CXC]
Exam entry fees are collected by the school office. [Owner to fill in: this year's entry fees]

# SBA deadlines
School-Based Assessments (SBA) are handed in to the subject teacher by the deadline set for each stage. The stages and dates for each subject are in ScholarHelm JA under SBA. [Owner to fill in: the school's final SBA hand-in dates]
Students must do their own SBA work. Copying or having someone else write it is not allowed. (DEMO)
$doc$),
    ('helm:safeguarding', 'Safeguarding policy (DEMO)', 'safeguarding', $doc$# Keeping children safe
If a child is in danger, is being hurt, or talks about harming themselves, tell the designated safeguarding lead the same day. Never keep it secret. (DEMO)
Designated safeguarding lead: the guidance counsellor, at the school office. [Owner to fill in: the safeguarding lead's name and phone number]
Official helpline for children in Jamaica: [Owner to fill in: confirm numbers with the school]
In an emergency, call the police on 119.
$doc$)
  ) as t(k, title, kind, body) loop
    insert into public.helm_docs (id, school_id, title, kind, body, created_by, updated_by)
    values (pg_temp.u(d.k), s, d.title, d.kind, d.body, admin_u, admin_u);
    perform private.helm_index_doc(pg_temp.u(d.k));
  end loop;
end;
$$;

commit;
