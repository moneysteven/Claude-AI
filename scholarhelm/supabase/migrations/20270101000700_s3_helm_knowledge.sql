-- ScholarHelm JA - Helm AI, Part 2: School knowledge (owner's all-in-one prompt, Stage 3; Friday 1 January 2027).
-- docs/CHANGES-2027-01-01-stage3-helm-ai.md.
--
-- Admins paste (or load from a text file) the handbook, term calendar, fee list, uniform and booklist,
-- bus rules, exam information and policies. Each document is cut into short chunks, and each chunk
-- is stored with a full-text index and a pgvector embedding, one set per school. The row rules let a
-- school's own members read its documents and nobody else. Helm AI answers only from the chunks this
-- search returns (plus the person's own data), with a source chip such as "From: Student Handbook p.4".
--
-- The embedding (private.helm_embed) is a local, free one: each word's stem is hashed into one of
-- 256 slots and the vector is normalised (the "hashing trick"). It needs no AI provider and no key,
-- so demo mode works for free. It finds documents that share words with the question; it does not
-- understand meaning the way a provider's embedding model would. The search mixes it with Postgres
-- full-text ranking. A provider embedding can replace private.helm_embed later behind the same
-- public.helm_search, without changing the app or the Edge Function.
--
-- What lives here:
--   public.helm_docs         the documents (one school each), soft-deleted.
--   public.helm_chunks       the chunks: page, heading, text, full-text vector and embedding.
--   private.helm_embed       the local hashed embedding (256 numbers).
--   private.helm_index_doc   cuts a document into chunks (pages "[Page 4]", headings "# ...").
--   public.helm_doc_save     an admin adds or changes a document (checked, rate-limited, logged).
--   public.helm_doc_remove   an admin removes one.
--   public.helm_docs_list    the admin's list of documents.
--   public.helm_search       the best chunks for a question, as the signed-in person (row rules apply).

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------
-- 1. The documents and their chunks.
-- ---------------------------------------------------------------------
create table public.helm_docs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  title text not null check (char_length(title) between 1 and 120),
  kind text not null check (kind in ('handbook', 'calendar', 'fees', 'uniform_booklist', 'bus_rules', 'exams', 'policy', 'safeguarding', 'other')),
  body text not null check (char_length(body) between 1 and 60000),
  chunks integer not null default 0 check (chunks >= 0),
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index helm_docs_school on public.helm_docs (school_id) where deleted_at is null;
create index helm_docs_created_by on public.helm_docs (created_by);
create index helm_docs_updated_by on public.helm_docs (updated_by);
alter table public.helm_docs enable row level security;
grant select on public.helm_docs to authenticated;
-- A school's own parents, students, teachers and admins read its documents; nobody else.
create policy helm_docs_read on public.helm_docs for select to authenticated
  using (deleted_at is null
         and (rls.has_role(school_id, '{parent,student,teacher,school_admin}') or rls.guardian_at_school(school_id)));
create trigger zz_audit after insert or update or delete on public.helm_docs
  for each row execute function private.write_audit();

create table public.helm_chunks (
  id uuid primary key default gen_random_uuid(),
  doc_id uuid not null references public.helm_docs(id) on delete cascade,
  school_id uuid not null references public.schools(id),
  seq integer not null check (seq >= 0),
  page integer check (page is null or page between 1 and 9999),
  heading text check (heading is null or char_length(heading) <= 120),
  content text not null check (char_length(content) between 1 and 2000),
  tsv tsvector generated always as (to_tsvector('english'::regconfig, coalesce(heading, '') || ' ' || content)) stored,
  embedding extensions.vector(256) not null
);
create index helm_chunks_doc on public.helm_chunks (doc_id, seq);
create index helm_chunks_school on public.helm_chunks (school_id);
create index helm_chunks_tsv on public.helm_chunks using gin (tsv);
create index helm_chunks_embedding on public.helm_chunks using hnsw (embedding extensions.vector_cosine_ops);
alter table public.helm_chunks enable row level security;
grant select on public.helm_chunks to authenticated;
create policy helm_chunks_read on public.helm_chunks for select to authenticated
  using ((rls.has_role(school_id, '{parent,student,teacher,school_admin}') or rls.guardian_at_school(school_id))
         and exists (select 1 from public.helm_docs d where d.id = doc_id and d.deleted_at is null));
-- Chunks are rebuilt from the document on every save. They keep the audit trigger like every
-- other table (database test 20), so a change to what Helm AI can quote is always on record.
create trigger zz_audit after insert or update or delete on public.helm_chunks
  for each row execute function private.write_audit();

-- ---------------------------------------------------------------------
-- 2. The local embedding: word stems hashed into 256 slots, normalised to length 1.
-- ---------------------------------------------------------------------
create function private.helm_embed(p_text text)
returns extensions.vector language sql immutable parallel safe set search_path = ''
as $$
  with l as (
    select abs(hashtext(u.lexeme)) % 256 as b, 1 + ln(coalesce(array_length(u.positions, 1), 1)) as w
      from unnest(to_tsvector('english'::regconfig, coalesce(p_text, ''))) u
  ), s as (select l.b, sum(l.w) as w from l group by l.b),
  n as (select sqrt(sum(s.w * s.w)) as n from s)
  select (select array_agg(coalesce((select s.w / nullif(n.n, 0) from s where s.b = g.i), 0)::real order by g.i)
            from generate_series(0, 255) g(i), n)::extensions.vector(256)
$$;
revoke all on function private.helm_embed(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Cutting a document into chunks. A line "[Page 4]" (or "Page 4" on its own) starts page 4;
--    a line "# Heading" starts a new section; paragraphs (blank-line separated) are joined into
--    chunks of about 700 characters, never across a page or a heading.
-- ---------------------------------------------------------------------
create function private.helm_index_doc(p_doc uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_doc public.helm_docs; v_line text; v_page int; v_head text; v_buf text := ''; v_seq int := 0; v_m text[];
  v_para text := '';
begin
  select * into v_doc from public.helm_docs where id = p_doc;
  if not found then return 0; end if;
  delete from public.helm_chunks where doc_id = p_doc;
  if v_doc.deleted_at is not null then
    update public.helm_docs set chunks = 0 where id = p_doc;
    return 0;
  end if;
  for v_line in select x from regexp_split_to_table(replace(v_doc.body, E'\r', '') || E'\n\n', E'\n') x loop
    v_m := regexp_match(v_line, '^\s*\[?\s*page\s+(\d{1,4})\s*\]?\s*$', 'i');
    if v_m is not null or v_line ~ '^\s*#{1,6}\s+\S' or btrim(v_line) = '' then
      -- The paragraph so far ends here.
      if btrim(v_para) <> '' then
        if char_length(v_buf) > 0 and char_length(v_buf) + char_length(v_para) > 700 then
          insert into public.helm_chunks (doc_id, school_id, seq, page, heading, content, embedding)
          values (p_doc, v_doc.school_id, v_seq, v_page, v_head, left(v_buf, 2000), private.helm_embed(coalesce(v_head, '') || ' ' || v_buf));
          v_seq := v_seq + 1; v_buf := '';
        end if;
        v_buf := btrim(v_buf || E'\n' || btrim(v_para), E' \n');
        v_para := '';
      end if;
      if v_m is not null or v_line ~ '^\s*#{1,6}\s+\S' then
        -- A page or a heading closes the chunk.
        if btrim(v_buf) <> '' then
          insert into public.helm_chunks (doc_id, school_id, seq, page, heading, content, embedding)
          values (p_doc, v_doc.school_id, v_seq, v_page, v_head, left(v_buf, 2000), private.helm_embed(coalesce(v_head, '') || ' ' || v_buf));
          v_seq := v_seq + 1; v_buf := '';
        end if;
        if v_m is not null then v_page := v_m[1]::int; v_head := null;
        else v_head := left(btrim(regexp_replace(v_line, '^\s*#{1,6}\s+', '')), 120); end if;
      end if;
    else
      v_para := v_para || ' ' || btrim(v_line);
    end if;
  end loop;
  if btrim(v_buf) <> '' then
    insert into public.helm_chunks (doc_id, school_id, seq, page, heading, content, embedding)
    values (p_doc, v_doc.school_id, v_seq, v_page, v_head, left(v_buf, 2000), private.helm_embed(coalesce(v_head, '') || ' ' || v_buf));
    v_seq := v_seq + 1;
  end if;
  update public.helm_docs set chunks = v_seq where id = p_doc;
  return v_seq;
end;
$$;
revoke all on function private.helm_index_doc(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. The admin's functions. Each checks the admin (signed in with the authenticator code) of that
--    school; each is volatile, so the 120-a-minute change limit counts it; every row change is in
--    the audit log through the tables' triggers.
-- ---------------------------------------------------------------------
create function public.helm_doc_save(p_school uuid, p_doc uuid, p_title text, p_kind text, p_body text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid; v_title text; v_body text; v_n int;
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  v_title := private.clean_text(p_title, 'title', 1, 120);
  -- Control characters out (a pasted document can carry them); line breaks kept.
  v_body := btrim(regexp_replace(coalesce(p_body, ''), '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]', '', 'g'));
  if char_length(v_body) < 1 or char_length(v_body) > 60000 then
    perform private.fail('invalid_input', 'A document can be up to 60,000 characters.');
  end if;
  if p_kind is null or p_kind not in ('handbook', 'calendar', 'fees', 'uniform_booklist', 'bus_rules', 'exams', 'policy', 'safeguarding', 'other') then
    perform private.fail('invalid_input', 'Choose what kind of document this is.');
  end if;
  if (select count(*) from public.helm_docs where school_id = p_school and deleted_at is null) >= 50 and p_doc is null then
    perform private.fail('invalid_input', 'A school can keep up to 50 documents. Remove one first.');
  end if;
  if p_doc is null then
    insert into public.helm_docs (school_id, title, kind, body, created_by, updated_by)
    values (p_school, v_title, p_kind, v_body, v_uid, v_uid) returning id into v_id;
  else
    update public.helm_docs set title = v_title, kind = p_kind, body = v_body, updated_by = v_uid, updated_at = now()
     where id = p_doc and school_id = p_school and deleted_at is null returning id into v_id;
    if v_id is null then perform private.fail('not_found'); end if;
  end if;
  v_n := private.helm_index_doc(v_id);
  return jsonb_build_object('id', v_id, 'title', v_title, 'kind', p_kind, 'chunks', v_n);
end;
$$;
revoke all on function public.helm_doc_save(uuid, uuid, text, text, text) from public, anon;
grant execute on function public.helm_doc_save(uuid, uuid, text, text, text) to authenticated;

create function public.helm_doc_remove(p_doc uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  select school_id into v_school from public.helm_docs where id = p_doc and deleted_at is null;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  update public.helm_docs set deleted_at = now(), updated_by = v_uid, updated_at = now() where id = p_doc;
  perform private.helm_index_doc(p_doc);
end;
$$;
revoke all on function public.helm_doc_remove(uuid) from public, anon;
grant execute on function public.helm_doc_remove(uuid) to authenticated;

-- The admin's list: titles and sizes, not the text (the text is read on its own when opened).
create function public.helm_docs_list(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'kind', d.kind, 'chunks', d.chunks,
                                                       'characters', char_length(d.body), 'updated_at', d.updated_at) order by d.kind, d.title)
                     from public.helm_docs d where d.school_id = p_school and d.deleted_at is null), '[]'::jsonb);
end;
$$;
revoke all on function public.helm_docs_list(uuid) from public, anon;
grant execute on function public.helm_docs_list(uuid) to authenticated;

-- The question's embedding, for the search below. The same local embedding as the chunks; it reads
-- nothing, so it is safe to call as anyone signed in.
create function public.helm_query_vector(p_text text)
returns extensions.vector language sql immutable parallel safe security definer set search_path = ''
as $$ select private.helm_embed(left(coalesce(p_text, ''), 500)) $$;
revoke all on function public.helm_query_vector(text) from public, anon;
grant execute on function public.helm_query_vector(text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. The search. It runs as the signed-in person (security invoker), so the row rules above decide
--    which chunks it can see: a school only ever sees its own documents. A chunk is found when it
--    shares a word stem with the question. The Edge Function decides whether the best chunk is good
--    enough to answer from (matched and terms are returned for that).
-- ---------------------------------------------------------------------
create function public.helm_search(p_school uuid, p_query text, p_limit integer default 4)
returns table (chunk_id uuid, doc_id uuid, title text, kind text, page integer, heading text, content text, score real, matched integer, terms integer)
language sql stable security invoker set search_path = ''
as $$
  with q as (
    select left(coalesce(p_query, ''), 500) as text,
           (select array_agg(distinct u.lexeme) from unnest(to_tsvector('english'::regconfig, left(coalesce(p_query, ''), 500))) u) as lex
  ), qq as (
    select q.lex, to_tsquery('english'::regconfig, (select string_agg(quote_literal(l), ' | ') from unnest(q.lex) l)) as tsq,
           public.helm_query_vector(q.text) as vec
      from q
     where q.lex is not null
  ), hit as (
    select c.id, c.doc_id, d.title, d.kind, c.page, c.heading, c.content, c.seq,
           cardinality(array(select unnest(tsvector_to_array(c.tsv)) intersect select unnest(qq.lex)))::int as matched,
           cardinality(qq.lex)::int as terms,
           ts_rank_cd(c.tsv, qq.tsq, 32) as rank,
           greatest(0, 1 - (c.embedding operator(extensions.<=>) qq.vec)) as cos
      from qq, public.helm_chunks c join public.helm_docs d on d.id = c.doc_id and d.deleted_at is null
     where c.school_id = p_school and c.tsv @@ qq.tsq
  )
  -- Ranked mostly by how many of the question's words the chunk has, then by full-text rank and the
  -- embedding's cosine similarity.
  select h.id, h.doc_id, h.title, h.kind, h.page, h.heading, h.content,
         (0.6 * h.matched / greatest(h.terms, 1) + 0.2 * h.rank + 0.2 * h.cos)::real as score, h.matched, h.terms
    from hit h
   order by score desc, h.seq
   limit least(greatest(coalesce(p_limit, 4), 1), 8)
$$;

revoke all on function public.helm_search(uuid, text, integer) from public, anon;
grant execute on function public.helm_search(uuid, text, integer) to authenticated;
