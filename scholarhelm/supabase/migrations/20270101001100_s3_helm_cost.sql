-- ScholarHelm JA - Helm AI, Stage 3 Part 6: cost control (cache + model router) (owner's all-in-one
-- prompt, Friday 1 January 2027).
--
-- 1. Cache. Answers built only from the school's own documents (never from a person's records) are kept
--    per school and role, so the next person asking the same, or a very similar, question gets the answer
--    at once with no model call. The Edge Function signs each entry with a server secret (HELM_CACHE_KEY,
--    in Supabase secrets); an entry that is not signed with it is ignored, so nobody can plant an answer
--    for others by calling helm_cache_put directly. No secret set: the shared cache is simply off.
--    Whenever the school's documents change, its cache is cleared (trigger on helm_docs).
-- 2. Traces (Part 6 sums spend from them; Part 7 adds the admin screen and thumbs). One row per question:
--    role, route (cache, rules, small, big, tool, guard, locked), the documents and tool used, tokens,
--    cost in J$, time taken, and a copy of the question with names and ids masked. There is no user id
--    in a trace; the link to the person is the question log row, which the school's admins already see.
-- 3. Spend cap. helm_settings.monthly_cap_jmd (empty until the school sets one). At 80% of the cap the
--    school's admins are alerted once that month; at 100% the router uses the cache and the small model
--    only, and alerts once more. Prices per 1,000 tokens are config values in Supabase secrets
--    (HELM_COST_*); until the owner fills them in, costs count as J$0 and the admin screen says so.

alter table public.helm_settings
  add column monthly_cap_jmd numeric(12,2) check (monthly_cap_jmd is null or monthly_cap_jmd between 0 and 100000000),
  add column budget_alerted text check (budget_alerted is null or budget_alerted ~ '^\d{4}-\d{2}:(80|100)$');

-- ---------------------------------------------------------------- cache
create table public.helm_cache (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  role public.member_role not null,
  -- HMAC of school, role and the question reduced to its key words: the question itself is not kept.
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  answer jsonb not null check (jsonb_typeof(answer) = 'object' and pg_column_size(answer) <= 6000),
  sig text not null check (sig ~ '^[0-9a-f]{64}$'),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  unique (school_id, role, key_hash)
);
create index helm_cache_created_by on public.helm_cache (created_by);
alter table public.helm_cache enable row level security;
-- No direct reads or writes: only helm_cache_get / helm_cache_put, for members of the school.
create trigger zz_audit after insert or update or delete on public.helm_cache
  for each row execute function private.write_audit();

