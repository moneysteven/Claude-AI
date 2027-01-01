// Stage 3, Part 2 (Helm AI, Friday 1 January 2027): the school's own documents, for everyone at the
// school. A Helm AI source chip ("From: Student Handbook (DEMO) p.4") opens the document here at that
// page (/school-info?doc=<id>#p4). Read with the person's own sign-in: the row rules show a school's
// documents only to that school's own people. Two requests at most (the list, then the one document).
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { BookOpen, ChevronLeft, FileText } from 'lucide-react';
import { EmptyState, ErrorState, Group, PageHeader, Skeleton } from '../design';
import { useAuth } from '../auth/AuthProvider';
import { formatDay } from '../lib/format';
import { t } from '../lib/i18n';
import { friendlyError, supabase } from '../lib/supabase';
import type { StringKey } from '../lib/i18n';

const kindWord = (k: string) => t(`s3.kind.${k}` as StringKey);

interface DocRow { id: string; title: string; kind: string; updated_at: string }
interface Doc extends DocRow { body: string }

/** The document cut into pages and blocks: "[Page 4]" starts page 4, "# Heading" a heading. */
export function docBlocks(body: string): { page: number | null; blocks: { h?: string; p?: string }[] }[] {
  const pages: { page: number | null; blocks: { h?: string; p?: string }[] }[] = [{ page: null, blocks: [] }];
  let para: string[] = [];
  const flush = () => { if (para.length) { pages[pages.length - 1]!.blocks.push({ p: para.join(' ') }); para = []; } };
  for (const raw of body.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    const pg = /^\[?\s*page\s+(\d{1,4})\s*\]?$/i.exec(line);
    if (pg) { flush(); pages.push({ page: Number(pg[1]), blocks: [] }); continue; }
    const h = /^#{1,6}\s+(.+)$/.exec(line);
    if (h) { flush(); pages[pages.length - 1]!.blocks.push({ h: h[1]! }); continue; }
    if (!line) { flush(); continue; }
    para.push(line);
  }
  flush();
  return pages.filter((p) => p.blocks.length);
}

export default function SchoolInfo() {
  const { active } = useAuth();
  const school = active?.school?.id ?? null;
  const location = useLocation();
  const docId = new URLSearchParams(location.search).get('doc');
  const [list, setList] = useState<DocRow[] | null>(null);
  const [doc, setDoc] = useState<Doc | null | 'missing'>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!school) return;
    let live = true;
    setError(null);
    if (docId) {
      setDoc(null);
      void supabase.from('helm_docs').select('id, title, kind, updated_at, body').eq('id', docId).eq('school_id', school).maybeSingle()
        .then(({ data, error: e }) => { if (!live) return; if (e) setError(friendlyError(e)); else setDoc((data as Doc | null) ?? 'missing'); });
    } else {
      setList(null);
      void supabase.from('helm_docs').select('id, title, kind, updated_at').eq('school_id', school).is('deleted_at', null).order('kind').order('title')
        .then(({ data, error: e }) => { if (!live) return; if (e) setError(friendlyError(e)); else setList((data as DocRow[]) ?? []); });
    }
    return () => { live = false; };
  }, [school, docId, tick]);

  // Open at the page the source chip named.
  useEffect(() => {
    if (!doc || doc === 'missing' || !location.hash) return;
    const el = document.getElementById(location.hash.slice(1));
    if (el) { el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true }); }
  }, [doc, location.hash]);

  const pages = useMemo(() => (doc && doc !== 'missing' ? docBlocks(doc.body) : []), [doc]);

  if (docId) {
    return (
      <>
        <Link to="/school-info" className="sh-back-link mb-2 inline-flex min-h-11 items-center gap-1 px-1 font-semibold text-accent" data-page-back="">
          <ChevronLeft aria-hidden="true" className="size-5" />{t('s3.info.back')}
        </Link>
        {error ? <><PageHeader title={t('s3.info.title')} /><ErrorState message={error} onRetry={() => setTick((n) => n + 1)} /></>
          : doc === null ? <><PageHeader title={t('s3.info.title')} /><Skeleton lines={8} /></>
          : doc === 'missing' ? <><PageHeader title={t('s3.info.title')} /><EmptyState icon={FileText} title={t('s3.info.notFound')} /></>
          : (
            <>
              <PageHeader title={doc.title} subtitle={`${kindWord(doc.kind)} · ${formatDay(doc.updated_at.slice(0, 10))}`} />
              <article className="space-y-4" data-school-doc={doc.id}>
                {pages.map((pg, i) => (
                  <section key={i} id={pg.page ? `p${pg.page}` : undefined} tabIndex={pg.page ? -1 : undefined}
                    className="sh-card rounded-card bg-white p-4 shadow-card" data-doc-page={pg.page ?? ''}>
                    {pg.page && <p className="mb-2 text-caption font-semibold uppercase tracking-wide text-ink-600">{t('s3.info.page', { n: pg.page })}</p>}
                    {pg.blocks.map((b, j) => b.h
                      ? <h2 key={j} className="mt-2 text-headline font-semibold first:mt-0">{b.h}</h2>
                      : <p key={j} className="mt-2 sh-readable">{b.p}</p>)}
                  </section>
                ))}
              </article>
            </>
          )}
      </>
    );
  }
  return (
    <>
      <PageHeader title={t('s3.info.title')} subtitle={t('s3.info.subtitle')} />
      {error ? <ErrorState message={error} onRetry={() => setTick((n) => n + 1)} />
        : !list ? <Skeleton lines={6} />
        : list.length === 0 ? <EmptyState icon={BookOpen} title={t('s3.info.empty')} />
        : (
          <Group title={t('s3.kn.list')} count={list.length} testid="school-docs">
            <ul className="sh-rows">
              {list.map((d) => (
                <li key={d.id}>
                  <Link to={`/school-info?doc=${d.id}`} className="sh-row" data-school-doc-link={d.id}>
                    <span className="sh-icon-badge" data-tone="brand" aria-hidden="true"><FileText className="size-[18px]" strokeWidth={1.9} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="sh-row-title block">{d.title}</span>
                      <span className="sh-row-detail block text-meta text-ink-600">{kindWord(d.kind)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Group>
        )}
    </>
  );
}
