-- Test 39: "Devices signed in" lists at most the 50 most recent devices (29 December 2026),
-- this device first even when it was used longest ago, then the most recently used.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
create function tests.login_with_session(p_name text, p_session text) returns void language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', tests.uid(p_name), 'role', 'authenticated', 'aal', 'aal1',
    'session_id', tests.uid('session:' || p_session))::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
grant execute on function tests.login_with_session(text, text) to authenticated;

-- 60 sign-ins for one parent: n1 used most recently, n60 longest ago; this phone older than all of them.
insert into auth.sessions (id, user_id, created_at, updated_at, aal)
select tests.uid('session:n' || i), tests.uid('parent_a1'), now() - make_interval(days => 100), now() - make_interval(hours => i), 'aal1'
  from generate_series(1, 60) i;
insert into auth.sessions (id, user_id, created_at, updated_at, aal)
values (tests.uid('session:mine'), tests.uid('parent_a1'), now() - make_interval(days => 200), now() - make_interval(days => 200), 'aal1');
-- Another person's sign-in is never listed.
insert into auth.sessions (id, user_id, created_at, updated_at, aal)
values (tests.uid('session:other'), tests.uid('parent_b'), now(), now(), 'aal1');

select tests.login_with_session('parent_a1', 'mine');
select is(jsonb_array_length(public.my_devices()), 50, 'devices › limit: at most 50 devices listed');
select is(public.my_devices() -> 0 ->> 'id', tests.uid('session:mine')::text, 'devices › limit: this device first, even used longest ago');
select is(public.my_devices() -> 1 ->> 'id', tests.uid('session:n1')::text, 'devices › limit: then the most recently used');
select is(public.my_devices() -> 49 ->> 'id', tests.uid('session:n49')::text, 'devices › limit: the 50th is the 49th most recent other device');
select is((select count(*)::int from jsonb_array_elements(public.my_devices()) d where d ->> 'id' = tests.uid('session:other')::text), 0,
  'devices › limit: another person''s sign-in is never listed');
reset role;
select is((select count(*)::int from auth.sessions where user_id = tests.uid('parent_a1')), 61, 'devices › limit: nothing is deleted, only the list is shorter');

select * from finish();
rollback;
