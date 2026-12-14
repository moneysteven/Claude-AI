-- ScholarHelm JA - migration v11 (1): Academics.
-- (Owner's V11 brief, 14 December 2026: "Academics, the most important part".)
--
--   1. SBA stages      each SBA has ordered stages with due dates; the
--                      teacher ticks each stage per student.
--   2. What to study   a teacher posts 1 to 12 topics before a test; each
--                      student ticks what they have revised.
--   3. Merit points    teachers give 1 to 3 points with a reason.
--   4. Early warning   attendance under 90% this term, or marks down in
--                      2 or more subjects (released marks only).
--
-- Same rules as every other table: Row Level Security on, read rules
-- only (no browser writes), every write through a checked function,
-- every change in the audit log. Parents see only their linked
-- children (in any number of schools), students only themselves,
-- teachers only the classes they teach, admins only their own school.

-- =====================================================================
-- Shared helpers
-- =====================================================================

-- "This term" for a school: the term that contains today; in a holiday,
-- the term that ended most recently; before the first term, the first.
create or replace function private.current_term(p_school uuid)
returns uuid language sql stable security definer set search_path = ''
as $$
  select t.id from public.terms t
   where t.school_id = p_school
   order by (private.today_jm() between t.starts_on and t.ends_on) desc,
            (t.starts_on <= private.today_jm()) desc,
            case when t.starts_on <= private.today_jm() then t.starts_on end desc nulls last,
            t.starts_on
   limit 1
$$;

-- "Monday 11 January 2027"
create or replace function private.long_date(p_day date)
returns text language sql stable set search_path = ''
as $$ select trim(to_char(p_day, 'FMDay')) || ' ' || to_char(p_day, 'FMDD') || ' ' || trim(to_char(p_day, 'FMMonth')) || ' ' || to_char(p_day, 'YYYY') $$;

-- A student's display name.
create or replace function private.student_name(p_student uuid)
returns text language sql stable security definer set search_path = ''
as $$ select coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name from public.students s where s.id = p_student $$;

-- The children the caller may see as family: themselves (a student)
-- or the children they are a linked parent of, in every school.
create or replace function private.my_family_students()
returns setof uuid language sql stable security definer set search_path = ''
as $$
  select st.id from public.students st
   where st.deleted_at is null and st.status = 'enrolled'
     and (rls.is_student_self(st.id) or rls.is_guardian_of(st.id))
$$;

-- The class an assessment belongs to (null when the assessment is deleted).
create or replace function rls.class_of_assessment(p_assessment uuid)
returns uuid language sql stable security definer set search_path = ''
as $$
  select cs.class_id from public.assessments a join public.class_subjects cs on cs.id = a.class_subject_id
   where a.id = p_assessment and a.deleted_at is null
$$;

-- =====================================================================
-- 1. SBA stages
-- An SBA is an assessment of kind 'sba' (as before). It now has ordered
-- stages, each with a due date, and a tick per student per stage.
-- =====================================================================
create table public.sba_stages (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  assessment_id uuid not null,
  seq smallint not null check (seq between 1 and 8),
  title text not null check (char_length(title) between 1 and 60),
  due_on date not null,
  created_at timestamptz not null default now(),
  unique (school_id, id),
  unique (assessment_id, seq),
  foreign key (school_id, assessment_id) references public.assessments(school_id, id) on delete cascade
);
create index sba_stages_assessment on public.sba_stages (assessment_id, seq);

create table public.sba_stage_done (
  stage_id uuid not null,
  student_id uuid not null,
  school_id uuid not null,
  done_at timestamptz not null default now(),
  ticked_by uuid not null references public.profiles(id),
  primary key (stage_id, student_id),
  foreign key (school_id, stage_id) references public.sba_stages(school_id, id) on delete cascade,
  foreign key (school_id, student_id) references public.students(school_id, id)
);
create index sba_stage_done_student on public.sba_stage_done (student_id);

-- =====================================================================
-- 2. What to study
-- =====================================================================
create table public.study_lists (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  class_subject_id uuid not null,
  test_on date not null,
  note text check (note is null or char_length(note) <= 300),
  posted_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, id),
  foreign key (school_id, class_subject_id) references public.class_subjects(school_id, id)
);
create index study_lists_cs on public.study_lists (class_subject_id, test_on) where deleted_at is null;

create table public.study_topics (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  list_id uuid not null,
  seq smallint not null check (seq between 1 and 12),
  topic text not null check (char_length(topic) between 1 and 120),
  unique (school_id, id),
  unique (list_id, seq),
  foreign key (school_id, list_id) references public.study_lists(school_id, id) on delete cascade
);

