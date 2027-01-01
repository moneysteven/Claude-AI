-- ScholarHelm JA - Stage 4 (owner's prompts of Friday 1 January 2027): Helm, the living Helm AI character,
-- Customise, and the "do anything" agent abilities (all confirm-first).
--
--   1. public.helm_looks           each person's Helm: style, body colour, accessory, eyes, energy, Calm mode,
--                                  nickname (16 characters, bad words refused), personality, answer length,
--                                  device voice and speed. Their own row only (row rules); written only
--                                  through helm_look_set / helm_look_reset.
--   2. public.helm_student_locks   the options a school admin fixes for students (they keep the default).
--   3. public.helm_watches         "Tell me when Maths marks are posted", "Let me know if Kemar is marked
--                                  absent": at most 10 per person, their own child (or themselves) only.
--                                  Fired by the database when it happens: an in-app alert (and a push, once
--                                  the owner switches push on), only while the person may still see that child.
--   4. Multi-step plans            helm_actions.plan_id: every step of "Kemar is sick today, tell his teacher
--                                  and remind me to pick up his homework at 3" is stored pending, shown on ONE
--                                  checklist card, and nothing runs until "Confirm all" (helm_plan_take).
--
-- Every entry point is refused by private.helm_blocked exactly like Stage 3: under-13 students, a school or
-- role switched off, and any real (not demo) school until the attorney's approval is recorded.

-- =====================================================================
-- 1. Each person's Helm
-- =====================================================================
create table public.helm_looks (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  style text not null default 'helm' check (style in ('helm', 'orb', 'wheel', 'book', 'star', 'bird', 'initials')),
  colour text not null default 'app' check (colour in ('app', 'emerald', 'champagne', 'ocean', 'plum', 'coral', 'slate', 'gold', 'teal')),
  accessory text not null default 'cap' check (accessory in ('cap', 'headphones', 'tie', 'glasses', 'flag', 'none')),
  eyes text not null default 'pills' check (eyes in ('pills', 'round', 'sleepy')),
  energy text not null default 'normal' check (energy in ('calm', 'normal', 'playful')),
  calm boolean not null default false,
  nickname text check (nickname is null or char_length(nickname) between 1 and 16),
  personality text not null default 'friendly' check (personality in ('friendly', 'direct', 'coach')),
  answer_length text not null default 'short' check (answer_length in ('short', 'detailed')),
  voice text check (voice is null or char_length(voice) <= 100),
  rate numeric(2,1) not null default 1.0 check (rate between 0.6 and 1.5),
  updated_at timestamptz not null default now()
);
alter table public.helm_looks enable row level security;
revoke all on public.helm_looks from public, anon, authenticated;
grant select on public.helm_looks to authenticated;
create policy helm_looks_own on public.helm_looks for select to authenticated using (user_id = (select auth.uid()));
create trigger zz_audit after insert or update or delete on public.helm_looks
  for each row execute function private.write_audit();

create table public.helm_student_locks (
  school_id uuid primary key references public.schools(id) on delete cascade,
  locked text[] not null default '{}'
    check (locked <@ array['style', 'colour', 'accessory', 'eyes', 'energy', 'nickname', 'personality', 'answer_length']::text[]),
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
create index helm_student_locks_updated_by on public.helm_student_locks (updated_by);
alter table public.helm_student_locks enable row level security;
revoke all on public.helm_student_locks from public, anon, authenticated;
grant select on public.helm_student_locks to authenticated;
-- The school's admins read it directly; a student gets it through helm_look_get.
create policy helm_student_locks_admin on public.helm_student_locks for select to authenticated
  using (school_id = any ((select rls.my_admin_schools())::uuid[]));
create trigger zz_audit after insert or update or delete on public.helm_student_locks
  for each row execute function private.write_audit();

-- Words never allowed in a nickname (the app checks the same list first: helm/character/look.ts). Letters
-- people swap in (0 o, 1 ! | i, 3 e, 4 @ a, 5 $ s, 7 t) are read as letters, and everything else is dropped.
create or replace function private.helm_bad_nickname(p_nick text)
returns boolean language sql immutable set search_path = ''
as $$
  select exists (
    select 1 from unnest(array['fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'whore', 'slut', 'bastard', 'nigg', 'fag', 'rape', 'porn', 'sex',
      'bumbo', 'bumba', 'raasclaat', 'rassclaat', 'rasclaat', 'bloodclaat', 'bloodclot', 'pussyclaat', 'batty', 'kill', 'hitler', 'nazi', 'wank', 'twat', 'asshole']) w
     where position(w in regexp_replace(translate(lower(coalesce(p_nick, '')), '01!|345@$7', 'oiiieasast'), '[^a-z]', '', 'g')) > 0)
$$;
revoke all on function private.helm_bad_nickname(text) from public, anon, authenticated;

create or replace function private.helm_default_look()
returns jsonb language sql immutable set search_path = ''
as $$
  select jsonb_build_object('style', 'helm', 'colour', 'app', 'accessory', 'cap', 'eyes', 'pills', 'energy', 'normal', 'calm', false,
    'nickname', '', 'personality', 'friendly', 'answer_length', 'short', 'voice', '', 'rate', 1.0)
$$;
revoke all on function private.helm_default_look() from public, anon, authenticated;

-- The options fixed for this person at this school: the school's list, for a student there; none for anyone else.
create or replace function private.helm_locked_for(p_user uuid, p_school uuid)
returns text[] language sql stable security definer set search_path = ''
as $$
  select case when exists (select 1 from public.memberships m where m.user_id = p_user and m.school_id = p_school and m.role = 'student'
                                                              and m.active and m.deleted_at is null)
              then coalesce((select l.locked from public.helm_student_locks l where l.school_id = p_school), '{}')
              else '{}'::text[] end
$$;
revoke all on function private.helm_locked_for(uuid, uuid) from public, anon, authenticated;

-- The look as it applies: the saved one, with each fixed option put back to the default.
create or replace function private.helm_look_of(p_user uuid, p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v jsonb := private.helm_default_look(); r public.helm_looks; k text;
begin
  select * into r from public.helm_looks where user_id = p_user;
  if found then
    v := jsonb_build_object('style', r.style, 'colour', r.colour, 'accessory', r.accessory, 'eyes', r.eyes, 'energy', r.energy, 'calm', r.calm,
      'nickname', coalesce(r.nickname, ''), 'personality', r.personality, 'answer_length', r.answer_length, 'voice', coalesce(r.voice, ''), 'rate', r.rate);
  end if;
  foreach k in array private.helm_locked_for(p_user, p_school) loop
    v := jsonb_set(v, array[k], private.helm_default_look() -> k);
  end loop;
  return v;
end;
$$;
revoke all on function private.helm_look_of(uuid, uuid) from public, anon, authenticated;

create or replace function public.helm_look_get(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  -- Any role for which Helm AI is open to this person here.
  if not exists (select 1 from public.memberships m where m.user_id = v_uid and m.school_id = p_school and m.active and m.deleted_at is null
                   and m.role in ('parent', 'student', 'teacher', 'school_admin') and private.helm_blocked(v_uid, p_school, m.role) is null) then
    perform private.fail('not_allowed');
  end if;
  return jsonb_build_object('look', private.helm_look_of(v_uid, p_school), 'locked', to_jsonb(private.helm_locked_for(v_uid, p_school)));
end;
$$;

create or replace function public.helm_look_set(p_school uuid, p_look jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_locked text[]; v_now jsonb; k text; v_nick text; v_rate numeric; v_voice text;
begin
  if not exists (select 1 from public.memberships m where m.user_id = v_uid and m.school_id = p_school and m.active and m.deleted_at is null
                   and m.role in ('parent', 'student', 'teacher', 'school_admin') and private.helm_blocked(v_uid, p_school, m.role) is null) then
    perform private.fail('not_allowed');
  end if;
  if p_look is null or jsonb_typeof(p_look) <> 'object' or pg_column_size(p_look) > 2000 then perform private.fail('invalid_input'); end if;
  perform private.hit_rate_limit('helm_look', v_uid::text, 60, interval '1 hour');
  if coalesce(p_look ->> 'style', '') not in ('helm', 'orb', 'wheel', 'book', 'star', 'bird', 'initials')
     or coalesce(p_look ->> 'colour', '') not in ('app', 'emerald', 'champagne', 'ocean', 'plum', 'coral', 'slate', 'gold', 'teal')
     or coalesce(p_look ->> 'accessory', '') not in ('cap', 'headphones', 'tie', 'glasses', 'flag', 'none')
     or coalesce(p_look ->> 'eyes', '') not in ('pills', 'round', 'sleepy')
     or coalesce(p_look ->> 'energy', '') not in ('calm', 'normal', 'playful')
     or coalesce(p_look ->> 'personality', '') not in ('friendly', 'direct', 'coach')
     or coalesce(p_look ->> 'answer_length', '') not in ('short', 'detailed')
     or jsonb_typeof(p_look -> 'calm') is distinct from 'boolean' then
    perform private.fail('invalid_input', 'One of the choices is not on the list.');
  end if;
  v_nick := nullif(btrim(coalesce(p_look ->> 'nickname', '')), '');
  if v_nick is not null and (char_length(v_nick) > 16 or v_nick !~ '^[[:alnum:] ''.-]+$') then
    perform private.fail('invalid_input', 'A nickname can have up to 16 letters, numbers and spaces.');
  end if;
  if v_nick is not null and private.helm_bad_nickname(v_nick) then
    perform private.fail('invalid_input', 'Please choose a different nickname.');
  end if;
  v_rate := coalesce((p_look ->> 'rate')::numeric, 1.0);
  if v_rate < 0.6 or v_rate > 1.5 then perform private.fail('invalid_input', 'Choose a speed from 0.6 to 1.5.'); end if;
  v_voice := nullif(left(btrim(coalesce(p_look ->> 'voice', '')), 100), '');
  -- A student may not change an option their school has fixed.
  v_locked := private.helm_locked_for(v_uid, p_school);
  v_now := private.helm_look_of(v_uid, p_school);
  foreach k in array v_locked loop
    if coalesce(nullif(p_look ->> k, ''), '') is distinct from coalesce(nullif(v_now ->> k, ''), '') then
      perform private.fail('not_allowed', 'Your school has fixed this option for students.');
    end if;
  end loop;
  insert into public.helm_looks (user_id, style, colour, accessory, eyes, energy, calm, nickname, personality, answer_length, voice, rate, updated_at)
  values (v_uid, p_look ->> 'style', p_look ->> 'colour', p_look ->> 'accessory', p_look ->> 'eyes', p_look ->> 'energy', (p_look ->> 'calm')::boolean,
          v_nick, p_look ->> 'personality', p_look ->> 'answer_length', v_voice, round(v_rate, 1), now())
  on conflict (user_id) do update set style = excluded.style, colour = excluded.colour, accessory = excluded.accessory, eyes = excluded.eyes,
    energy = excluded.energy, calm = excluded.calm, nickname = excluded.nickname, personality = excluded.personality,
    answer_length = excluded.answer_length, voice = excluded.voice, rate = excluded.rate, updated_at = now();
  return private.helm_look_of(v_uid, p_school);
end;
$$;

create or replace function public.helm_look_reset(p_school uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if not exists (select 1 from public.memberships m where m.user_id = v_uid and m.school_id = p_school and m.active and m.deleted_at is null
                   and m.role in ('parent', 'student', 'teacher', 'school_admin') and private.helm_blocked(v_uid, p_school, m.role) is null) then
    perform private.fail('not_allowed');
  end if;
  perform private.hit_rate_limit('helm_look', v_uid::text, 60, interval '1 hour');
  delete from public.helm_looks where user_id = v_uid;
  return private.helm_default_look();
end;
$$;

-- The school admin fixes options for students (the rest they choose themselves).
create or replace function public.helm_student_lock_set(p_school uuid, p_locked text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_list text[];
begin
  if not (p_school = any ((select rls.my_admin_schools())::uuid[])) then perform private.fail('not_allowed'); end if;
  select coalesce(array_agg(distinct x order by x), '{}') into v_list from unnest(coalesce(p_locked, '{}')) x;
  if not (v_list <@ array['style', 'colour', 'accessory', 'eyes', 'energy', 'nickname', 'personality', 'answer_length']::text[]) then
    perform private.fail('invalid_input');
  end if;
  perform private.hit_rate_limit('helm_admin', v_uid::text, 60, interval '1 hour');
  insert into public.helm_student_locks (school_id, locked, updated_by, updated_at) values (p_school, v_list, v_uid, now())
  on conflict (school_id) do update set locked = excluded.locked, updated_by = excluded.updated_by, updated_at = now();
  return jsonb_build_object('locked', to_jsonb(v_list));
end;
$$;

revoke all on function public.helm_look_get(uuid), public.helm_look_set(uuid, jsonb), public.helm_look_reset(uuid),
  public.helm_student_lock_set(uuid, text[]) from public, anon;
grant execute on function public.helm_look_get(uuid), public.helm_look_set(uuid, jsonb), public.helm_look_reset(uuid),
  public.helm_student_lock_set(uuid, text[]) to authenticated;

-- =====================================================================
-- 2. Watches
-- =====================================================================
create table public.helm_watches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  role public.member_role not null check (role in ('parent', 'student')),
  student_id uuid not null references public.students(id) on delete cascade,
  kind text not null check (kind in ('marks_posted', 'absent')),
  subject_id uuid references public.subjects(id) on delete cascade,
  label text not null check (char_length(label) between 3 and 160),
  created_at timestamptz not null default now(),
  fired_count integer not null default 0,
  last_fired_at timestamptz,
  last_key text check (last_key is null or char_length(last_key) <= 80)
);
create index helm_watches_user on public.helm_watches (user_id, created_at desc);
create index helm_watches_student on public.helm_watches (student_id, kind);
create index helm_watches_school on public.helm_watches (school_id);
create index helm_watches_subject on public.helm_watches (subject_id);
create unique index helm_watches_once on public.helm_watches (user_id, student_id, kind, coalesce(subject_id, '00000000-0000-0000-0000-000000000000'::uuid));
alter table public.helm_watches enable row level security;
revoke all on public.helm_watches from public, anon, authenticated;
grant select on public.helm_watches to authenticated;
create policy helm_watches_own on public.helm_watches for select to authenticated using (user_id = (select auth.uid()));
create trigger zz_audit after insert or update or delete on public.helm_watches
  for each row execute function private.write_audit();

create or replace function public.helm_watch_add(p_school uuid, p_role public.member_role, p_student uuid, p_kind text, p_subject text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_why text; v_first text; v_subject uuid; v_subject_name text; v_label text; v_id uuid;
begin
  v_why := private.helm_blocked(v_uid, p_school, p_role);
  if v_why = 'not_allowed' then perform private.fail('not_allowed'); end if;
  if v_why is not null then perform private.fail('feature_off', v_why); end if;
  if p_role not in ('parent', 'student') or p_kind not in ('marks_posted', 'absent') then perform private.fail('invalid_input'); end if;
  -- Their own child (a parent) or themselves (a student), at this school.
  if (p_role = 'parent' and not (p_student = any ((select rls.my_family_students())::uuid[])))
     or (p_role = 'student' and not (p_student = any ((select rls.my_self_students())::uuid[]))) then
    perform private.fail('not_allowed', 'Not your child.');
  end if;
  select st.first_name into v_first from public.students st where st.id = p_student and st.school_id = p_school and st.deleted_at is null;
  if v_first is null then perform private.fail('not_allowed', 'Not your child.'); end if;
  if p_kind = 'marks_posted' and nullif(btrim(coalesce(p_subject, '')), '') is not null then
    select s.id, s.name into v_subject, v_subject_name from public.subjects s
     where s.school_id = p_school and lower(s.name) like '%' || replace(replace(lower(btrim(p_subject)), '%', ''), '_', '') || '%'
     order by (lower(s.name) = lower(btrim(p_subject))) desc, s.name limit 1;
    if v_subject is null then perform private.fail('invalid_input', 'That subject is not on the school''s list.'); end if;
  end if;
  perform private.hit_rate_limit('helm_watch', v_uid::text, 30, interval '1 hour');
  select w.id into v_id from public.helm_watches w
   where w.user_id = v_uid and w.student_id = p_student and w.kind = p_kind and w.subject_id is not distinct from v_subject;
  if v_id is not null then
    return (select jsonb_build_object('id', w.id, 'label', w.label, 'existing', true) from public.helm_watches w where w.id = v_id);
  end if;
  if (select count(*) from public.helm_watches where user_id = v_uid) >= 10 then
    perform private.fail('invalid_input', 'You can keep up to 10 watches. Delete one in Settings > Helm AI > Watches first.');
  end if;
  v_label := case p_kind
    when 'absent' then case when p_role = 'student' then 'If you are marked absent' else 'If ' || v_first || ' is marked absent' end
    else coalesce(v_subject_name || ' marks', 'New marks') || ' posted' || case when p_role = 'student' then '' else ' for ' || v_first end end;
  insert into public.helm_watches (user_id, school_id, role, student_id, kind, subject_id, label)
  values (v_uid, p_school, p_role, p_student, p_kind, v_subject, v_label) returning id into v_id;
  return jsonb_build_object('id', v_id, 'label', v_label, 'existing', false);
end;
$$;

create or replace function public.helm_watch_remove(p_id uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_n integer;
begin
  perform private.hit_rate_limit('helm_watch', v_uid::text, 60, interval '1 hour');
  delete from public.helm_watches where user_id = v_uid and (p_id is null or id = p_id);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.helm_watch_add(uuid, public.member_role, uuid, text, text), public.helm_watch_remove(uuid) from public, anon;
grant execute on function public.helm_watch_add(uuid, public.member_role, uuid, text, text), public.helm_watch_remove(uuid) to authenticated;

-- Does this watch still apply? The person still has that role there, Helm AI is still open to them, and
-- they may still see that child (a parent still linked and verified; a student still themselves).
create or replace function private.helm_watch_live(p_watch public.helm_watches)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.helm_blocked(p_watch.user_id, p_watch.school_id, p_watch.role) is null
     and case p_watch.role
           when 'parent' then exists (select 1 from public.guardian_links g where g.student_id = p_watch.student_id and g.guardian_user_id = p_watch.user_id
                                         and g.verified_at is not null and g.deleted_at is null)
           else exists (select 1 from public.students st where st.id = p_watch.student_id and st.user_id = p_watch.user_id and st.deleted_at is null)
         end
$$;
revoke all on function private.helm_watch_live(public.helm_watches) from public, anon, authenticated;

create or replace function private.helm_watch_fire(p_watch public.helm_watches, p_key text, p_title text, p_body text, p_link text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  values (p_watch.school_id, p_watch.user_id, 'helm_watch', left(p_title, 120), left(p_body, 500), p_link);
  update public.helm_watches set fired_count = fired_count + 1, last_fired_at = now(), last_key = left(p_key, 80) where id = p_watch.id;
end;
$$;
revoke all on function private.helm_watch_fire(public.helm_watches, text, text, text, text) from public, anon, authenticated;

-- Marked absent: once per day of register per watch.
create or replace function private.helm_watch_on_absent()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare w public.helm_watches; v_first text; v_key text; v_day date; v_when text;
begin
  if new.status <> 'absent' or (tg_op = 'UPDATE' and old.status = 'absent') then return null; end if;
  select st.first_name into v_first from public.students st where st.id = new.student_id;
  select r.register_date into v_day from public.attendance_registers r where r.id = new.register_id;
  v_day := coalesce(v_day, private.today_jm());
  v_key := 'absent:' || v_day::text;
  v_when := case when v_day = private.today_jm() then 'today' else 'on ' || trim(to_char(v_day, 'FMDay')) || ' ' || extract(day from v_day)::int || ' ' || trim(to_char(v_day, 'FMMonth')) || ' ' || extract(year from v_day)::int end;
  for w in select * from public.helm_watches where student_id = new.student_id and kind = 'absent' and last_key is distinct from v_key loop
    if private.helm_watch_live(w) then
      perform private.helm_watch_fire(w, v_key, 'Helm AI watch',
        case when w.role = 'student' then 'You were marked absent ' || v_when || '.' else coalesce(v_first, 'Your child') || ' was marked absent ' || v_when || '.' end, '/attendance');
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function private.helm_watch_on_absent() from public, anon, authenticated;
create trigger helm_watch_absent after insert or update of status on public.attendance_marks
  for each row execute function private.helm_watch_on_absent();

-- Marks posted: when the teacher releases an assessment (that is when families can see the marks).
create or replace function private.helm_watch_on_release()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare w public.helm_watches; v_subject uuid; v_subject_name text; v_key text := 'marks:' || new.id::text; v_first text;
begin
  if new.released_at is null or old.released_at is not null or new.deleted_at is not null then return null; end if;
  select cs.subject_id, s.name into v_subject, v_subject_name from public.class_subjects cs join public.subjects s on s.id = cs.subject_id
   where cs.id = new.class_subject_id;
  for w in
    select hw.* from public.helm_watches hw
     where hw.kind = 'marks_posted' and hw.last_key is distinct from v_key and (hw.subject_id is null or hw.subject_id = v_subject)
       and exists (select 1 from public.marks m where m.assessment_id = new.id and m.student_id = hw.student_id)
  loop
    if private.helm_watch_live(w) then
      select st.first_name into v_first from public.students st where st.id = w.student_id;
      perform private.helm_watch_fire(w, v_key, 'Helm AI watch',
        coalesce(v_subject_name, 'New') || ' marks are posted' || case when w.role = 'student' then '.' else ' for ' || coalesce(v_first, 'your child') || '.' end,
        case when w.role = 'student' then '/marks' else '/progress' end);
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function private.helm_watch_on_release() from public, anon, authenticated;
create trigger helm_watch_release after update of released_at on public.assessments
  for each row execute function private.helm_watch_on_release();

-- =====================================================================
-- 3. Multi-step plans: one checklist card, nothing runs before "Confirm all"
-- =====================================================================
alter table public.helm_actions add column plan_id uuid;
create index helm_actions_plan on public.helm_actions (plan_id) where plan_id is not null;

create or replace function public.helm_plan_propose(p_school uuid, p_role public.member_role, p_steps jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_why text; v_plan uuid := gen_random_uuid(); s jsonb; v_id uuid; v_ids uuid[] := '{}';
begin
  v_why := private.helm_blocked(v_uid, p_school, p_role);
  if v_why = 'not_allowed' then perform private.fail('not_allowed'); end if;
  if v_why is not null then perform private.fail('feature_off', v_why); end if;
  if p_steps is null or jsonb_typeof(p_steps) <> 'array' or jsonb_array_length(p_steps) not between 2 and 5 or pg_column_size(p_steps) > 30000 then
    perform private.fail('invalid_input');
  end if;
  perform private.hit_rate_limit('helm_action', v_uid::text, 60, interval '1 hour');
  update public.helm_actions set status = 'cancelled', decided_at = now(), error = 'expired'
   where user_id = v_uid and status = 'pending' and expires_at < now();
  for s in select * from jsonb_array_elements(p_steps) loop
    if coalesce(s ->> 'tool', '') !~ '^[a-z_]{3,40}$' or coalesce(s ->> 'risk', '') not in ('low', 'high')
       or jsonb_typeof(s -> 'summary') is distinct from 'array' or jsonb_typeof(s -> 'payload') is distinct from 'object'
       or pg_column_size(s -> 'summary') > 4000 or pg_column_size(s -> 'payload') > 8000 then
      perform private.fail('invalid_input');
    end if;
    insert into public.helm_actions (school_id, user_id, role, tool, risk, title, summary, payload, plan_id)
    values (p_school, v_uid, p_role, s ->> 'tool', s ->> 'risk', private.clean_text(s ->> 'title', 'title', 1, 120), s -> 'summary', s -> 'payload', v_plan)
    returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;
  return jsonb_build_object('plan_id', v_plan, 'ids', to_jsonb(v_ids));
end;
$$;

-- "Confirm all": the person's own pending plan, once. The steps they kept are taken (running) in order;
-- the ones they unticked are cancelled. Each step then runs through the app's own function and
-- helm_action_finish stores its receipt, exactly like a single action.
create or replace function public.helm_plan_take(p_plan uuid, p_include uuid[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_role public.member_role; v_why text; v_out jsonb;
begin
  select a.school_id, a.role into v_school, v_role from public.helm_actions a where a.plan_id = p_plan and a.user_id = v_uid limit 1;
  if v_school is null then perform private.fail('not_found'); end if;
  if exists (select 1 from public.helm_actions a where a.plan_id = p_plan and a.user_id = v_uid and a.status <> 'pending') then
    perform private.fail('invalid_input', 'This has already been done or cancelled.');
  end if;
  if exists (select 1 from public.helm_actions a where a.plan_id = p_plan and a.user_id = v_uid and a.expires_at < now()) then
    update public.helm_actions set status = 'cancelled', decided_at = now(), error = 'expired' where plan_id = p_plan and user_id = v_uid;
    perform private.fail('invalid_input', 'This waited too long. Ask Helm AI again.');
  end if;
  v_why := private.helm_blocked(v_uid, v_school, v_role);
  if v_why is not null then perform private.fail('feature_off', v_why); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'tool', a.tool, 'payload', a.payload, 'title', a.title) order by a.created_at, a.id), '[]')
    into v_out from public.helm_actions a where a.plan_id = p_plan and a.user_id = v_uid and a.id = any (coalesce(p_include, '{}'));
  update public.helm_actions set status = case when id = any (coalesce(p_include, '{}')) then 'running' else 'cancelled' end,
         error = case when id = any (coalesce(p_include, '{}')) then null else 'left out' end, decided_at = now()
   where plan_id = p_plan and user_id = v_uid;
  return jsonb_build_object('school_id', v_school, 'role', v_role, 'steps', v_out);
end;
$$;

create or replace function public.helm_plan_cancel(p_plan uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_n integer;
begin
  update public.helm_actions set status = 'cancelled', decided_at = now() where plan_id = p_plan and user_id = v_uid and status = 'pending';
  get diagnostics v_n = row_count;
  if v_n = 0 then perform private.fail('not_found'); end if;
  return v_n;
end;
$$;
revoke all on function public.helm_plan_propose(uuid, public.member_role, jsonb), public.helm_plan_take(uuid, uuid[]), public.helm_plan_cancel(uuid) from public, anon;
grant execute on function public.helm_plan_propose(uuid, public.member_role, jsonb), public.helm_plan_take(uuid, uuid[]), public.helm_plan_cancel(uuid) to authenticated;

-- =====================================================================
-- 4. "Prepare tomorrow" (teachers): the teacher's own lessons on a day, and the pupils of their own
--    form classes, for the drafts pack. Read only; Helm AI must be open to them as a teacher there.
-- =====================================================================
create or replace function public.helm_teacher_day(p_school uuid, p_date date)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_why text; v_me uuid; v_out jsonb;
begin
  v_why := private.helm_blocked(v_uid, p_school, 'teacher');
  if v_why = 'not_allowed' then perform private.fail('not_allowed'); end if;
  if v_why is not null then perform private.fail('feature_off', v_why); end if;
  if p_date is null or p_date < private.today_jm() - 7 or p_date > private.today_jm() + 14 then perform private.fail('invalid_input'); end if;
  select m.id into v_me from public.memberships m where m.user_id = v_uid and m.school_id = p_school and m.role = 'teacher' and m.active and m.deleted_at is null limit 1;
  v_out := jsonb_build_object(
    'date', p_date,
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object('class', c.name, 'subject', sj.name, 'starts_at', t.starts_at, 'ends_at', t.ends_at, 'room', t.room) order by t.starts_at)
        from public.timetable_slots t
        join public.class_subjects cs on cs.id = t.class_subject_id and cs.teacher_id = v_me
        join public.classes c on c.id = cs.class_id and c.deleted_at is null
        join public.subjects sj on sj.id = cs.subject_id
       where t.school_id = p_school and t.weekday = extract(isodow from p_date)::int), '[]'::jsonb),
    'form_classes', coalesce((
      select jsonb_agg(jsonb_build_object('class', c.name, 'pupils', (
               select coalesce(jsonb_agg(st.first_name || ' ' || st.last_name order by st.last_name, st.first_name), '[]'::jsonb)
                 from public.students st where st.class_id = c.id and st.deleted_at is null)) order by c.name)
        from public.classes c
       where c.school_id = p_school and c.deleted_at is null and c.form_teacher_id = v_me), '[]'::jsonb));
  -- Pupils' names: logged like every other list (and counted towards the read limit).
  perform private.log_list('helm_teacher_day', p_school,
    (select coalesce(sum(jsonb_array_length(f -> 'pupils')), 0)::int from jsonb_array_elements(v_out -> 'form_classes') f));
  return v_out;
end;
$$;
revoke all on function public.helm_teacher_day(uuid, date) from public, anon;
grant execute on function public.helm_teacher_day(uuid, date) to authenticated;
