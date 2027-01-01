-- ScholarHelm JA - Helm AI, Stage 3 Part 3: actions with a confirm card and a receipt (owner's all-in-one
-- prompt, Friday 1 January 2027).
--
-- How an action works (supabase/functions/helm/tools.ts has the tools themselves):
--   1. The person asks ("Send an absence note for Kemar today, he has a fever"). The Edge Function
--      reads what it needs with the person's own sign-in, checks the child, class or school is
--      theirs, and calls helm_action_propose: the exact thing to be done is stored here, pending,
--      for 15 minutes. Nothing is saved anywhere else yet.
--   2. The app shows a glass confirm card (Confirm / Cancel) with exactly what will happen.
--   3. Confirm: the Edge Function calls helm_action_take (only the person's own pending action, once),
--      re-checks ownership, then calls the app's existing function for that job (submit_absence_note,
--      book_meeting, give_merit, post_notice ...) with the person's own sign-in, so every rule, the
--      rate limits and the audit log of that function apply as if the person had used the screen.
--      helm_action_finish stores the receipt ("Absence note sent to Mr Campbell · 8:02 am").
--      Cancel: helm_action_cancel. Nothing is done.
-- A person could call these functions without the Edge Function. That gives them nothing extra: the
-- stored action only runs the app's own functions with their own sign-in, which check everything again.
--
-- Also here: helm_reminders, the person's own reminders and study planner (set by Helm AI after a
-- confirm, or later from Settings), delivered as an in-app notification when due.
--
-- Stage 5 (the super agent) extends this: more tools and multi-step plans use the same pending ->
-- confirm -> receipt rows; risk 'high' already asks for a typed confirmation where the job needs it.

-- ---------------------------------------------------------------------
-- 1. Actions waiting for Confirm, and their receipts.
-- ---------------------------------------------------------------------
create table public.helm_actions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.member_role not null,
  tool text not null check (tool ~ '^[a-z_]{3,40}$'),
  risk text not null check (risk in ('low', 'high')),
  title text not null check (char_length(title) between 1 and 120),
  summary jsonb not null default '[]'::jsonb check (jsonb_typeof(summary) = 'array' and pg_column_size(summary) <= 4000),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 8000),
  status text not null default 'pending' check (status in ('pending', 'running', 'done', 'cancelled', 'failed')),
  receipt jsonb check (receipt is null or pg_column_size(receipt) <= 2000),
  error text check (error is null or char_length(error) <= 300),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes',
  decided_at timestamptz
);
create index helm_actions_user on public.helm_actions (user_id, created_at desc);
create index helm_actions_school on public.helm_actions (school_id, created_at desc);
alter table public.helm_actions enable row level security;
grant select on public.helm_actions to authenticated;
-- Each person reads only their own actions (the school admin sees counts in the Helm AI screen, Part 7).
create policy helm_actions_own on public.helm_actions for select to authenticated using (user_id = (select auth.uid()));
create trigger zz_audit after insert or update or delete on public.helm_actions
  for each row execute function private.write_audit();

