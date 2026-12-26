-- Checkpoint 2 of the owner's final locked design prompt (Saturday 26 December 2026):
-- "SOLID COLOUR GRADING RULE (Green, Orange, Red, NO gradients) ... Default bands
-- (school admins can change the percentage cutoffs in school settings) ...
-- Attendance health: same three bands on attendance percentage (admins can set
-- separate attendance cutoffs)."
--
-- One row per school, stored like the grading scale (public.grading_bands):
-- everyone at the school (students, parents, teachers, the admin) can read it,
-- so every ring, bar and grade is coloured the same way for everyone; only the
-- school's admin changes it, through public.set_colour_cutoffs. A school with no
-- row uses the owner's defaults: Good from 75%, Watch from 55%, Support under 55%,
-- for marks and for attendance alike.

create table public.grade_colour_cutoffs (
  school_id uuid primary key references public.schools(id) on delete cascade,
  grade_good_from numeric(5,2) not null default 75 check (grade_good_from between 0 and 100),
  grade_watch_from numeric(5,2) not null default 55 check (grade_watch_from between 0 and 100),
  attendance_good_from numeric(5,2) not null default 75 check (attendance_good_from between 0 and 100),
  attendance_watch_from numeric(5,2) not null default 55 check (attendance_watch_from between 0 and 100),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  check (grade_good_from > grade_watch_from),
  check (attendance_good_from > attendance_watch_from)
);
comment on table public.grade_colour_cutoffs is
  'Checkpoint 2: where Good (green), Watch (orange) and Support (red) start, for marks and for attendance. No row = 75 and 55.';
create trigger grade_colour_cutoffs_updated_at before update on public.grade_colour_cutoffs
  for each row execute function private.set_updated_at();
alter table public.grade_colour_cutoffs enable row level security;
create policy grade_colour_cutoffs_read on public.grade_colour_cutoffs for select to authenticated
  using (rls.has_role(school_id, '{student,parent,teacher,school_admin}'));
create trigger zz_audit after insert or update or delete on public.grade_colour_cutoffs
  for each row execute function private.write_audit();
revoke all on public.grade_colour_cutoffs from public, anon, authenticated;
grant select on public.grade_colour_cutoffs to authenticated;

-- Only the school's admin. Each pair: Good starts above Watch, both from 0 to 100.
create or replace function public.set_colour_cutoffs(p_school uuid, p_grade_good numeric, p_grade_watch numeric,
                                                     p_attendance_good numeric, p_attendance_watch numeric)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in();
  v_new jsonb;
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_grade_good is null or p_grade_watch is null or p_attendance_good is null or p_attendance_watch is null
     or p_grade_good not between 0 and 100 or p_grade_watch not between 0 and 100
     or p_attendance_good not between 0 and 100 or p_attendance_watch not between 0 and 100 then
    perform private.fail('invalid_input', 'Each cut-off must be a percentage from 0 to 100.');
  end if;
  if p_grade_good <= p_grade_watch or p_attendance_good <= p_attendance_watch then
    perform private.fail('invalid_input', 'Good must start higher than Watch.');
  end if;
  insert into public.grade_colour_cutoffs (school_id, grade_good_from, grade_watch_from, attendance_good_from, attendance_watch_from, updated_by)
  values (p_school, round(p_grade_good, 2), round(p_grade_watch, 2), round(p_attendance_good, 2), round(p_attendance_watch, 2), v_uid)
  on conflict (school_id) do update set grade_good_from = excluded.grade_good_from, grade_watch_from = excluded.grade_watch_from,
    attendance_good_from = excluded.attendance_good_from, attendance_watch_from = excluded.attendance_watch_from, updated_by = v_uid;
  select jsonb_build_object('grade_good_from', grade_good_from, 'grade_watch_from', grade_watch_from,
                            'attendance_good_from', attendance_good_from, 'attendance_watch_from', attendance_watch_from)
    into v_new from public.grade_colour_cutoffs where school_id = p_school;
  return v_new;
end;
$$;
revoke all on function public.set_colour_cutoffs(uuid, numeric, numeric, numeric, numeric) from public, anon;
grant execute on function public.set_colour_cutoffs(uuid, numeric, numeric, numeric, numeric) to authenticated;

insert into private.rate_limit_rules (fn, max_hits, per) values ('set_colour_cutoffs', 30, interval '1 hour')
  on conflict (fn) do nothing;
