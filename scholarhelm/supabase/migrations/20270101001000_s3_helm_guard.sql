-- ScholarHelm JA - Helm AI, Stage 3 Part 5: guardrails (owner's all-in-one prompt, Friday 1 January 2027).
--
-- "If someone mentions danger, self-harm or abuse, show the school's safeguarding contact and the official
-- Jamaican helpline from the knowledge docs, and alert the designated admin." The words are checked in the
-- Edge Function (supabase/functions/helm/guard.ts). When they match, it calls helm_safeguarding_alert as
-- the person: the question is kept here for the school's admins only, and the designated safeguarding
-- admin (or, if none is chosen, every admin at the school) gets an in-app notification at once.
-- The helpline numbers themselves are not in the code: they come from the school's safeguarding
-- document, and the demo document says "[Owner to fill in: confirm numbers with the school]".

alter table public.helm_settings add column safeguarding_lead uuid references public.profiles(id);
create index helm_settings_safeguarding_lead on public.helm_settings (safeguarding_lead);

create table public.helm_alerts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.member_role not null,
  kind text not null check (kind in ('self_harm', 'abuse', 'danger')),
  question text not null check (char_length(question) between 1 and 500),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid references public.profiles(id)
);
create index helm_alerts_school on public.helm_alerts (school_id, created_at desc);
create index helm_alerts_user on public.helm_alerts (user_id);
create index helm_alerts_handled_by on public.helm_alerts (handled_by);
alter table public.helm_alerts enable row level security;
grant select on public.helm_alerts to authenticated;
-- The school's admins only (the safeguarding lead is an admin or is told by notification).
create policy helm_alerts_admin on public.helm_alerts for select to authenticated using (rls.is_admin(school_id));
create trigger zz_audit after insert or update or delete on public.helm_alerts
  for each row execute function private.write_audit();

create function public.helm_safeguarding_alert(p_school uuid, p_role public.member_role, p_kind text, p_question text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_why text; v_lead uuid; v_name text;
begin
  v_why := private.helm_blocked(v_uid, p_school, p_role);
  if v_why is not null then perform private.fail('not_allowed'); end if;
  if p_kind not in ('self_harm', 'abuse', 'danger') then perform private.fail('invalid_input'); end if;
  -- One person cannot flood the admins; the answer with the contacts is shown every time regardless.
  perform private.hit_rate_limit('helm_safeguarding', v_uid::text, 10, interval '1 day');
  insert into public.helm_alerts (school_id, user_id, role, kind, question)
  values (p_school, v_uid, p_role, p_kind, left(btrim(coalesce(p_question, '')), 500));
  select safeguarding_lead into v_lead from public.helm_settings where school_id = p_school;
  select btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')) into v_name from public.profiles p where p.id = v_uid;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select p_school, m.user_id, 'helm_safeguarding', 'Safeguarding: please follow up today',
         left(coalesce(nullif(v_name, ''), 'Someone') || ' (' || replace(p_role::text, '_', ' ') || ') asked Helm AI something that may mean a child is at risk. Open Helm AI to see it.', 500),
         '/helm-ai'
    from public.memberships m
   where m.school_id = p_school and m.role = 'school_admin' and m.active and m.deleted_at is null
     and (v_lead is null or m.user_id = v_lead);
end;
$$;

create function public.helm_alert_handle(p_alert uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  select school_id into v_school from public.helm_alerts where id = p_alert;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  update public.helm_alerts set handled_at = now(), handled_by = v_uid where id = p_alert and handled_at is null;
end;
$$;

-- The designated safeguarding admin (an admin at the school), or null for every admin.
create function public.helm_set_safeguarding_lead(p_school uuid, p_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_user is not null and not exists (select 1 from public.memberships m where m.school_id = p_school and m.user_id = p_user
                                          and m.role = 'school_admin' and m.active and m.deleted_at is null) then
    perform private.fail('invalid_input', 'Choose an admin at this school.');
  end if;
  insert into public.helm_settings (school_id, safeguarding_lead, updated_by, updated_at) values (p_school, p_user, v_uid, now())
  on conflict (school_id) do update set safeguarding_lead = excluded.safeguarding_lead, updated_by = v_uid, updated_at = now();
end;
$$;

revoke all on function public.helm_safeguarding_alert(uuid, public.member_role, text, text), public.helm_alert_handle(uuid),
  public.helm_set_safeguarding_lead(uuid, uuid) from public, anon;
grant execute on function public.helm_safeguarding_alert(uuid, public.member_role, text, text), public.helm_alert_handle(uuid),
  public.helm_set_safeguarding_lead(uuid, uuid) to authenticated;
