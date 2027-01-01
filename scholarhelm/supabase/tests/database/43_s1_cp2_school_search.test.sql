-- Stage 1, Checkpoint 2 (1 January 2027): searching the school directory by name.
begin;
\ir _fixture.sql
select plan(8);
:postgres

select ok(not has_function_privilege('anon', 'public.school_search(text)', 'execute'), 'signed-out browsers cannot call it');
select ok(not has_function_privilege('authenticated', 'public.school_search(text)', 'execute'), 'signed-in browsers cannot call it');
select ok(has_function_privilege('service_role', 'public.school_search(text)', 'execute'), 'the set-up function (server) can');

insert into public.schools (name, short_code, parish, school_type)
values ('Zzqx Test High School', 'ZZQX1', 'westmoreland', 'high'),
       ('Little Zzqx Primary', 'ZZQX2', 'hanover', 'primary');

select is(jsonb_array_length(public.school_search('zzqx')), 2, 'finds by part of the name, any parish, any case');
select is(public.school_search('zzqx') -> 0 ->> 'short_code', 'ZZQX1', 'names that start with the words come first');
select is(public.school_search('Little zz') -> 0 ->> 'parish', 'hanover', 'each result says its parish');
select is(public.school_search('z'), '[]'::jsonb, 'one letter: nothing (too broad)');
select is(public.school_search('%'), '[]'::jsonb, 'wildcards are taken as plain letters');

select * from finish();
rollback;