create table public.study_ticks (
  topic_id uuid not null,
  student_id uuid not null,
  school_id uuid not null,
  ticked_at timestamptz not null default now(),
  primary key (topic_id, student_id),
  foreign key (school_id, topic_id) references public.study_topics(school_id, id) on delete cascade,
  foreign key (school_id, student_id) references public.students(school_id, id)
);
create index study_ticks_student on public.study_ticks (student_id);

-- =====================================================================
-- 3. Merit points
-- =====================================================================
-- A short list of reasons. GUESS: the owner or each school may want
-- different words. [Owner to fill in: merit reasons]
create type public.merit_reason as enum (
  'excellent_work', 'big_effort', 'helping_others', 'good_conduct', 'leadership', 'most_improved'
);

create or replace function private.merit_label(p_reason public.merit_reason)
returns text language sql immutable set search_path = ''
as $$
  select case p_reason
    when 'excellent_work' then 'Excellent work'
    when 'big_effort' then 'Big effort'
    when 'helping_others' then 'Helping others'
    when 'good_conduct' then 'Good conduct'
    when 'leadership' then 'Leadership'
    when 'most_improved' then 'Most improved' end
$$;

create table public.merit_points (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  term_id uuid not null,
  points smallint not null check (points between 1 and 3),
  reason public.merit_reason not null,
  given_by uuid not null references public.profiles(id),
  given_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, id),
  foreign key (school_id, student_id) references public.students(school_id, id),
  foreign key (school_id, term_id) references public.terms(school_id, id)
);
create index merit_points_student on public.merit_points (student_id, term_id) where deleted_at is null;

-- =====================================================================
-- Lock down, read rules, audit trail
-- =====================================================================
alter table public.sba_stages enable row level security;
alter table public.sba_stage_done enable row level security;
alter table public.study_lists enable row level security;
alter table public.study_topics enable row level security;
alter table public.study_ticks enable row level security;
alter table public.merit_points enable row level security;
revoke all on public.sba_stages, public.sba_stage_done, public.study_lists, public.study_topics,
  public.study_ticks, public.merit_points from anon, authenticated;

-- Class material (stages, study lists, topics): the class's teachers,
-- its students and their parents, and the school admin.
create policy sba_stages_read on public.sba_stages for select to authenticated
  using (rls.can_read_class(rls.class_of_assessment(assessment_id)));
create policy study_lists_read on public.study_lists for select to authenticated
  using (deleted_at is null and rls.can_read_class(rls.class_of_class_subject(class_subject_id)));
create policy study_topics_read on public.study_topics for select to authenticated
  using (exists (select 1 from public.study_lists l where l.id = list_id));  -- inherits study_lists_read

-- One child's own record (ticks and points): the child, their parents,
-- a teacher of their class, and the school admin.
create policy sba_stage_done_read on public.sba_stage_done for select to authenticated
  using (rls.can_read_student(student_id));
create policy study_ticks_read on public.study_ticks for select to authenticated
  using (rls.can_read_student(student_id));
create policy merit_points_read on public.merit_points for select to authenticated
  using (deleted_at is null and rls.can_read_student(student_id));

grant select on public.sba_stages, public.sba_stage_done, public.study_lists, public.study_topics,
  public.study_ticks, public.merit_points to authenticated;

create trigger zz_audit after insert or update or delete on public.sba_stages for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.sba_stage_done for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.study_lists for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.study_topics for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.study_ticks for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.merit_points for each row execute function private.write_audit();

-- =====================================================================
-- Server functions: SBA stages
-- =====================================================================

