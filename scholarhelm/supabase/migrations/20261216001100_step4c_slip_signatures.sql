-- Step 4c (owner, Wednesday 16 December 2026): "after they click yes or no
-- there needs to be a section for them to sign digitally".
--
-- A permission slip answer now counts only once it is signed. Each answer
-- keeps: Yes or No, the typed full name, the line "I am the parent or
-- guardian of <child>", the drawn signature (or none, when the parent
-- signs with the typed name alone, for example with a keyboard or screen
-- reader), the time and the signer's account.
--
-- The drawing is kept as stroke data, never as a picture: a list of
-- strokes, each a flat list of whole-number points [x, y, x, y, ...]
-- inside a 320 by 120 box. The server checks every number and the sizes
-- (at most 40 strokes, 1,200 points, 16 KB); nothing the browser sends is
-- trusted. The app draws it back as lines, so no file is ever opened.
--
-- An answer can be changed up to the answer-by date, and only by signing
-- again. The audit log keeps every version (insert and update rows).

-- Answers given before this change were not signed, so they no longer
-- count (local and demo data only; there is no real data yet).
delete from public.permission_slip_replies;

alter table public.permission_slip_replies
  add column signed_name text not null check (char_length(signed_name) between 2 and 80),
  add column declaration text not null check (char_length(declaration) between 10 and 200),
  add column signature_kind text not null check (signature_kind in ('drawn', 'typed')),
  add column signature jsonb check (signature is null or (jsonb_typeof(signature) = 'array' and octet_length(signature::text) <= 16384)),
  add constraint permission_slip_replies_signature_kind check ((signature_kind = 'drawn') = (signature is not null));

comment on column public.permission_slip_replies.signature is
  'Drawn signature as strokes: [[x, y, x, y, ...], ...], whole numbers, x 0 to 320, y 0 to 120. Null when signed with the typed name alone.';

-- Checks a drawn signature and returns it, or null for "typed name only".
create or replace function private.check_signature(p_sig jsonb)
returns jsonb language plpgsql immutable set search_path = ''
as $$
declare v_strokes int; v_points int; v_bad int;
begin
  if p_sig is null or jsonb_typeof(p_sig) = 'null' then return null; end if;
  if jsonb_typeof(p_sig) <> 'array' or octet_length(p_sig::text) > 16384 then
    perform private.fail('invalid_input', 'The signature could not be read. Clear it and sign again.');
  end if;
  v_strokes := jsonb_array_length(p_sig);
  if v_strokes < 1 or v_strokes > 40 then
    perform private.fail('invalid_input', 'The signature has too many lines. Clear it and sign again.');
  end if;
  -- Every stroke is an array of an even number of values, 2 to 1,200.
  select count(*) into v_bad from jsonb_array_elements(p_sig) s
   where jsonb_typeof(s) <> 'array' or jsonb_array_length(s) < 2 or jsonb_array_length(s) > 1200 or jsonb_array_length(s) % 2 <> 0;
  if v_bad > 0 then perform private.fail('invalid_input', 'The signature could not be read. Clear it and sign again.'); end if;
  -- Every value is a whole number inside the box (x 0 to 320, y 0 to 120).
  select count(*) into v_bad
    from jsonb_array_elements(p_sig) s, jsonb_array_elements(s) with ordinality v(val, i)
   where jsonb_typeof(v.val) <> 'number'
      or (v.val::text)::numeric <> trunc((v.val::text)::numeric)
      or (v.val::text)::numeric < 0
      or (v.val::text)::numeric > case when v.i % 2 = 1 then 320 else 120 end;
  if v_bad > 0 then perform private.fail('invalid_input', 'The signature could not be read. Clear it and sign again.'); end if;
  select coalesce(sum(jsonb_array_length(s)), 0) / 2 into v_points from jsonb_array_elements(p_sig) s;
  if v_points > 1200 then perform private.fail('invalid_input', 'The signature has too many points. Clear it and sign again.'); end if;
  if v_points < 3 then perform private.fail('invalid_input', 'The signature is too small. Clear it and sign again, or leave it empty and sign with your typed name.'); end if;
  return p_sig;
end;
$$;

-- The old answer without a signature is gone: every answer is signed.
drop function public.answer_permission_slip(uuid, uuid, boolean, text);

