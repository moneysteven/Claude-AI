-- ScholarHelm JA, Stage 2, Checkpoint 3 of the owner's all-in-one prompt (Friday 1 January 2027): the
-- store-launch features. Demo data only; nothing here sends a push notification (web push stays off for
-- launch), and nothing reads or writes another family's or another school's rows.
--
--   1. Alert choices and quiet hours: one row per person (public.notification_prefs), only that person
--      reads or changes it. public.alert_category() sorts an alert into attendance, grades, homework,
--      urgent or other; public.my_alert_count() is the bell's number, respecting the choices and quiet
--      hours (urgent alerts always count).
--   3. Uniform and booklist: the school admin keeps a list per grade (public.supply_items); a family
--      ticks what it has for each child (public.supply_ticks).
--   4. PEP / CSEC / CAPE revision checklist: the student or their parent ticks topics
--      (public.revision_checks). The topic list itself is sample content in the app.
--   5. Notices: a teacher or the office can schedule a notice for later (publish_at in the future, at most
--      60 days ahead) and mark it urgent; public.notice_receipts() counts who has read the caller's urgent
--      notices. The report comment bank (public.comment_bank) is shared by the staff of one school.
--
-- Every new table has row rules (RLS). The new functions run as the signed-in person (security invoker),
-- so the row rules decide what they see. The one exception is post_notice, which already existed as a
-- checked server function (there is no insert rule on notices); it keeps its checks and gains two
-- optional inputs.

-- =====================================================================
-- 1. Alert choices and quiet hours
-- =====================================================================
create table public.notification_prefs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  attendance boolean not null default true,
  grades boolean not null default true,
  homework boolean not null default true,
  quiet_hours boolean not null default false,
  quiet_start time not null default '21:00',
  quiet_end time not null default '06:00',
  updated_at timestamptz not null default now(),
  check (quiet_start <> quiet_end)
);
alter table public.notification_prefs enable row level security;
revoke all on public.notification_prefs from anon, authenticated;
grant select, insert, update, delete on public.notification_prefs to authenticated;
create policy notification_prefs_own_read on public.notification_prefs for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_prefs_own_insert on public.notification_prefs for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy notification_prefs_own_update on public.notification_prefs for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notification_prefs_own_delete on public.notification_prefs for delete to authenticated
  using (user_id = (select auth.uid()));
create trigger notification_prefs_updated_at before update on public.notification_prefs
  for each row execute function private.set_updated_at();

-- Which of the four switches an alert belongs to. Urgent alerts can never be turned off.
create or replace function public.alert_category(p_kind text)
returns text language sql immutable security invoker set search_path = ''
as $$
  select case
    when p_kind in ('emergency', 'sos', 'security_alert', 'urgent_notice') or p_kind like 'emergency%' then 'urgent'
    when p_kind like 'attendance%' or p_kind like 'absence%' or p_kind like 'late%' then 'attendance'
    when p_kind in ('marks_released', 'progress_report', 'term_report', 'sba_stage_done') then 'grades'
    when p_kind like 'homework%' then 'homework'
    else 'other'
  end
$$;

-- Is this time of day inside quiet hours? (An overnight window such as 21:00 to 06:00 wraps midnight.)
create or replace function public.in_quiet_hours(p_at time, p_start time, p_end time)
returns boolean language sql immutable security invoker set search_path = ''
as $$
  select case when p_start < p_end then p_at >= p_start and p_at < p_end
              else p_at >= p_start or p_at < p_end end
$$;

-- The bell's number: unread alerts the person wants, and in quiet hours only urgent ones. Jamaica time.
create or replace function public.my_alert_count()
returns int language sql stable security invoker set search_path = ''
as $$
  with p as (
    select coalesce(np.attendance, true) as attendance, coalesce(np.grades, true) as grades,
           coalesce(np.homework, true) as homework,
           coalesce(np.quiet_hours, false)
             and public.in_quiet_hours((now() at time zone 'America/Jamaica')::time, np.quiet_start, np.quiet_end) as quiet
      from (select 1) one left join public.notification_prefs np on np.user_id = (select auth.uid())
  )
  select count(*)::int
    from public.notifications n, p
   where n.user_id = (select auth.uid()) and n.read_at is null
     and case public.alert_category(n.kind)
           when 'urgent' then true
           when 'attendance' then p.attendance and not p.quiet
           when 'grades' then p.grades and not p.quiet
           when 'homework' then p.homework and not p.quiet
           else not p.quiet
         end
$$;

-- =====================================================================
-- 3. Uniform and booklist
-- =====================================================================
create table public.supply_items (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  grade_level smallint not null check (grade_level between 1 and 13),
  kind text not null check (kind in ('uniform', 'book', 'stationery')),
  item text not null check (char_length(item) between 2 and 120),
  detail text check (detail is null or char_length(detail) <= 200),
  sort smallint not null default 0,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (school_id, id)
);
create index supply_items_school_grade on public.supply_items (school_id, grade_level, sort);
create index supply_items_created_by on public.supply_items (created_by);