-- Teacher of the subject (or the school admin) creates an SBA with its
-- stages. p_stages: [{"title": "Plan and topic", "due_on": "2027-01-11"}, ...]
-- 1 to 8 stages, in order, each due on or after the one before.
create or replace function public.create_sba(p_class_subject_id uuid, p_title text, p_stages jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in(); v_school uuid; v_id uuid; v_term uuid;
  v_today date := private.today_jm(); v_stage jsonb; v_title text; v_due date; v_prev date; v_n int := 0; v_last date;
begin
  select school_id into v_school from public.class_subjects where id = p_class_subject_id;
  if v_school is null or not (rls.teaches_subject(p_class_subject_id) or rls.is_admin(v_school)) then
    perform private.fail('not_allowed');
  end if;
  perform private.hit_rate_limit('create_sba', v_uid::text, 30, interval '1 hour');
  if p_stages is null or jsonb_typeof(p_stages) <> 'array' or jsonb_array_length(p_stages) not between 1 and 8 then
    perform private.fail('invalid_input', 'An SBA needs 1 to 8 stages.');
  end if;
  -- Check every stage before writing anything.
  for v_stage in select * from jsonb_array_elements(p_stages) loop
    v_title := private.clean_text(v_stage ->> 'title', 'Stage name', 1, 60);
    begin
      v_due := (v_stage ->> 'due_on')::date;
    exception when others then
      perform private.fail('invalid_input', 'Each stage needs a due date.');
    end;
    if v_due is null or v_due < v_today or v_due > v_today + 400 then
      perform private.fail('invalid_input', 'Stage dates must be from today to about a year ahead.');
    end if;
    if v_prev is not null and v_due < v_prev then
      perform private.fail('invalid_input', 'Each stage must be due on or after the stage before it.');
    end if;
    v_prev := v_due;
  end loop;
  v_last := v_prev;
  -- The SBA belongs to the term its final stage falls in (or this term).
  select t.id into v_term from public.terms t where t.school_id = v_school and v_last between t.starts_on and t.ends_on limit 1;
  v_term := coalesce(v_term, private.current_term(v_school));
  if v_term is null then perform private.fail('invalid_input', 'The school has no terms set up yet.'); end if;

  insert into public.assessments (school_id, class_subject_id, term_id, title, kind, max_score, due_on, created_by)
  values (v_school, p_class_subject_id, v_term, private.clean_text(p_title, 'Title', 1, 120), 'sba', 100, v_last, v_uid)
  returning id into v_id;
  for v_stage in select * from jsonb_array_elements(p_stages) loop
    v_n := v_n + 1;
    insert into public.sba_stages (school_id, assessment_id, seq, title, due_on)
    values (v_school, v_id, v_n, btrim(v_stage ->> 'title'), (v_stage ->> 'due_on')::date);
  end loop;
  return v_id;
end;
$$;

-- Teacher ticks (or unticks) one stage for one student. The parents
-- are told when a stage is ticked.
create or replace function public.set_sba_stage_done(p_stage_id uuid, p_student_id uuid, p_done boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in(); v_stage public.sba_stages; v_a public.assessments; v_class uuid;
  v_total int; v_subject text; v_rows int;
begin
  select * into v_stage from public.sba_stages where id = p_stage_id;
  if not found then perform private.fail('not_found'); end if;
  select * into v_a from public.assessments where id = v_stage.assessment_id and deleted_at is null and kind = 'sba';
  if not found then perform private.fail('not_found'); end if;
  if not (rls.teaches_subject(v_a.class_subject_id) or rls.is_admin(v_a.school_id)) then
    perform private.fail('not_allowed');
  end if;
  v_class := rls.class_of_class_subject(v_a.class_subject_id);
  if not exists (select 1 from public.students s where s.id = p_student_id and s.class_id = v_class
                   and s.deleted_at is null and s.status = 'enrolled') then
    perform private.fail('not_allowed', 'This student is not in this class.');
  end if;
  if p_done then
    insert into public.sba_stage_done (stage_id, student_id, school_id, ticked_by)
    values (p_stage_id, p_student_id, v_a.school_id, v_uid)
    on conflict (stage_id, student_id) do nothing;
    get diagnostics v_rows = row_count;
    if v_rows > 0 then
      select count(*) into v_total from public.sba_stages where assessment_id = v_a.id;
      select sj.name into v_subject from public.class_subjects cs join public.subjects sj on sj.id = cs.subject_id where cs.id = v_a.class_subject_id;
      perform private.notify_guardians(p_student_id, 'sba_stage_done',
        left(v_subject || ' SBA: stage ' || v_stage.seq || ' done', 120),
        private.student_name(p_student_id) || ' finished stage ' || v_stage.seq || ' of ' || v_total || ': ' || v_stage.title || '.',
        '/sba');
    end if;
  else
    delete from public.sba_stage_done where stage_id = p_stage_id and student_id = p_student_id;
  end if;
end;
$$;

-- Students and parents: every SBA for the caller's own children (or
-- themselves), with each stage and where they are now.
create or replace function public.sba_family()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(kid order by kid ->> 'name'), '[]'::jsonb) from (
    select jsonb_build_object(
      'student_id', st.id, 'name', private.student_name(st.id), 'school', sc.name,
      'sbas', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', a.id, 'title', a.title, 'subject', sj.name,
          'stages', (select jsonb_agg(jsonb_build_object('id', g.id, 'seq', g.seq, 'title', g.title, 'due_on', g.due_on,
                                                         'done', exists (select 1 from public.sba_stage_done d where d.stage_id = g.id and d.student_id = st.id))
                                      order by g.seq)
                       from public.sba_stages g where g.assessment_id = a.id))
          order by a.due_on, sj.name)
          from public.assessments a
          join public.class_subjects cs on cs.id = a.class_subject_id
          join public.subjects sj on sj.id = cs.subject_id
         where cs.class_id = st.class_id and a.kind = 'sba' and a.deleted_at is null
           and exists (select 1 from public.sba_stages g where g.assessment_id = a.id)), '[]'::jsonb)) as kid
      from public.students st join public.schools sc on sc.id = st.school_id
     where st.id in (select private.my_family_students())
  ) k
