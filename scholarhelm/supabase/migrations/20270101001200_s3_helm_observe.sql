-- ScholarHelm JA - Helm AI, Stage 3 Part 7: observability (owner's all-in-one prompt, Friday 1 January 2027).
--
-- The traces themselves came with Part 6 (helm_traces: route, documents, tool, tokens, cost, time, masked
-- question; per school; admins only). This adds:
--   helm_rate          thumbs up or down (with an optional reason) on one's own answer, within 7 days.
--   helm_trace_review  an admin marks a thumbs-down answer as reviewed.
--   helm_admin_overview  everything on the Admin "Helm AI" screen in one read: questions today and this
--                      month, top questions (masked), routes, thumbs, cost this month against the cap,
--                      thumbs-down answers to review, open safeguarding alerts, and the safeguarding lead.
--                      It shows names (who raised an alert, the admins to choose a lead from), so it is
--                      logged like every other list read.

create function public.helm_rate(p_trace uuid, p_up boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if p_up is null then perform private.fail('invalid_input'); end if;
  if v_reason is not null and char_length(v_reason) > 300 then perform private.fail('invalid_input', 'Keep the reason under 300 characters.'); end if;
  perform private.hit_rate_limit('helm_rate', v_uid::text, 100, interval '1 hour');
  update public.helm_traces t set thumbs = case when p_up then 1 else -1 end,
         thumbs_reason = case when p_up then null else v_reason end, reviewed_at = null
    from public.helm_questions q
   where t.id = p_trace and q.id = t.question_id and q.user_id = v_uid and t.created_at > now() - interval '7 days';
  if not found then perform private.fail('not_found'); end if;
end;
$$;

create function public.helm_trace_review(p_trace uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  select school_id into v_school from public.helm_traces where id = p_trace;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  update public.helm_traces set reviewed_at = now() where id = p_trace and reviewed_at is null;
end;
$$;

create function public.helm_admin_overview(p_school uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_out jsonb; v_month timestamptz; v_rows int;
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  v_month := date_trunc('month', now() at time zone 'America/Jamaica') at time zone 'America/Jamaica';
  select jsonb_build_object(
    'asked_today', (select count(*)::int from public.helm_questions q where q.school_id = p_school and q.asked_on = private.today_jm()),
    'asked_month', (select count(*)::int from public.helm_traces t where t.school_id = p_school and t.created_at >= v_month),
    'top', coalesce((select jsonb_agg(x order by x.n desc, x.question) from (
              select min(t.masked_question) as question, count(*)::int as n from public.helm_traces t
               where t.school_id = p_school and t.created_at >= v_month and t.route not in ('guard', 'locked')
               group by lower(regexp_replace(t.masked_question, '[^A-Za-z0-9\[\] ]', '', 'g'))
               order by count(*) desc limit 5) x), '[]'),
    'routes', coalesce((select jsonb_object_agg(r.route, r.n) from (
              select t.route, count(*)::int as n from public.helm_traces t where t.school_id = p_school and t.created_at >= v_month group by t.route) r), '{}'),
    'thumbs_up', (select count(*)::int from public.helm_traces t where t.school_id = p_school and t.created_at >= v_month and t.thumbs = 1),
    'thumbs_down', (select count(*)::int from public.helm_traces t where t.school_id = p_school and t.created_at >= v_month and t.thumbs = -1),
    'review', coalesce((select jsonb_agg(x order by x.at desc) from (
              select t.id, t.created_at as at, t.role, t.masked_question as question, t.thumbs_reason as reason, t.route, t.refused
                from public.helm_traces t where t.school_id = p_school and t.thumbs = -1 and t.reviewed_at is null
               order by t.created_at desc limit 20) x), '[]'),
    'alerts', coalesce((select jsonb_agg(x order by x.at desc) from (
              select a.id, a.created_at as at, a.role, a.kind, a.question, private.person_name(a.user_id) as asker
                from public.helm_alerts a where a.school_id = p_school and a.handled_at is null
               order by a.created_at desc limit 20) x), '[]'),
    'lead', (select s.safeguarding_lead from public.helm_settings s where s.school_id = p_school),
    'admins', coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', private.person_name(m.user_id)) order by private.person_name(m.user_id))
                          from public.memberships m where m.school_id = p_school and m.role = 'school_admin' and m.active and m.deleted_at is null), '[]'),
    'budget', public.helm_budget(p_school, 'school_admin'),
    'demo', (select s.is_demo from public.schools s where s.id = p_school)
  ) into v_out;
  v_rows := jsonb_array_length(v_out -> 'alerts') + jsonb_array_length(v_out -> 'admins');
  perform private.log_list('helm_admin_overview', p_school, v_rows);
  return v_out;
end;
$$;

revoke all on function public.helm_rate(uuid, boolean, text), public.helm_trace_review(uuid), public.helm_admin_overview(uuid) from public, anon;
grant execute on function public.helm_rate(uuid, boolean, text), public.helm_trace_review(uuid), public.helm_admin_overview(uuid) to authenticated;