create function public.helm_action_propose(p_school uuid, p_role public.member_role, p_tool text, p_risk text,
  p_title text, p_summary jsonb, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_why text; v_id uuid; v_exp timestamptz;
begin
  v_why := private.helm_blocked(v_uid, p_school, p_role);
  if v_why = 'not_allowed' then perform private.fail('not_allowed'); end if;
  if v_why is not null then perform private.fail('feature_off', v_why); end if;
  if p_tool is null or p_tool !~ '^[a-z_]{3,40}$' or p_risk not in ('low', 'high') then perform private.fail('invalid_input'); end if;
  if p_summary is null or jsonb_typeof(p_summary) <> 'array' or p_payload is null or jsonb_typeof(p_payload) <> 'object'
     or pg_column_size(p_summary) > 4000 or pg_column_size(p_payload) > 8000 then
    perform private.fail('invalid_input');
  end if;
  perform private.hit_rate_limit('helm_action', v_uid::text, 60, interval '1 hour');
  -- Old pending actions quietly lapse; only the newest few can wait.
  update public.helm_actions set status = 'cancelled', decided_at = now(), error = 'expired'
   where user_id = v_uid and status = 'pending' and expires_at < now();
  insert into public.helm_actions (school_id, user_id, role, tool, risk, title, summary, payload)
  values (p_school, v_uid, p_role, p_tool, p_risk, private.clean_text(p_title, 'title', 1, 120), p_summary, p_payload)
  returning id, expires_at into v_id, v_exp;
  return jsonb_build_object('id', v_id, 'expires_at', v_exp);
end;
$$;

-- Confirm: the person's own pending action, not expired, taken once (a second tap finds nothing).
create function public.helm_action_take(p_action uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_a public.helm_actions; v_why text;
begin
  select * into v_a from public.helm_actions where id = p_action and user_id = v_uid for update;
  if v_a.id is null then perform private.fail('not_found'); end if;
  if v_a.status <> 'pending' then perform private.fail('invalid_input', 'This has already been done or cancelled.'); end if;
  if v_a.expires_at < now() then
    update public.helm_actions set status = 'cancelled', decided_at = now(), error = 'expired' where id = v_a.id;
    perform private.fail('invalid_input', 'This waited too long. Ask Helm AI again.');
  end if;
  -- Helm AI may have been switched off (or the role removed) since it was proposed.
  v_why := private.helm_blocked(v_uid, v_a.school_id, v_a.role);
  if v_why is not null then perform private.fail('feature_off', v_why); end if;
  update public.helm_actions set status = 'running', decided_at = now() where id = v_a.id;
  return jsonb_build_object('id', v_a.id, 'school_id', v_a.school_id, 'role', v_a.role, 'tool', v_a.tool, 'risk', v_a.risk,
                            'title', v_a.title, 'payload', v_a.payload);
end;
$$;

create function public.helm_action_finish(p_action uuid, p_ok boolean, p_receipt jsonb, p_error text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if p_receipt is not null and pg_column_size(p_receipt) > 2000 then perform private.fail('invalid_input'); end if;
  update public.helm_actions set status = case when p_ok then 'done' else 'failed' end, receipt = p_receipt,
         error = left(nullif(btrim(coalesce(p_error, '')), ''), 300)
   where id = p_action and user_id = v_uid and status = 'running';
  if not found then perform private.fail('not_found'); end if;
end;
$$;

create function public.helm_action_cancel(p_action uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  update public.helm_actions set status = 'cancelled', decided_at = now()
   where id = p_action and user_id = v_uid and status = 'pending';
  if not found then perform private.fail('not_found'); end if;
end;
$$;

revoke all on function public.helm_action_propose(uuid, public.member_role, text, text, text, jsonb, jsonb), public.helm_action_take(uuid),
  public.helm_action_finish(uuid, boolean, jsonb, text), public.helm_action_cancel(uuid) from public, anon;
grant execute on function public.helm_action_propose(uuid, public.member_role, text, text, text, jsonb, jsonb), public.helm_action_take(uuid),
  public.helm_action_finish(uuid, boolean, jsonb, text), public.helm_action_cancel(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 2. Reminders and the study planner (the person's own).
-- ---------------------------------------------------------------------
create table public.helm_reminders (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'reminder' check (kind in ('reminder', 'planner', 'study')),
  title text not null check (char_length(title) between 1 and 160),
  due_at timestamptz not null,
  done boolean not null default false,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index helm_reminders_user on public.helm_reminders (user_id, due_at) where deleted_at is null;
create index helm_reminders_due on public.helm_reminders (due_at) where deleted_at is null and sent_at is null and not done;
alter table public.helm_reminders enable row level security;
grant select on public.helm_reminders to authenticated;
create policy helm_reminders_own on public.helm_reminders for select to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null);
create trigger zz_audit after insert or update or delete on public.helm_reminders
  for each row execute function private.write_audit();

create function public.helm_reminder_add(p_school uuid, p_kind text, p_title text, p_due timestamptz)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid; v_title text;
begin
  if not exists (select 1 from public.memberships m where m.user_id = v_uid and m.school_id = p_school and m.active and m.deleted_at is null) then
    perform private.fail('not_allowed');
  end if;
  if p_kind not in ('reminder', 'planner', 'study') then perform private.fail('invalid_input'); end if;
  if p_due is null or p_due < now() - interval '1 day' or p_due > now() + interval '400 days' then
    perform private.fail('invalid_input', 'Choose a day within the next year.');
  end if;
  v_title := private.clean_text(p_title, 'reminder', 1, 160);
  if (select count(*) from public.helm_reminders where user_id = v_uid and deleted_at is null and not done) >= 100 then
    perform private.fail('invalid_input', 'You can keep up to 100 reminders. Tick some off first.');
  end if;
  insert into public.helm_reminders (school_id, user_id, kind, title, due_at) values (p_school, v_uid, p_kind, v_title, p_due)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'title', v_title, 'due_at', p_due, 'kind', p_kind);
end;
$$;

create function public.helm_reminder_set(p_reminder uuid, p_done boolean, p_remove boolean default false)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  update public.helm_reminders set done = coalesce(p_done, done), deleted_at = case when p_remove then now() else deleted_at end
   where id = p_reminder and user_id = v_uid and deleted_at is null;
  if not found then perform private.fail('not_found'); end if;
end;
$$;

revoke all on function public.helm_reminder_add(uuid, text, text, timestamptz), public.helm_reminder_set(uuid, boolean, boolean) from public, anon;
grant execute on function public.helm_reminder_add(uuid, text, text, timestamptz), public.helm_reminder_set(uuid, boolean, boolean) to authenticated;

-- Due reminders become an in-app notification (every five minutes; the person's own, nobody else's).
create function private.helm_send_due_reminders()
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_n integer;
begin
  with due as (
    update public.helm_reminders r set sent_at = now()
     where r.deleted_at is null and not r.done and r.sent_at is null and r.due_at <= now()
    returning r.school_id, r.user_id, r.kind, r.title
  )
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select school_id, user_id, 'helm_reminder', case kind when 'planner' then 'Planner' when 'study' then 'Study reminder' else 'Reminder' end,
         left(title, 500), '/settings'
    from due;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function private.helm_send_due_reminders() from public, anon, authenticated;
select cron.schedule('scholarhelm-helm-reminders', '*/5 * * * *', 'select private.helm_send_due_reminders()');
