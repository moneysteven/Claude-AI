-- Step 4b: the school calendar (docs/PHASES.md, "Step 4b").
-- Term dates come from public.terms, national holidays from
-- public.public_holidays, and the school's own events (exams, sports day,
-- holidays the school adds) from public.calendar_events, which already has
-- a read rule (in_audience) and the audit trigger. The school admin adds
-- and removes events through server functions; everyone at the school
-- reads one month at a time through school_calendar.

alter table public.calendar_events
  add column kind text not null default 'event' check (kind in ('holiday', 'exam', 'event', 'sports', 'meeting', 'term'));

create or replace function public.add_calendar_event(
  p_school uuid, p_title text, p_starts_on date, p_ends_on date default null,
  p_kind text default 'event', p_details text default null, p_audience public.audience default 'everyone')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid; v_title text; v_details text;
begin
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed', 'Only the school admin can change the calendar.'); end if;
  perform private.hit_rate_limit('calendar', v_uid::text, 60, interval '1 hour');
  v_title := private.clean_text(p_title, 'title', 2, 80);
  v_details := nullif(btrim(coalesce(p_details, '')), '');
  if v_details is not null then v_details := private.clean_text(v_details, 'details', 1, 500); end if;
  if p_kind is null or p_kind not in ('holiday', 'exam', 'event', 'sports', 'meeting') then perform private.fail('invalid_input', 'Choose a kind of event.'); end if;
  if p_audience is null or p_audience in ('drivers', 'class') then perform private.fail('invalid_input', 'Choose who sees it.'); end if;
  if p_starts_on is null or p_starts_on < private.today_jm() - 365 or p_starts_on > private.today_jm() + 730 then
    perform private.fail('invalid_input', 'Choose a date within the next two years.');
  end if;
  if coalesce(p_ends_on, p_starts_on) < p_starts_on or coalesce(p_ends_on, p_starts_on) > p_starts_on + 60 then
    perform private.fail('invalid_input', 'The last day must be on or after the first day, and within 60 days.');
  end if;
  insert into public.calendar_events (school_id, title, details, starts_at, ends_at, all_day, audience, created_by, kind)
  values (p_school, v_title, v_details,
          (p_starts_on::timestamp + time '08:00') at time zone 'America/Jamaica',
          (coalesce(p_ends_on, p_starts_on)::timestamp + time '15:00') at time zone 'America/Jamaica',
          true, p_audience, v_uid, p_kind)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.remove_calendar_event(p_event uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  select school_id into v_school from public.calendar_events where id = p_event and deleted_at is null;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('calendar', v_uid::text, 60, interval '1 hour');
  perform set_config('app.change_reason', 'Calendar event removed', true);
  update public.calendar_events set deleted_at = now() where id = p_event;
end;
$$;

-- One stretch of days (at most 62): term dates, national holidays and the
-- school's events this person may see. No personal data, so not counted.
create or replace function public.school_calendar(p_school uuid, p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if p_school is null or not (rls.is_admin(p_school) or rls.has_role(p_school, '{student,parent,teacher,school_admin}')) then
    perform private.fail('not_allowed');
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to > p_from + 62 then perform private.fail('invalid_input', 'Ask for one month at a time.'); end if;
  return coalesce((
    select jsonb_agg(x order by x ->> 'from', x ->> 'kind', x ->> 'title') from (
      select jsonb_build_object('id', null, 'from', t.starts_on, 'to', t.starts_on, 'kind', 'term', 'title', t.name || ' starts', 'details', null) as x
        from public.terms t where t.school_id = p_school and t.starts_on between p_from and p_to
      union all
      select jsonb_build_object('id', null, 'from', t.ends_on, 'to', t.ends_on, 'kind', 'term', 'title', t.name || ' ends', 'details', null)
        from public.terms t where t.school_id = p_school and t.ends_on between p_from and p_to
      union all
      select jsonb_build_object('id', null, 'from', h.holiday_on, 'to', h.holiday_on, 'kind', 'holiday', 'title', h.name,
                                'details', case when h.confirmed then null else 'Date to be confirmed' end)
        from public.public_holidays h where h.holiday_on between p_from and p_to
      union all
      select jsonb_build_object('id', e.id, 'from', (e.starts_at at time zone 'America/Jamaica')::date, 'to', (e.ends_at at time zone 'America/Jamaica')::date,
                                'kind', e.kind, 'title', e.title, 'details', e.details)
        from public.calendar_events e
       where e.school_id = p_school and e.deleted_at is null and rls.in_audience(e.school_id, e.audience, e.class_id)
         and (e.starts_at at time zone 'America/Jamaica')::date <= p_to and (e.ends_at at time zone 'America/Jamaica')::date >= p_from
    ) q), '[]'::jsonb);
end;
$$;

revoke all on function public.add_calendar_event(uuid, text, date, date, text, text, public.audience), public.remove_calendar_event(uuid),
  public.school_calendar(uuid, date, date) from public, anon;
grant execute on function public.add_calendar_event(uuid, text, date, date, text, text, public.audience), public.remove_calendar_event(uuid),
  public.school_calendar(uuid, date, date) to authenticated;