$$;

-- Teacher (or admin): the SBAs in the subjects they teach, with how
-- many students have finished each stage.
create or replace function public.sba_teacher(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_admin boolean; v_me uuid;
begin
  perform private.require_signed_in();
  v_admin := rls.is_admin(p_school);
  v_me := rls.my_membership(p_school, 'teacher');
  if not v_admin and v_me is null then perform private.fail('not_allowed'); end if;
  return jsonb_build_object(
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object('class_subject_id', cs.id, 'class', c.name, 'subject', sj.name) order by c.name, sj.name)
        from public.class_subjects cs join public.classes c on c.id = cs.class_id and c.deleted_at is null
        join public.subjects sj on sj.id = cs.subject_id
       where cs.school_id = p_school and (cs.teacher_id = v_me or (v_admin and v_me is null))), '[]'::jsonb),
    'sbas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'title', a.title, 'class', c.name, 'subject', sj.name,
        'students', (select count(*) from public.students s where s.class_id = c.id and s.deleted_at is null and s.status = 'enrolled'),
        'stages', coalesce((select jsonb_agg(jsonb_build_object('seq', g.seq, 'title', g.title, 'due_on', g.due_on,
                                     'done', (select count(*) from public.sba_stage_done d join public.students s on s.id = d.student_id
                                               where d.stage_id = g.id and s.class_id = c.id and s.deleted_at is null and s.status = 'enrolled'))
                                     order by g.seq)
                     from public.sba_stages g where g.assessment_id = a.id), '[]'::jsonb))
        order by a.due_on, c.name, sj.name)
        from public.assessments a
        join public.class_subjects cs on cs.id = a.class_subject_id
        join public.classes c on c.id = cs.class_id and c.deleted_at is null
        join public.subjects sj on sj.id = cs.subject_id
       where a.school_id = p_school and a.kind = 'sba' and a.deleted_at is null
         and (cs.teacher_id = v_me or (v_admin and v_me is null))), '[]'::jsonb));
end;
$$;

-- One SBA as a grid: students down, stages across.
create or replace function public.sba_grid(p_assessment_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_a public.assessments; v_class uuid;
begin
  perform private.require_signed_in();
  select * into v_a from public.assessments where id = p_assessment_id and deleted_at is null and kind = 'sba';
  if not found then perform private.fail('not_found'); end if;
  if not (rls.teaches_subject(v_a.class_subject_id) or rls.is_admin(v_a.school_id)) then perform private.fail('not_allowed'); end if;
  v_class := rls.class_of_class_subject(v_a.class_subject_id);
  return jsonb_build_object(
    'id', v_a.id, 'title', v_a.title,
    'class', (select name from public.classes where id = v_class),
    'subject', (select sj.name from public.class_subjects cs join public.subjects sj on sj.id = cs.subject_id where cs.id = v_a.class_subject_id),
    'stages', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'seq', g.seq, 'title', g.title, 'due_on', g.due_on) order by g.seq)
                          from public.sba_stages g where g.assessment_id = v_a.id), '[]'::jsonb),
    'students', coalesce((select jsonb_agg(jsonb_build_object(
                     'id', s.id, 'name', coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name,
                     'done', coalesce((select jsonb_agg(g.seq order by g.seq) from public.sba_stage_done d
                                        join public.sba_stages g on g.id = d.stage_id
                                       where d.student_id = s.id and g.assessment_id = v_a.id), '[]'::jsonb))
                     order by s.last_name, s.first_name)
                   from public.students s where s.class_id = v_class and s.deleted_at is null and s.status = 'enrolled'), '[]'::jsonb));
end;
$$;

-- =====================================================================
-- Server functions: What to study
-- =====================================================================