create or replace function public.answer_permission_slip(p_slip uuid, p_student uuid, p_yes boolean, p_signed_name text,
  p_signature jsonb, p_declared boolean, p_note text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_s public.permission_slips; v_note text; v_name text; v_sig jsonb;
  v_had boolean; v_at timestamptz;
begin
  select * into v_s from public.permission_slips where id = p_slip and deleted_at is null;
  -- Only a guardian of this child, and only for a slip sent to the child's class.
  if v_s.id is null or p_student is null or not rls.is_guardian_of(p_student)
     or rls.class_of_student(p_student) is distinct from v_s.class_id then
    perform private.fail('not_allowed');
  end if;
  if p_yes is null then perform private.fail('invalid_input', 'Choose Yes or No.'); end if;
  if v_s.event_on < private.today_jm() then perform private.fail('invalid_input', 'This trip or activity has already happened.'); end if;
  v_had := exists (select 1 from public.permission_slip_replies where slip_id = p_slip and student_id = p_student);
  if v_had and private.today_jm() > v_s.reply_by then
    perform private.fail('invalid_input', 'The answer-by date has passed, so this answer cannot be changed. Please speak to the teacher.');
  end if;
  if p_declared is not true then
    perform private.fail('invalid_input', 'Tick the box to say you are the parent or guardian.');
  end if;
  v_name := private.clean_text(p_signed_name, 'Your full name', 2, 80);
  if v_name !~ '^[[:alpha:]][[:alpha:] .''-]*$' or v_name !~ '[[:alpha:]].*[[:alpha:]]' then
    perform private.fail('invalid_input', 'Type your full name using letters only (spaces, hyphens and apostrophes are fine).');
  end if;
  v_sig := private.check_signature(p_signature);
  perform private.hit_rate_limit('permission_slip_answer', v_uid::text, 60, interval '1 hour');
  v_note := nullif(btrim(coalesce(p_note, '')), '');
  if v_note is not null then v_note := private.clean_text(v_note, 'note', 1, 300); end if;
  insert into public.permission_slip_replies (slip_id, student_id, school_id, answer, note, answered_by,
    signed_name, declaration, signature_kind, signature)
  values (p_slip, p_student, v_s.school_id, p_yes, v_note, v_uid, v_name,
    'I am the parent or guardian of ' || private.student_name(p_student) || '.',
    case when v_sig is null then 'typed' else 'drawn' end, v_sig)
  on conflict (slip_id, student_id) do update set answer = excluded.answer, note = excluded.note,
    answered_by = excluded.answered_by, answered_at = now(), signed_name = excluded.signed_name,
    declaration = excluded.declaration, signature_kind = excluded.signature_kind, signature = excluded.signature
  returning answered_at into v_at;
  return jsonb_build_object('answer', p_yes, 'signed_name', v_name, 'answered_at', v_at,
    'signature_kind', case when v_sig is null then 'typed' else 'drawn' end);
end;
$$;

-- Staff: one slip, child by child, now with each signature.
create or replace function private.permission_slip_status_unlogged(p_slip uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_s public.permission_slips;
begin
  select * into v_s from public.permission_slips where id = p_slip and deleted_at is null;
  if v_s.id is null or not (rls.teaches_class(v_s.class_id) or rls.is_admin(v_s.school_id)) then perform private.fail('not_allowed'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('student_id', st.id, 'name', private.student_name(st.id),
                     'answer', r.answer, 'note', r.note, 'answered_at', r.answered_at,
                     'signed_name', r.signed_name, 'declaration', r.declaration, 'signature_kind', r.signature_kind,
                     'signature', r.signature,
                     'account', case when r.answered_by is null then null
                                     else (select p.first_name || ' ' || p.last_name from public.profiles p where p.id = r.answered_by) end)
                   order by r.answer is not null, st.last_name, st.first_name)
                     from public.students st
                     left join public.permission_slip_replies r on r.slip_id = p_slip and r.student_id = st.id
                    where st.class_id = v_s.class_id and st.deleted_at is null and st.status = 'enrolled'), '[]'::jsonb);
end;
$$;

-- Families: the slips for their own children, with their signed answer and
-- whether it can still be changed (up to the answer-by date).
create or replace function private.family_permission_slips_unlogged()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('slip_id', s.id, 'title', s.title, 'details', s.details, 'event_on', s.event_on,
           'reply_by', s.reply_by, 'student_id', st.id, 'child', coalesce(st.preferred_name, st.first_name),
           'child_full', private.student_name(st.id), 'class', c.name,
           'answer', r.answer, 'note', r.note, 'answered_at', r.answered_at,
           'signed_name', r.signed_name, 'signature_kind', r.signature_kind, 'signature', r.signature,
           'can_answer', s.event_on >= private.today_jm() and (r.slip_id is null or private.today_jm() <= s.reply_by))
         order by s.event_on, st.first_name), '[]'::jsonb)
    from public.students st
    join public.permission_slips s on s.class_id = st.class_id and s.deleted_at is null and s.event_on >= private.today_jm() - 14
    join public.classes c on c.id = s.class_id
    left join public.permission_slip_replies r on r.slip_id = s.id and r.student_id = st.id
   where st.deleted_at is null and rls.is_guardian_of(st.id)
$$;

revoke all on function public.answer_permission_slip(uuid, uuid, boolean, text, jsonb, boolean, text), private.check_signature(jsonb) from public, anon;
grant execute on function public.answer_permission_slip(uuid, uuid, boolean, text, jsonb, boolean, text) to authenticated;