create function public.helm_cache_get(p_school uuid, p_role public.member_role, p_key text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_row public.helm_cache;
begin
  if private.helm_blocked(v_uid, p_school, p_role) is not null then perform private.fail('not_allowed'); end if;
  select * into v_row from public.helm_cache
   where school_id = p_school and role = p_role and key_hash = p_key and expires_at > now();
  if not found then return null; end if;
  return jsonb_build_object('answer', v_row.answer, 'sig', v_row.sig);
end;
$$;

create function public.helm_cache_put(p_school uuid, p_role public.member_role, p_key text, p_answer jsonb, p_sig text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if private.helm_blocked(v_uid, p_school, p_role) is not null then perform private.fail('not_allowed'); end if;
  if coalesce(p_key, '') !~ '^[0-9a-f]{64}$' or coalesce(p_sig, '') !~ '^[0-9a-f]{64}$'
     or jsonb_typeof(p_answer) is distinct from 'object' or pg_column_size(p_answer) > 6000 then
    perform private.fail('invalid_input');
  end if;
  perform private.hit_rate_limit('helm_cache', v_uid::text, 60, interval '1 hour');
  delete from public.helm_cache where school_id = p_school and expires_at <= now();
  insert into public.helm_cache (school_id, role, key_hash, answer, sig, created_by)
  values (p_school, p_role, p_key, p_answer, p_sig, v_uid)
  on conflict (school_id, role, key_hash) do nothing;
end;
$$;

-- The school's documents changed: its cached answers may be out of date, so they all go.
create function private.helm_cache_clear() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.helm_cache where school_id = coalesce(new.school_id, old.school_id);
  return null;
end;
$$;
revoke all on function private.helm_cache_clear() from public, anon, authenticated;
create trigger helm_docs_clear_cache after insert or update or delete on public.helm_docs
  for each row execute function private.helm_cache_clear();

-- ---------------------------------------------------------------- traces
create table public.helm_traces (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  question_id uuid not null unique references public.helm_questions(id) on delete cascade,
  role public.member_role not null,
  route text not null check (route in ('cache', 'rules', 'small', 'big', 'tool', 'guard', 'locked')),
  tool text check (tool is null or tool ~ '^[a-z_]{3,40}$'),
  docs text[] not null default '{}' check (cardinality(docs) <= 6),
  tokens_in integer not null default 0 check (tokens_in between 0 and 200000),
  tokens_out integer not null default 0 check (tokens_out between 0 and 50000),
  cost_jmd numeric(10,4) not null default 0 check (cost_jmd between 0 and 500),
  ms integer not null default 0 check (ms between 0 and 120000),
  refused text check (refused is null or refused ~ '^[a-z_]{1,40}$'),
  masked_question text not null check (char_length(masked_question) between 1 and 500),
  thumbs smallint check (thumbs in (-1, 1)),
  thumbs_reason text check (thumbs_reason is null or char_length(thumbs_reason) <= 300),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index helm_traces_school_time on public.helm_traces (school_id, created_at desc);
alter table public.helm_traces enable row level security;
grant select on public.helm_traces to authenticated;
-- Per school: admins see only their own school's traces.
create policy helm_traces_admin on public.helm_traces for select to authenticated using (rls.is_admin(school_id));
create trigger zz_audit after insert or update or delete on public.helm_traces
  for each row execute function private.write_audit();

create function private.helm_spent(p_school uuid) returns numeric language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(cost_jmd), 0) from public.helm_traces
   where school_id = p_school
     and created_at >= (date_trunc('month', now() at time zone 'America/Jamaica') at time zone 'America/Jamaica')
$$;
revoke all on function private.helm_spent(uuid) from public, anon, authenticated;

-- ok, warn (80% or more of the cap) or capped (100%). Anyone who may use Helm AI at the school may ask,
-- because the router needs it; only admins see the amounts.
create function public.helm_budget(p_school uuid, p_role public.member_role)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_cap numeric; v_spent numeric; v_state text := 'ok';
begin
  if private.helm_blocked(v_uid, p_school, p_role) is not null and not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  select monthly_cap_jmd into v_cap from public.helm_settings where school_id = p_school;
  v_spent := private.helm_spent(p_school);
  if v_cap is not null then
    if v_spent >= v_cap then v_state := 'capped'; elsif v_spent >= v_cap * 0.8 then v_state := 'warn'; end if;
  end if;
  if rls.is_admin(p_school) then
    return jsonb_build_object('state', v_state, 'cap', v_cap, 'spent', round(v_spent, 2),
                              'percent', case when coalesce(v_cap, 0) > 0 then round(100 * v_spent / v_cap) end);
  end if;
  return jsonb_build_object('state', v_state);
end;
$$;

-- Written by the Edge Function, as the person, once per question (their own, still open for a trace).
create function public.helm_trace_write(p_question uuid, p_route text, p_tool text, p_docs text[], p_tokens_in integer,
                                        p_tokens_out integer, p_cost numeric, p_ms integer, p_refused text, p_masked text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_q public.helm_questions; v_id uuid; v_cap numeric; v_spent numeric;
        v_month text := to_char(now() at time zone 'America/Jamaica', 'YYYY-MM'); v_done text; v_level text;
begin
  select * into v_q from public.helm_questions where id = p_question and user_id = v_uid;
  if not found then perform private.fail('not_found'); end if;
  if v_q.created_at < now() - interval '10 minutes' then perform private.fail('not_found'); end if;
  if coalesce(p_route, '') not in ('cache', 'rules', 'small', 'big', 'tool', 'guard', 'locked') then perform private.fail('invalid_input'); end if;
  insert into public.helm_traces (school_id, question_id, role, route, tool, docs, tokens_in, tokens_out, cost_jmd, ms, refused, masked_question)
  values (v_q.school_id, v_q.id, v_q.role, p_route, nullif(p_tool, ''), coalesce(p_docs[1:6], '{}'),
          least(greatest(coalesce(p_tokens_in, 0), 0), 200000), least(greatest(coalesce(p_tokens_out, 0), 0), 50000),
          least(greatest(coalesce(p_cost, 0), 0), 500), least(greatest(coalesce(p_ms, 0), 0), 120000),
          p_refused, left(coalesce(nullif(btrim(p_masked), ''), '[question]'), 500))
  on conflict (question_id) do nothing
  returning id into v_id;
  if v_id is null then perform private.fail('not_found'); end if;

  -- The school's spend against its cap: alert its admins once at 80% and once at 100% each month.
  select monthly_cap_jmd, budget_alerted into v_cap, v_done from public.helm_settings where school_id = v_q.school_id;
  if v_cap is not null and v_cap > 0 then
    v_spent := private.helm_spent(v_q.school_id);
    v_level := case when v_spent >= v_cap then '100' when v_spent >= v_cap * 0.8 then '80' end;
    if v_level is not null and (v_done is null or left(v_done, 7) < v_month or (v_level = '100' and v_done = v_month || ':80')) then
      update public.helm_settings set budget_alerted = v_month || ':' || v_level where school_id = v_q.school_id;
      insert into public.notifications (school_id, user_id, kind, title, body, link)
      select v_q.school_id, m.user_id, 'helm_budget',
             case v_level when '100' then 'Helm AI has reached this month''s spend cap' else 'Helm AI has used 80% of this month''s spend cap' end,
             case v_level when '100' then 'Helm AI now answers from saved answers and the small model only, until next month or until you raise the cap.'
                          else 'Helm AI keeps working. At 100% it will use saved answers and the small model only.' end,
             '/helm-ai'
        from public.memberships m
       where m.school_id = v_q.school_id and m.role = 'school_admin' and m.active and m.deleted_at is null;
    end if;
  end if;
  return v_id;
end;
$$;

create function public.helm_save_budget(p_school uuid, p_cap numeric)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_cap is not null and (p_cap < 0 or p_cap > 100000000) then perform private.fail('invalid_input', 'Enter an amount in J$, or leave it empty for no cap.'); end if;
  insert into public.helm_settings (school_id, monthly_cap_jmd, updated_by, updated_at) values (p_school, p_cap, v_uid, now())
  on conflict (school_id) do update set monthly_cap_jmd = excluded.monthly_cap_jmd, budget_alerted = null, updated_by = v_uid, updated_at = now();
  return public.helm_budget(p_school, 'school_admin');
end;
$$;

revoke all on function public.helm_cache_get(uuid, public.member_role, text), public.helm_cache_put(uuid, public.member_role, text, jsonb, text),
  public.helm_budget(uuid, public.member_role),
  public.helm_trace_write(uuid, text, text, text[], integer, integer, numeric, integer, text, text),
  public.helm_save_budget(uuid, numeric) from public, anon;
grant execute on function public.helm_cache_get(uuid, public.member_role, text), public.helm_cache_put(uuid, public.member_role, text, jsonb, text),
  public.helm_budget(uuid, public.member_role),
  public.helm_trace_write(uuid, text, text, text[], integer, integer, numeric, integer, text, text),
  public.helm_save_budget(uuid, numeric) to authenticated;