-- Teacher posts topics for a test in a subject they teach. Every parent
-- of a child in the class gets one in-app notification (no email or SMS).
create or replace function public.post_study_list(
  p_class_subject_id uuid, p_test_on date, p_topics text[], p_note text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in(); v_school uuid; v_class uuid; v_id uuid; v_today date := private.today_jm();
  v_topic text; v_n int := 0; v_subject text; v_clean text[] := '{}';
begin
  select cs.school_id, cs.class_id into v_school, v_class from public.class_subjects cs where cs.id = p_class_subject_id;
  if v_school is null or not (rls.teaches_subject(p_class_subject_id) or rls.is_admin(v_school)) then
    perform private.fail('not_allowed');
  end if;
  perform private.hit_rate_limit('post_study_list', v_uid::text, 30, interval '1 hour');
  if p_test_on is null or p_test_on < v_today or p_test_on > v_today + 180 then
    perform private.fail('invalid_input', 'The test date must be from today to about 6 months ahead.');
  end if;
  foreach v_topic in array coalesce(p_topics, '{}') loop
    v_topic := btrim(coalesce(v_topic, ''));
    continue when v_topic = '';
    v_clean := v_clean || private.clean_text(v_topic, 'Topic', 1, 120);
  end loop;
  if cardinality(v_clean) not between 1 and 12 then
    perform private.fail('invalid_input', 'Give 1 to 12 topics.');
  end if;
  insert into public.study_lists (school_id, class_subject_id, test_on, note, posted_by)
  values (v_school, p_class_subject_id, p_test_on, private.clean_text(p_note, 'Note', 0, 300), v_uid)
  returning id into v_id;
  foreach v_topic in array v_clean loop
    v_n := v_n + 1;
    insert into public.study_topics (school_id, list_id, seq, topic) values (v_school, v_id, v_n, v_topic);
  end loop;

  select sj.name into v_subject from public.class_subjects cs join public.subjects sj on sj.id = cs.subject_id where cs.id = p_class_subject_id;
  -- One notification per parent, even with two children in the class.
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select distinct on (g.guardian_user_id) v_school, g.guardian_user_id, 'study_list',
         left('What to study: ' || v_subject, 120),
         left('Test on ' || private.long_date(p_test_on) || '. ' || v_n || ' topic' || case when v_n = 1 then '' else 's' end || ' to revise.', 500),
         '/study'
    from public.guardian_links g join public.students s on s.id = g.student_id
   where s.class_id = v_class and s.deleted_at is null and s.status = 'enrolled'
     and g.deleted_at is null and g.receives_alerts;
  return v_id;
end;
$$;

-- A student ticks (or unticks) a topic they have revised.
create or replace function public.tick_study_topic(p_topic_id uuid, p_done boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_t public.study_topics; v_l public.study_lists; v_student uuid;
begin
  select * into v_t from public.study_topics where id = p_topic_id;
  if not found then perform private.fail('not_found'); end if;
  select * into v_l from public.study_lists where id = v_t.list_id and deleted_at is null;
  if not found then perform private.fail('not_found'); end if;
  select st.id into v_student from public.students st
   where st.user_id = v_uid and st.school_id = v_l.school_id
     and st.class_id = rls.class_of_class_subject(v_l.class_subject_id);
  if v_student is null or not rls.is_student_self(v_student) then perform private.fail('not_allowed'); end if;
  if p_done then
    insert into public.study_ticks (topic_id, student_id, school_id) values (p_topic_id, v_student, v_l.school_id)
    on conflict (topic_id, student_id) do nothing;
  else
    delete from public.study_ticks where topic_id = p_topic_id and student_id = v_student;
  end if;
end;
$$;

-- Students and parents: study lists for tests from 3 days ago onwards.
create or replace function public.study_family()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(kid order by kid ->> 'name'), '[]'::jsonb) from (
    select jsonb_build_object(
      'student_id', st.id, 'name', private.student_name(st.id), 'school', sc.name,
      'lists', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', l.id, 'subject', sj.name, 'test_on', l.test_on, 'note', l.note,
          'topics', (select jsonb_agg(jsonb_build_object('id', t.id, 'seq', t.seq, 'topic', t.topic,
                                                         'done', exists (select 1 from public.study_ticks k where k.topic_id = t.id and k.student_id = st.id))
                                      order by t.seq)
                       from public.study_topics t where t.list_id = l.id))
          order by l.test_on, sj.name)
          from public.study_lists l
          join public.class_subjects cs on cs.id = l.class_subject_id
          join public.subjects sj on sj.id = cs.subject_id
         where cs.class_id = st.class_id and l.deleted_at is null
           and l.test_on >= private.today_jm() - 3), '[]'::jsonb)) as kid
      from public.students st join public.schools sc on sc.id = st.school_id
     where st.id in (select private.my_family_students())
  ) k
