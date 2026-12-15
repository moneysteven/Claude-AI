-- ScholarHelm JA - loopholes and bottlenecks round, the attacker pass.
--
-- 1. GraphQL off. Hosted Supabase projects start with the pg_graphql
--    extension on, which answers /graphql/v1 for every signed-in person
--    and describes every table and function they can reach. The app
--    never uses it; one way in is easier to watch than two.
-- 2. The upload inbox is capped. Anyone with a parent, teacher or admin
--    role could put files into the private inbox without ever calling
--    the `upload` Edge Function, and nothing removed them: up to 5 MB
--    each, with no limit on how many. Now a person can have at most 10
--    inbox files from the last 24 hours. The Edge Function deletes each
--    file as soon as it checks it, so honest use never comes near this.
-- 3. "Not a number" refused in money and marks. PostgreSQL's numeric
--    type accepts 'NaN', and NaN counts as greater than every number, so
--    a rule like "amount > 0" let it through. The browser functions
--    already refuse it; these rules make the tables refuse it too, for
--    the Edge Functions and any later code.

-- ---------------------------------------------------------------
-- 1. GraphQL off
-- ---------------------------------------------------------------
drop extension if exists pg_graphql;

-- ---------------------------------------------------------------
-- 2. The upload inbox is capped
-- ---------------------------------------------------------------
-- How many inbox files this person put there in the last 24 hours.
-- SECURITY DEFINER because nobody can read the inbox (no select rule).
create function rls.my_inbox_recent() returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from storage.objects o
   where o.bucket_id = 'inbox'
     and split_part(o.name, '/', 2) = (select auth.uid())::text
     and o.created_at > now() - interval '24 hours';
$$;
revoke all on function rls.my_inbox_recent() from public;
grant execute on function rls.my_inbox_recent() to authenticated;

drop policy if exists inbox_upload on storage.objects;
create policy inbox_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'inbox'
              and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.bin$'
              and split_part(name, '/', 2) = (select auth.uid())::text
              and rls.has_role(rls.uuid_or_null(split_part(name, '/', 1)), '{parent,teacher,school_admin}')
              and (select rls.my_inbox_recent()) < 10);

-- ---------------------------------------------------------------
-- 3. "Not a number" refused in money and marks
-- ---------------------------------------------------------------
alter table public.fee_items      add constraint fee_items_amount_is_a_number      check (amount_jmd <> 'NaN');
alter table public.fee_charges    add constraint fee_charges_amount_is_a_number    check (amount_jmd <> 'NaN');
alter table public.payments       add constraint payments_amount_is_a_number       check (amount_jmd <> 'NaN');
alter table public.canteen_ledger add constraint canteen_ledger_amount_is_a_number check (amount_jmd <> 'NaN');
alter table public.marks          add constraint marks_score_is_a_number           check (score <> 'NaN');
alter table public.assessments    add constraint assessments_max_score_is_a_number check (max_score <> 'NaN');
alter table public.bus_positions  add constraint bus_positions_accuracy_is_a_number check (accuracy_m <> 'NaN');
