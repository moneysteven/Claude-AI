-- Checkpoint 5 of the owner's final locked design prompt (Sunday 27 December 2026):
-- "SCREEN 3 - PROGRESS: grades live, so no surprises on report day ... Tapping a
-- subject opens its coursework, topics and grades, with weak topics flagged in
-- orange/red."
--
-- 1. public.assessments.topic: the topic a piece of work covers (for example
--    "Fractions"), set by the subject's teacher (or the school admin) when the work
--    is created, through public.set_assessment_topic. Optional: work without a topic
--    is listed as "Other work".
--
-- 2. public.family_progress(p_student): everything the Progress screen needs for one
--    child, in one call, for the child's own guardians and the student themselves:
--      * the child (name, school name) and the school's current term
--        (private.current_term: the term today is in, else the latest term that has
--        started),
--      * the school's Good / Watch / Support cut-offs for marks and for attendance
--        (public.grade_colour_cutoffs; no row = the owner's 75 and 55),
--      * each subject's average over the term's RELEASED, marked work (marks the
--        teacher has not released are never counted or shown), with every piece of
--        work and a topic breakdown,
--      * the term average (the mean of the subject averages, so each subject counts
--        the same) and the number of subjects,
--      * the trend: the term average now, minus the term average counting only the
--        work released in the first half of the term so far (null when there is no
--        work from both halves; nothing is invented),
--      * attendance this term (present and late over the marked days, excused days
--        left out, as on Home), null when no register has been taken,
--      * the Teacher Spotlight: the latest teacher comment on a released mark this
--        term whose mark is in the Good band (null when there is none).
--    All percentages are whole numbers, so the colour always matches the number shown.
--    Signed in, counted against the read limit, logged, POST only (VOLATILE).

alter table public.assessments add column topic text
  check (topic is null or (char_length(topic) between 1 and 80 and topic = btrim(topic)));
comment on column public.assessments.topic is
  'Checkpoint 5: the topic this work covers (e.g. Fractions), for the Progress topic breakdown. Optional.';

create or replace function public.set_assessment_topic(p_assessment uuid, p_topic text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in();
  v_a public.assessments;
  v_topic text := nullif(btrim(coalesce(p_topic, '')), '');
begin
  select * into v_a from public.assessments where id = p_assessment and deleted_at is null;
  if v_a.id is null or not (rls.teaches_subject(v_a.class_subject_id) or rls.is_admin(v_a.school_id)) then
    perform private.fail('not_allowed');
  end if;
  if v_topic is not null then v_topic := private.clean_text(v_topic, 'Topic', 1, 80); end if;
  update public.assessments set topic = v_topic where id = v_a.id;
end;
$$;
revoke all on function public.set_assessment_topic(uuid, text) from public, anon;
grant execute on function public.set_assessment_topic(uuid, text) to authenticated;

-- The mean of the per-subject means over a set of (subject, exact percent) rows, as a whole number.
create or replace function private.ck5_mean_of_subjects(p_rows jsonb)
returns int language sql immutable set search_path = ''
as $$
  select round(avg(s.m))::int from (
    select avg((r ->> 'pct')::numeric) as m from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) r group by r ->> 'subject'
  ) s
$$;
revoke all on function private.ck5_mean_of_subjects(jsonb) from public, anon, authenticated;

create or replace function public.family_progress(p_student uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_today date := private.today_jm();
  v_kid record;
  v_term public.terms;
  v_to date;
  v_mid date;
  v_cut record;
  v_rows jsonb;
  v_avg int;
  v_early int;
  v_has_late boolean;
  v_out jsonb;
begin
  perform private.require_signed_in();
  if p_student is null or not (rls.is_guardian_of(p_student) or rls.is_student_self(p_student)) then
    perform private.fail('not_allowed');
  end if;
  perform private.count_read();

  select s.id, s.school_id, coalesce(s.preferred_name, s.first_name) as first_name, s.last_name, sc.name as school_name
    into v_kid
    from public.students s join public.schools sc on sc.id = s.school_id
   where s.id = p_student and s.deleted_at is null;

  select coalesce(c.grade_good_from, 75) as gg, coalesce(c.grade_watch_from, 55) as gw,
         coalesce(c.attendance_good_from, 75) as ag, coalesce(c.attendance_watch_from, 55) as aw
    into v_cut
    from (select 1) one left join public.grade_colour_cutoffs c on c.school_id = v_kid.school_id;

  select * into v_term from public.terms where id = private.current_term(v_kid.school_id);
  v_to := least(v_today, v_term.ends_on);
  v_mid := v_term.starts_on + greatest(0, (v_to - v_term.starts_on)) / 2;

  -- Every released, marked piece of work this term (never unreleased marks).
  select coalesce(jsonb_agg(jsonb_build_object(
           'subject', sj.name, 'title', a.title, 'kind', a.kind, 'topic', a.topic,
           'score', mk.score, 'max', a.max_score,
           'pct', 100.0 * mk.score / a.max_score,
           'percent', round(100.0 * mk.score / a.max_score)::int,
           'released_on', (a.released_at at time zone 'America/Jamaica')::date,
           'comment', nullif(btrim(coalesce(mk.comment, '')), ''))
         order by sj.name, a.released_at desc, a.title), '[]'::jsonb)
    into v_rows
    from public.marks mk
    join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null and a.released_at is not null
    join public.class_subjects cs on cs.id = a.class_subject_id
    join public.subjects sj on sj.id = cs.subject_id
   where mk.student_id = p_student and mk.score is not null and v_term.id is not null and a.term_id = v_term.id;

  v_avg := private.ck5_mean_of_subjects(v_rows);
  select private.ck5_mean_of_subjects(coalesce(jsonb_agg(r), '[]'::jsonb)) into v_early
    from jsonb_array_elements(v_rows) r where (r ->> 'released_on')::date < v_mid;
  select exists (select 1 from jsonb_array_elements(v_rows) r where (r ->> 'released_on')::date >= v_mid) into v_has_late;

  v_out := jsonb_build_object(
    'student', jsonb_build_object('id', v_kid.id, 'first_name', v_kid.first_name, 'last_name', v_kid.last_name, 'school', v_kid.school_name,
                                  'school_id', v_kid.school_id),
    'term', case when v_term.id is not null then jsonb_build_object('id', v_term.id, 'no', v_term.term_no, 'name', v_term.name,
              'starts_on', v_term.starts_on, 'ends_on', v_term.ends_on) end,
    'cutoffs', jsonb_build_object('grade', jsonb_build_object('good', v_cut.gg, 'watch', v_cut.gw),
                                  'attendance', jsonb_build_object('good', v_cut.ag, 'watch', v_cut.aw)),
    'term_average', v_avg,
    'subject_count', (select count(distinct r ->> 'subject') from jsonb_array_elements(v_rows) r)::int,
    'trend', case when v_avg is not null and v_early is not null and v_has_late
               then jsonb_build_object('points', v_avg - v_early, 'early_average', v_early, 'since', v_mid) end,
    'subjects', coalesce((
      with rws as (
        select r ->> 'subject' as subject, r ->> 'topic' as topic, (r ->> 'pct')::numeric as pct,
               r - 'pct' - 'subject' as item, r ->> 'released_on' as rel, r ->> 'title' as title
          from jsonb_array_elements(v_rows) r),
      tops as (
        select x.subject, jsonb_agg(jsonb_build_object('topic', x.topic, 'average', x.average, 'count', x.n)
                                    order by x.average, x.topic nulls last) as topics
          from (select subject, topic, round(avg(pct))::int as average, count(*)::int as n from rws group by subject, topic) x
         group by x.subject),
      subs as (
        select subject, round(avg(pct))::int as average, count(*)::int as n, jsonb_agg(item order by rel desc, title) as items
          from rws group by subject)
      select jsonb_agg(jsonb_build_object('subject', s.subject, 'average', s.average, 'count', s.n, 'items', s.items, 'topics', t.topics)
                       order by s.subject)
        from subs s join tops t on t.subject = s.subject), '[]'::jsonb),
    'attendance', case when v_term.id is null then null else (
      select case when count(*) filter (where m.status <> 'excused') = 0 then null
                  else jsonb_build_object(
                    'percent', round(100.0 * count(*) filter (where m.status in ('present', 'late')) / count(*) filter (where m.status <> 'excused'))::int,
                    'days', count(*) filter (where m.status <> 'excused')) end
        from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
       where m.student_id = p_student and r.register_date between v_term.starts_on and v_to) end,
    'spotlight', (
      select jsonb_build_object('text', btrim(mk.comment), 'subject', sj.name,
               'teacher', nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), 'at', mk.updated_at)
        from public.marks mk
        join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null and a.released_at is not null
        join public.class_subjects cs on cs.id = a.class_subject_id
        join public.subjects sj on sj.id = cs.subject_id
        left join public.profiles p on p.id = mk.updated_by
       where mk.student_id = p_student and v_term.id is not null and a.term_id = v_term.id
         and mk.score is not null and length(btrim(coalesce(mk.comment, ''))) > 0
         and round(100.0 * mk.score / a.max_score) >= v_cut.gg
       order by mk.updated_at desc, a.released_at desc
       limit 1)
  );
  perform private.log_list('family_progress', v_kid.school_id, 1);
  return v_out;
end;
$$;
revoke all on function public.family_progress(uuid) from public, anon;
grant execute on function public.family_progress(uuid) to authenticated;