$$;

-- Teacher (or admin): the study lists in the subjects they teach, and
-- how many students have revised every topic.
create or replace function public.study_teacher(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_admin boolean; v_me uuid;
begin
  perform private.require_signed_in();
  v_admin := rls.is_admin(p_school);
  v_me := rls.my_membership(p_school, 'teacher');
  if not v_admin and v_me is null then perform private.fail('not_allowed'); end if;
  return jsonb_build_object(
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object('class_subject_id', cs.id, 'class', c.name, 'subject', sj.name) order by c.name, sj.name)
        from public.class_subjects cs join public.classes c on c.id = cs.class_id and c.deleted_at is null
        join public.subjects sj on sj.id = cs.subject_id
       where cs.school_id = p_school and (cs.teacher_id = v_me or (v_admin and v_me is null))), '[]'::jsonb),
    'lists', coalesce((
      select jsonb_agg(x order by x ->> 'test_on' desc) from (
        select jsonb_build_object(
          'id', l.id, 'class', c.name, 'subject', sj.name, 'test_on', l.test_on, 'note', l.note,
          'topics', (select jsonb_agg(t.topic order by t.seq) from public.study_topics t where t.list_id = l.id),
          'students', (select count(*) from public.students s where s.class_id = c.id and s.deleted_at is null and s.status = 'enrolled'),
          'revised_all', (select count(*) from public.students s
                           where s.class_id = c.id and s.deleted_at is null and s.status = 'enrolled'
                             and not exists (select 1 from public.study_topics t where t.list_id = l.id
                                              and not exists (select 1 from public.study_ticks k where k.topic_id = t.id and k.student_id = s.id)))) as x
          from public.study_lists l
          join public.class_subjects cs on cs.id = l.class_subject_id
          join public.classes c on c.id = cs.class_id and c.deleted_at is null
          join public.subjects sj on sj.id = cs.subject_id
         where l.school_id = p_school and l.deleted_at is null and l.test_on >= private.today_jm() - 30
           and (cs.teacher_id = v_me or (v_admin and v_me is null))
         limit 100) q), '[]'::jsonb));
end;
$$;

-- =====================================================================
-- Server functions: Merit points
-- =====================================================================

-- A teacher gives 1 to 3 points to a student they teach. The student
-- and the parents are told.
create or replace function public.give_merit(p_student_id uuid, p_points int, p_reason public.merit_reason)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_st public.students; v_term uuid; v_id uuid; v_text text;
begin
  select * into v_st from public.students where id = p_student_id and deleted_at is null and status = 'enrolled';
  if not found or rls.my_membership(v_st.school_id, 'teacher') is null or not rls.teaches_student(p_student_id) then
    perform private.fail('not_allowed', 'Teachers give merit points to students they teach.');
  end if;
  if p_points is null or p_points not between 1 and 3 then perform private.fail('invalid_input', 'Give 1, 2 or 3 points.'); end if;
  if p_reason is null then perform private.fail('invalid_input', 'Choose a reason.'); end if;
  perform private.hit_rate_limit('give_merit', v_uid::text, 200, interval '1 hour');
  v_term := private.current_term(v_st.school_id);
  if v_term is null then perform private.fail('invalid_input', 'The school has no terms set up yet.'); end if;
  insert into public.merit_points (school_id, student_id, term_id, points, reason, given_by)
  values (v_st.school_id, p_student_id, v_term, p_points, p_reason, v_uid)
  returning id into v_id;
  v_text := p_points || ' merit point' || case when p_points = 1 then '' else 's' end || ': ' || private.merit_label(p_reason) || '.';
  perform private.notify_guardians(p_student_id, 'merit_points',
    left('Merit points for ' || coalesce(v_st.preferred_name, v_st.first_name), 120), v_text, '/merits');
  if v_st.user_id is not null then
    insert into public.notifications (school_id, user_id, kind, title, body, link)
    values (v_st.school_id, v_st.user_id, 'merit_points', 'You got merit points', v_text, '/merits');
  end if;
  return v_id;
end;
$$;