create table public.supply_ticks (
  item_id uuid not null,
  student_id uuid not null,
  school_id uuid not null,
  ticked_by uuid not null references public.profiles(id),
  ticked_at timestamptz not null default now(),
  primary key (item_id, student_id),
  foreign key (school_id, item_id) references public.supply_items(school_id, id) on delete cascade,
  foreign key (school_id, student_id) references public.students(school_id, id)
);
create index supply_ticks_student on public.supply_ticks (student_id);
create index supply_ticks_ticked_by on public.supply_ticks (ticked_by);
create index supply_ticks_school_item on public.supply_ticks (school_id, item_id);

alter table public.supply_items enable row level security;
alter table public.supply_ticks enable row level security;
revoke all on public.supply_items, public.supply_ticks from anon, authenticated;
grant select, insert, update, delete on public.supply_items, public.supply_ticks to authenticated;

-- The list: anyone at the school (its staff, the families of its pupils, its students). The school admin changes it.
create policy supply_items_read on public.supply_items for select to authenticated
  using (school_id = any ((select rls.my_staff_schools())::uuid[])
         or school_id = any ((select rls.my_guardian_schools())::uuid[])
         or school_id = any ((select rls.my_schools_with(array['student']::public.member_role[]))::uuid[]));
create policy supply_items_admin_insert on public.supply_items for insert to authenticated
  with check (school_id = any ((select rls.my_admin_schools())::uuid[]) and created_by = (select auth.uid()));
create policy supply_items_admin_update on public.supply_items for update to authenticated
  using (school_id = any ((select rls.my_admin_schools())::uuid[]))
  with check (school_id = any ((select rls.my_admin_schools())::uuid[]));
create policy supply_items_admin_delete on public.supply_items for delete to authenticated
  using (school_id = any ((select rls.my_admin_schools())::uuid[]));
-- The ticks: only the child's own family (their parents and the student). Nobody else sees them.
create policy supply_ticks_family_read on public.supply_ticks for select to authenticated
  using (student_id = any ((select rls.my_family_students())::uuid[]));
create policy supply_ticks_family_insert on public.supply_ticks for insert to authenticated
  with check (student_id = any ((select rls.my_family_students())::uuid[]) and ticked_by = (select auth.uid()));
create policy supply_ticks_family_delete on public.supply_ticks for delete to authenticated
  using (student_id = any ((select rls.my_family_students())::uuid[]));
create trigger zz_audit after insert or update or delete on public.supply_items for each row execute function private.write_audit();

-- =====================================================================
-- 4. Revision checklist (PEP, CSEC, CAPE)
-- =====================================================================
create table public.revision_checks (
  student_id uuid not null,
  school_id uuid not null,
  topic_key text not null check (topic_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(topic_key) <= 80),
  checked_by uuid not null references public.profiles(id),
  checked_at timestamptz not null default now(),
  primary key (student_id, topic_key),
  foreign key (school_id, student_id) references public.students(school_id, id)
);
create index revision_checks_checked_by on public.revision_checks (checked_by);
create index revision_checks_school_student on public.revision_checks (school_id, student_id);
alter table public.revision_checks enable row level security;
revoke all on public.revision_checks from anon, authenticated;
grant select, insert, delete on public.revision_checks to authenticated;
create policy revision_checks_family_read on public.revision_checks for select to authenticated
  using (student_id = any ((select rls.my_family_students())::uuid[]));
create policy revision_checks_family_insert on public.revision_checks for insert to authenticated
  with check (student_id = any ((select rls.my_family_students())::uuid[]) and checked_by = (select auth.uid()));
create policy revision_checks_family_delete on public.revision_checks for delete to authenticated
  using (student_id = any ((select rls.my_family_students())::uuid[]));

-- =====================================================================
-- 5a. Scheduled and urgent notices, and read counts
-- =====================================================================
alter table public.notices add column urgent boolean not null default false;

drop function public.post_notice(uuid, text, text, public.audience, uuid, timestamptz);
-- Admins post to any audience; teachers only to a class they teach. A notice can wait until p_publish_at
-- (in the future, at most 60 days ahead); until then only its author and the office see it.
create or replace function public.post_notice(
  p_school uuid, p_title text, p_body text, p_audience public.audience,
  p_class_id uuid default null, p_expires_at timestamptz default null,
  p_publish_at timestamptz default null, p_urgent boolean default false)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid; v_admin boolean := rls.is_admin(p_school);
        v_at timestamptz := coalesce(p_publish_at, now());
