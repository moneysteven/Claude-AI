-- Test 45: Helm AI, Part 2, School knowledge (owner's all-in-one prompt, Stage 3; Friday 1 January 2027).
-- Admins add the school's documents through a checked function; each is cut into chunks with a
-- full-text index and a pgvector embedding; a school's own people read only their own school's
-- documents; the search runs as the signed-in person, so the row rules decide what it finds.
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- knowledge › who can call what
-- =====================================================================
select ok(exists (select 1 from pg_extension where extname = 'vector'), 'knowledge › pgvector is installed');
select is(has_function_privilege('anon', 'public.helm_search(uuid, text, integer)', 'execute'), false, 'knowledge › who: signed out cannot search');
select is(has_function_privilege('anon', 'public.helm_doc_save(uuid, uuid, text, text, text)', 'execute'), false, 'knowledge: signed out cannot save');
select is(has_function_privilege('authenticated', 'private.helm_index_doc(uuid)', 'execute'), false, 'knowledge: the indexer is server-only');
select is(has_function_privilege('authenticated', 'private.helm_embed(text)', 'execute'), false, 'knowledge: the embedding is server-only');
select is(has_table_privilege('authenticated', 'public.helm_docs', 'insert'), false, 'knowledge: nobody writes documents directly');
select is(has_table_privilege('authenticated', 'public.helm_chunks', 'update'), false, 'knowledge: nobody changes chunks directly');
select is((select prosecdef from pg_proc where oid = 'public.helm_search(uuid, text, integer)'::regprocedure), false,
  'knowledge › the search runs as the signed-in person (security invoker), so the row rules apply');

-- =====================================================================
-- knowledge › the admin adds documents; only admins
-- =====================================================================
:login('parent_a1');
select throws_ok($$ select public.helm_doc_save(tests.uid('school_a'), null, 'Handbook', 'handbook', 'Phones stay off.') $$, 'PT403', 'not_allowed',
  'knowledge › save: a parent cannot add a document');
:login('teacher_a1');
select throws_ok($$ select public.helm_doc_save(tests.uid('school_a'), null, 'Handbook', 'handbook', 'Phones stay off.') $$, 'PT403', 'not_allowed',
  'knowledge: nor can a teacher');
:login('admin_a', 'aal1');
select throws_ok($$ select public.helm_doc_save(tests.uid('school_a'), null, 'Handbook', 'handbook', 'Phones stay off.') $$, 'PT403', 'not_allowed',
  'knowledge: an admin without the authenticator code cannot');
:login('admin_a');
select throws_ok($$ select public.helm_doc_save(tests.uid('school_b'), null, 'Handbook', 'handbook', 'Phones stay off.') $$, 'PT403', 'not_allowed',
  'knowledge: an admin cannot add to another school');
select throws_ok($$ select public.helm_doc_save(tests.uid('school_a'), null, 'Handbook', 'recipes', 'Phones stay off.') $$, 'PT400', 'invalid_input',
  'knowledge: the kind must be one of the listed kinds');
select throws_ok($$ select public.helm_doc_save(tests.uid('school_a'), null, 'Handbook', 'handbook', '   ') $$, 'PT400', 'invalid_input',
  'knowledge: an empty document is refused');
select throws_ok($$ select public.helm_doc_save(tests.uid('school_a'), null, 'Handbook', 'handbook', repeat('a', 60001)) $$, 'PT400', 'invalid_input',
  'knowledge: over 60,000 characters is refused');

select is((public.helm_doc_save(tests.uid('school_a'), null, 'Student Handbook', 'handbook',
  E'[Page 1]\n# Welcome\nWelcome to School A.\n\n[Page 4]\n# Phones\nPhones stay switched off and in bags during lessons.\n\n[Page 5]\n# Uniform\nBlack school shoes every day.') ->> 'chunks')::int,
  3, 'knowledge › chunks: one chunk per page and heading');
select is((public.helm_doc_save(tests.uid('school_a'), null, 'Fee list', 'fees', E'# Fees\nThe auxiliary fee is J$12,000, due 2 October.') ->> 'chunks')::int, 1,
  'knowledge: a second document');
select is((select string_agg(coalesce(c.page::text, '-') || ':' || coalesce(c.heading, ''), ',' order by c.seq) from public.helm_chunks c
             join public.helm_docs d on d.id = c.doc_id where d.title = 'Student Handbook'), '1:Welcome,4:Phones,5:Uniform',
  'knowledge: each chunk keeps its page and heading (for "From: Student Handbook p.4")');
:postgres
select is((select count(*)::int from public.audit_log where table_name = 'helm_docs' and action = 'create' and actor_user_id = tests.uid('admin_a')), 2,
  'knowledge › audit: each new document is in the audit log');
select ok((select count(*) from public.audit_log where table_name = 'helm_chunks' and actor_user_id = tests.uid('admin_a')) >= 4,
  'knowledge: and so are the chunks made from it');
select is((select vector_dims(embedding) from public.helm_chunks limit 1), 256, 'knowledge › embedding: 256 numbers per chunk (pgvector)');
select ok(abs((select sqrt(sum(x * x)) from unnest((select embedding::real[] from public.helm_chunks where heading = 'Phones')) x) - 1) < 0.001,
  'knowledge: each embedding is normalised to length 1');
select ok((select (private.helm_embed('Phones stay off in lessons') operator(extensions.<=>) private.helm_embed('phone lessons')) <
                  (private.helm_embed('Phones stay off in lessons') operator(extensions.<=>) private.helm_embed('auxiliary fee'))),
  'knowledge: texts that share words are closer than texts that do not');
-- School B has its own document.
:login('admin_b');
select lives_ok($$ select public.helm_doc_save(tests.uid('school_b'), null, 'School B handbook', 'handbook', E'# Phones\nPhones are collected at the gate at School B.') $$,
  'knowledge: school B adds its own');

-- =====================================================================
-- knowledge › the search, as each person (row rules)
-- =====================================================================
:login('parent_a1');
select is((select title || ' p.' || page from public.helm_search(tests.uid('school_a'), 'phone', 4) limit 1), 'Student Handbook p.4',
  'knowledge › search: a parent finds the handbook page about phones');
select is((select matched || '/' || terms from public.helm_search(tests.uid('school_a'), 'auxiliary fee', 4) limit 1), '2/2',
  'knowledge: it says how many of the words matched');
select is((select title from public.helm_search(tests.uid('school_a'), 'auxiliary fee', 4) limit 1), 'Fee list', 'knowledge: the fee list for a fee question');
select is_empty($$ select 1 from public.helm_search(tests.uid('school_a'), 'canteen menu', 4) $$, 'knowledge: nothing found for something not in the documents');
select is_empty($$ select 1 from public.helm_search(tests.uid('school_b'), 'phone', 4) $$, 'knowledge › RLS: a parent at school A finds nothing of school B''s, even by asking');
select is((select count(*)::int from public.helm_docs), 2, 'knowledge: a parent reads only their own school''s documents');
select is((select count(*)::int from public.helm_chunks where school_id = tests.uid('school_b')), 0, 'knowledge: and none of school B''s chunks');
:login('student_a1');
select is((select count(*)::int from public.helm_search(tests.uid('school_a'), 'uniform shoes', 4)), 1, 'knowledge: a student at the school can search it');
:login('teacher_b');
select is((select count(*)::int from public.helm_docs), 1, 'knowledge: a teacher at school B sees only school B''s document');
select is_empty($$ select 1 from public.helm_search(tests.uid('school_a'), 'phone', 4) $$, 'knowledge: and finds nothing at school A');
:anon
select throws_ok($$ select * from public.helm_search(tests.uid('school_a'), 'phone', 4) $$, '42501', null, 'knowledge: signed out cannot search at all');

-- =====================================================================
-- knowledge › change and remove
-- =====================================================================
:login('admin_a');
select is((public.helm_doc_save(tests.uid('school_a'), (select id from public.helm_docs where title = 'Fee list'), 'Fee list', 'fees',
  E'# Fees\nThe auxiliary fee is J$13,000.') ->> 'chunks')::int, 1, 'knowledge › change: the chunks are rebuilt');
select is((select content from public.helm_chunks c join public.helm_docs d on d.id = c.doc_id where d.title = 'Fee list'), 'The auxiliary fee is J$13,000.',
  'knowledge: the new text is what Helm AI finds');
select is(jsonb_array_length(public.helm_docs_list(tests.uid('school_a'))), 2, 'knowledge: the admin''s list');
:login('admin_b');
select throws_ok($$ select public.helm_doc_remove((select id from public.helm_docs where title = 'Fee list')) $$, 'PT403', 'not_allowed',
  'knowledge › remove: another school''s admin cannot remove it');
:login('admin_a');
select lives_ok($$ select public.helm_doc_remove((select id from public.helm_docs where title = 'Fee list')) $$, 'knowledge: the admin removes it');
:login('parent_a1');
select is_empty($$ select 1 from public.helm_search(tests.uid('school_a'), 'auxiliary fee', 4) $$, 'knowledge: a removed document is never searched');
select is((select count(*)::int from public.helm_docs), 1, 'knowledge: nor read');

select * from finish();
rollback;