-- Students and parents: this term's total and list, per child.
create or replace function public.merits_family()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(kid order by kid ->> 'name'), '[]'::jsonb) from (
    select jsonb_build_object(
      'student_id', st.id, 'name', private.student_name(st.id), 'school', sc.name,
      'term', (select t.name from public.terms t where t.id = private.current_term(st.school_id)),
      'total', coalesce((select sum(mp.points) from public.merit_points mp
                          where mp.student_id = st.id and mp.deleted_at is null and mp.term_id = private.current_term(st.school_id)), 0),
      'items', coalesce((select jsonb_agg(jsonb_build_object('id', mp.id, 'points', mp.points, 'reason', mp.reason,
                                                             'reason_label', private.merit_label(mp.reason), 'given_at', mp.given_at,
                                                             'given_by', p.first_name || ' ' || p.last_name)
                                          order by mp.given_at desc)
                           from public.merit_points mp left join public.profiles p on p.id = mp.given_by
                          where mp.student_id = st.id and mp.deleted_at is null
                            and mp.term_id = private.current_term(st.school_id)), '[]'::jsonb)) as kid
      from public.students st join public.schools sc on sc.id = st.school_id
     where st.id in (select private.my_family_students())
  ) k
$$;

-- Teacher: the students they teach with this term's totals, and the
-- points they gave most recently.
create or replace function public.merits_teacher(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_term uuid;
begin
  perform private.require_signed_in();
  if rls.my_membership(p_school, 'teacher') is null then perform private.fail('not_allowed'); end if;
  v_term := private.current_term(p_school);
  return jsonb_build_object(
    'term', (select t.name from public.terms t where t.id = v_term),
    'students', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'name', coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name,
                                          'class', c.name,
                                          'total', coalesce((select sum(mp.points) from public.merit_points mp
                                                              where mp.student_id = s.id and mp.term_id = v_term and mp.deleted_at is null), 0))
                       order by c.name, s.last_name, s.first_name)
        from public.students s join public.classes c on c.id = s.class_id
       where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled' and rls.teaches_student(s.id)), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(x order by x ->> 'given_at' desc) from (
        select jsonb_build_object('id', mp.id, 'student', private.student_name(mp.student_id), 'points', mp.points,
                                  'reason_label', private.merit_label(mp.reason), 'given_at', mp.given_at) as x
          from public.merit_points mp
         where mp.school_id = p_school and mp.given_by = auth.uid() and mp.deleted_at is null
         order by mp.given_at desc limit 20) q), '[]'::jsonb));
end;
$$;

-- School admin: this term's totals by class.
create or replace function public.merit_totals_by_class(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_term uuid;
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  v_term := private.current_term(p_school);
  return jsonb_build_object(
    'term', (select t.name from public.terms t where t.id = v_term),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', c.id, 'class', c.name,
        'students', (select count(*) from public.students s where s.class_id = c.id and s.deleted_at is null and s.status = 'enrolled'),
        'points', coalesce((select sum(mp.points) from public.merit_points mp join public.students s on s.id = mp.student_id
                             where s.class_id = c.id and mp.term_id = v_term and mp.deleted_at is null), 0),
        'students_with_points', (select count(distinct mp.student_id) from public.merit_points mp join public.students s on s.id = mp.student_id
                                  where s.class_id = c.id and mp.term_id = v_term and mp.deleted_at is null))
        order by c.grade_level, c.name)
        from public.classes c where c.school_id = p_school and c.deleted_at is null), '[]'::jsonb));
end;
$$;

