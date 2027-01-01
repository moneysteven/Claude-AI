-- ScholarHelm JA - Helm AI, Stage 3 Part 8: extra abilities (owner's all-in-one prompt, Friday 1 January 2027).
--
--   helm_prefs     one row per person: the morning brief (opt-in, off until they switch it on) and its time.
--   helm_memory    "What Helm AI remembers": short notes the person asked it to remember (through a
--                  confirm card), used only for that person's own answers. They see every note in
--                  Settings > Helm AI and can delete one or all at any time.
--   private.helm_send_briefs  every 10 minutes: at the person's chosen time, outside their quiet hours,
--                  and only while Helm AI is available to them, a notification "Your morning brief is
--                  ready". It reads nobody's records: the brief itself is made when they open it, by the
--                  Edge Function, with their own sign-in.

create table public.helm_prefs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  brief_on boolean not null default false,
  brief_at time not null default '06:30' check (brief_at between '05:00' and '10:00'),
  brief_sent_on date,
  updated_at timestamptz not null default now()
);
alter table public.helm_prefs enable row level security;
grant select on public.helm_prefs to authenticated;
create policy helm_prefs_own on public.helm_prefs for select to authenticated using (user_id = (select auth.uid()));
create trigger zz_audit after insert or update or delete on public.helm_prefs
  for each row execute function private.write_audit();

create function public.helm_prefs_set(p_brief_on boolean, p_brief_at time)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if p_brief_on is null or p_brief_at is null or p_brief_at < '05:00' or p_brief_at > '10:00' then
    perform private.fail('invalid_input', 'Choose a time from 5:00 am to 10:00 am.');
  end if;
  perform private.hit_rate_limit('helm_prefs', v_uid::text, 30, interval '1 hour');
  insert into public.helm_prefs (user_id, brief_on, brief_at, updated_at) values (v_uid, p_brief_on, p_brief_at, now())
  on conflict (user_id) do update set brief_on = excluded.brief_on, brief_at = excluded.brief_at, updated_at = now();
  return jsonb_build_object('brief_on', p_brief_on, 'brief_at', to_char(p_brief_at, 'HH24:MI'));
end;
$$;

create table public.helm_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  note text not null check (char_length(note) between 2 and 200),
  created_at timestamptz not null default now()
);
create index helm_memory_user on public.helm_memory (user_id, created_at desc);
create index helm_memory_school on public.helm_memory (school_id);
alter table public.helm_memory enable row level security;
grant select on public.helm_memory to authenticated;
create policy helm_memory_own on public.helm_memory for select to authenticated using (user_id = (select auth.uid()));
create trigger zz_audit after insert or update or delete on public.helm_memory
  for each row execute function private.write_audit();

create function public.helm_memory_add(p_school uuid, p_role public.member_role, p_note text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_note text := btrim(coalesce(p_note, '')); v_id uuid;
begin
  if private.helm_blocked(v_uid, p_school, p_role) is not null then perform private.fail('not_allowed'); end if;
  if char_length(v_note) < 2 or char_length(v_note) > 200 then perform private.fail('invalid_input', 'Keep it under 200 characters.'); end if;
  perform private.hit_rate_limit('helm_memory', v_uid::text, 30, interval '1 hour');
  if (select count(*) from public.helm_memory where user_id = v_uid) >= 50 then
    perform private.fail('invalid_input', 'Helm AI already remembers 50 things. Delete some in Settings first.');
  end if;
  insert into public.helm_memory (user_id, school_id, note) values (v_uid, p_school, v_note) returning id into v_id;
  return v_id;
end;
$$;

-- One note (p_id), or all of them (p_id null).
create function public.helm_memory_forget(p_id uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_n integer;
begin
  perform private.hit_rate_limit('helm_memory', v_uid::text, 30, interval '1 hour');
  delete from public.helm_memory where user_id = v_uid and (p_id is null or id = p_id);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- p_now (Jamaica local time) is for the tests only; the schedule calls it with none.
create function private.helm_send_briefs(p_now timestamp default null) returns integer language plpgsql security definer set search_path = ''
as $$
declare v_now timestamp := coalesce(p_now, now() at time zone 'America/Jamaica'); v_today date := v_now::date; v_n integer := 0; r record;
begin
  for r in
    select p.user_id, m.school_id
      from public.helm_prefs p
      join lateral (select m.school_id, m.role from public.memberships m
                     where m.user_id = p.user_id and m.active and m.deleted_at is null and m.role in ('parent', 'student', 'teacher', 'school_admin')
                       and private.helm_blocked(p.user_id, m.school_id, m.role) is null
                     order by m.created_at limit 1) m on true
      left join public.notification_prefs q on q.user_id = p.user_id
     where p.brief_on and (p.brief_sent_on is null or p.brief_sent_on < v_today) and v_now::time >= p.brief_at
       and v_now::time < p.brief_at + interval '2 hours'
       and not (coalesce(q.quiet_hours, false) and (
             (q.quiet_start < q.quiet_end and v_now::time >= q.quiet_start and v_now::time < q.quiet_end)
          or (q.quiet_start > q.quiet_end and (v_now::time >= q.quiet_start or v_now::time < q.quiet_end))))
  loop
    insert into public.notifications (school_id, user_id, kind, title, body, link)
    values (r.school_id, r.user_id, 'helm_brief', 'Your morning brief is ready', 'Open Helm AI for today at a glance.', '/today?helm=brief');
    update public.helm_prefs set brief_sent_on = v_today where user_id = r.user_id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
revoke all on function private.helm_send_briefs(timestamp) from public, anon, authenticated;
select cron.schedule('scholarhelm-helm-briefs', '*/10 * * * *', 'select private.helm_send_briefs()');

revoke all on function public.helm_prefs_set(boolean, time), public.helm_memory_add(uuid, public.member_role, text), public.helm_memory_forget(uuid) from public, anon;
grant execute on function public.helm_prefs_set(boolean, time), public.helm_memory_add(uuid, public.member_role, text), public.helm_memory_forget(uuid) to authenticated;