begin
  if not v_admin then
    if p_audience <> 'class' or p_class_id is null or not rls.teaches_class(p_class_id) then
      perform private.fail('not_allowed', 'Teachers can post notices only to a class they teach.');
    end if;
  end if;
  if (p_audience = 'class') <> (p_class_id is not null) then
    perform private.fail('invalid_input', 'Choose a class only when the notice is for one class.');
  end if;
  if p_class_id is not null and not exists (select 1 from public.classes c where c.id = p_class_id and c.school_id = p_school and c.deleted_at is null) then
    perform private.fail('not_allowed');
  end if;
  if p_publish_at is not null and (p_publish_at < now() - interval '5 minutes' or p_publish_at > now() + interval '60 days') then
    perform private.fail('invalid_input', 'Choose a time from now to 60 days ahead.');
  end if;
  if v_at < now() then v_at := now(); end if;
  if p_expires_at is not null and p_expires_at <= v_at then
    perform private.fail('invalid_input', 'The end date must be after the notice goes out.');
  end if;
  perform private.hit_rate_limit('post_notice', v_uid::text, 30, interval '1 hour');
  insert into public.notices (school_id, title, body, audience, class_id, publish_at, expires_at, created_by, urgent)
  values (p_school, private.clean_text(p_title, 'Title', 1, 120), private.clean_text(p_body, 'Notice', 1, 4000),
          p_audience, p_class_id, v_at, p_expires_at, v_uid, coalesce(p_urgent, false))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.post_notice(uuid, text, text, public.audience, uuid, timestamptz, timestamptz, boolean) from public, anon;
grant execute on function public.post_notice(uuid, text, text, public.audience, uuid, timestamptz, timestamptz, boolean) to authenticated;

-- Read counts for the caller's own urgent notices (the office: every urgent notice of the school). Counts
-- only, no names. "Out of" is the number of accounts in a school-wide audience, which only the office can
-- count (the row rules decide); for a class notice, and for anyone else, it is empty.
create or replace function public.notice_receipts(p_school uuid)
returns table (notice_id uuid, read_count int, audience_count int)
language sql stable security invoker set search_path = ''
as $$
  select n.id,
         (select count(*)::int from public.notice_reads r where r.notice_id = n.id),
         case n.audience
           -- A class's students and parents are not all visible to a teacher through the row rules, so there is no
           -- "out of" for a class notice: the screen shows "Read by N".
           when 'class' then null
           else (select count(distinct m.user_id)::int from public.memberships m
                  where m.school_id = n.school_id and m.active and m.deleted_at is null
                    and m.role = any (case n.audience
                                        when 'parents' then array['parent']::public.member_role[]
                                        when 'staff' then array['teacher', 'school_admin']::public.member_role[]
                                        when 'students' then array['student']::public.member_role[]
                                        else array['parent', 'student', 'teacher', 'school_admin']::public.member_role[] end))
         end
    from public.notices n
   where n.school_id = p_school and n.urgent and n.deleted_at is null
     and (n.created_by = (select auth.uid()) or n.school_id = any ((select rls.my_admin_schools())::uuid[]))
   order by n.publish_at desc
   limit 50
$$;

-- =====================================================================
-- 5b. Report card comment bank
-- =====================================================================
create table public.comment_bank (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  category text not null check (category in ('strength', 'effort', 'next_step', 'general')),
  body text not null check (char_length(body) between 5 and 300),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);
create index comment_bank_school on public.comment_bank (school_id, category);
create index comment_bank_created_by on public.comment_bank (created_by);
alter table public.comment_bank enable row level security;
revoke all on public.comment_bank from anon, authenticated;
grant select, insert, update, delete on public.comment_bank to authenticated;
-- Shared by the school's staff. Each teacher adds their own; the author or the office changes or deletes one.
create policy comment_bank_staff_read on public.comment_bank for select to authenticated
  using (school_id = any ((select rls.my_staff_schools())::uuid[]));
create policy comment_bank_staff_insert on public.comment_bank for insert to authenticated
  with check (school_id = any ((select rls.my_staff_schools())::uuid[]) and created_by = (select auth.uid()));
create policy comment_bank_own_update on public.comment_bank for update to authenticated
  using (created_by = (select auth.uid()) or school_id = any ((select rls.my_admin_schools())::uuid[]))
  with check (school_id = any ((select rls.my_staff_schools())::uuid[]));
create policy comment_bank_own_delete on public.comment_bank for delete to authenticated
  using (created_by = (select auth.uid()) or school_id = any ((select rls.my_admin_schools())::uuid[]));
create trigger zz_audit after insert or update or delete on public.comment_bank for each row execute function private.write_audit();

revoke all on function public.alert_category(text), public.in_quiet_hours(time, time, time), public.my_alert_count(),
  public.notice_receipts(uuid) from public, anon;
grant execute on function public.alert_category(text), public.in_quiet_hours(time, time, time), public.my_alert_count(),
  public.notice_receipts(uuid) to authenticated;