-- =====================================================================
-- Server function: Early warning
-- For a teacher: their form class, or the classes they teach if they
-- have no form class. For a dean (behaviour lead), guidance counsellor
-- or the school admin: the whole school.
-- A student is listed when attendance this term is under 90%, or when
-- their latest released mark is lower than the one before it in 2 or
-- more subjects. The reasons are given in plain words.
-- =====================================================================
create or replace function public.early_warning(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_whole boolean; v_me uuid; v_classes uuid[]; v_scope text; v_term public.terms; v_to date;
begin
  perform private.require_signed_in();
  v_whole := rls.is_admin(p_school) or rls.has_cap(p_school, 'counsellor') or rls.has_cap(p_school, 'behaviour_lead');
  if v_whole then
    v_scope := 'school';
    select coalesce(array_agg(c.id), '{}') into v_classes from public.classes c where c.school_id = p_school and c.deleted_at is null;
  else
    v_me := rls.my_membership(p_school, 'teacher');
    if v_me is null then perform private.fail('not_allowed'); end if;
    select coalesce(array_agg(c.id), '{}') into v_classes from public.classes c
     where c.school_id = p_school and c.deleted_at is null and c.form_teacher_id = v_me;
    v_scope := 'form';
    if cardinality(v_classes) = 0 then
      v_scope := 'taught';
      select coalesce(array_agg(distinct c.id), '{}') into v_classes from public.classes c
        join public.class_subjects cs on cs.class_id = c.id
       where c.school_id = p_school and c.deleted_at is null and cs.teacher_id = v_me;
    end if;
  end if;

  select * into v_term from public.terms where id = private.current_term(p_school);
  v_to := least(private.today_jm(), v_term.ends_on);

  return jsonb_build_object(
    'scope', v_scope,
    'term', case when v_term.id is not null then jsonb_build_object('name', v_term.name, 'starts_on', v_term.starts_on, 'ends_on', v_term.ends_on) end,
    'threshold', 90,
    'students', coalesce((
      with pupils as (
        select s.id, coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name as name, c.name as class, c.grade_level
          from public.students s join public.classes c on c.id = s.class_id
         where s.class_id = any (v_classes) and s.deleted_at is null and s.status = 'enrolled'
      ),
      att as (
        select p.id,
               count(*) as total,
               count(*) filter (where am.status in ('present', 'late')) as attended,
               count(*) filter (where am.status = 'excused') as excused
          from pupils p
          join public.attendance_marks am on am.student_id = p.id
          join public.attendance_registers r on r.id = am.register_id
         where v_term.id is not null and r.register_date between v_term.starts_on and v_to
         group by p.id
      ),
      pct as (
        select id, round(100.0 * attended / nullif(total - excused, 0), 1) as attendance from att
      ),
      ranked as (
        select p.id, sj.name as subject,
               round(100.0 * mk.score / a.max_score) as pc,
               row_number() over (partition by p.id, a.class_subject_id order by coalesce(a.released_at, a.created_at) desc, a.created_at desc) as rn
          from pupils p
          join public.marks mk on mk.student_id = p.id and mk.score is not null
          join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null and a.released_at is not null
          join public.class_subjects cs on cs.id = a.class_subject_id
          join public.subjects sj on sj.id = cs.subject_id
      ),
      drops as (
        select l.id, count(*) as n,
               string_agg(l.subject || ' ' || prev.pc || '% to ' || l.pc || '%', ', ' order by l.subject) as detail
          from ranked l join ranked prev on prev.id = l.id and prev.subject = l.subject and prev.rn = 2
         where l.rn = 1 and l.pc < prev.pc
         group by l.id
      )
      select jsonb_agg(jsonb_build_object(
               'student_id', p.id, 'name', p.name, 'class', p.class,
               'attendance_percent', pc.attendance,
               'subjects_down', coalesce(d.n, 0),
               'reasons', to_jsonb(array_remove(array[
                  case when pc.attendance < 90 then 'Attendance this term is ' || trim(to_char(pc.attendance, 'FM990.0')) || '% (under 90%).' end,
                  case when coalesce(d.n, 0) >= 2 then 'Marks down in ' || d.n || ' subjects: ' || d.detail || '.' end], null)))
             order by p.grade_level, p.class, p.name)
        from pupils p
        left join pct pc on pc.id = p.id
        left join drops d on d.id = p.id
       where pc.attendance < 90 or coalesce(d.n, 0) >= 2), '[]'::jsonb));
end;
$$;

-- =====================================================================
-- Who may call what
-- =====================================================================
revoke all on function private.current_term(uuid), private.long_date(date), private.student_name(uuid),
  private.my_family_students(), private.merit_label(public.merit_reason) from public, anon, authenticated;

revoke all on function rls.class_of_assessment(uuid) from public, anon;
grant execute on function rls.class_of_assessment(uuid) to authenticated;

revoke all on function
  public.create_sba(uuid, text, jsonb), public.set_sba_stage_done(uuid, uuid, boolean), public.sba_family(),
  public.sba_teacher(uuid), public.sba_grid(uuid),
  public.post_study_list(uuid, date, text[], text), public.tick_study_topic(uuid, boolean), public.study_family(),
  public.study_teacher(uuid),
  public.give_merit(uuid, int, public.merit_reason), public.merits_family(), public.merits_teacher(uuid),
  public.merit_totals_by_class(uuid), public.early_warning(uuid)
  from public, anon;
grant execute on function
  public.create_sba(uuid, text, jsonb), public.set_sba_stage_done(uuid, uuid, boolean), public.sba_family(),
  public.sba_teacher(uuid), public.sba_grid(uuid),
  public.post_study_list(uuid, date, text[], text), public.tick_study_topic(uuid, boolean), public.study_family(),
  public.study_teacher(uuid),
  public.give_merit(uuid, int, public.merit_reason), public.merits_family(), public.merits_teacher(uuid),
  public.merit_totals_by_class(uuid), public.early_warning(uuid)
  to authenticated;

-- Rate limits for the new writes are set inside each function
-- (create_sba 30/hour, post_study_list 30/hour, give_merit 200/hour).
