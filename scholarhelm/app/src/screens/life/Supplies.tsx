// Stage 2, Checkpoint 3 (Friday 1 January 2027): the Uniform and booklist checklist, per grade.
// The school admin keeps the list for each grade; a parent (or the student) ticks what they already
// have for each child, and only their family sees the ticks. The demo list is sample items only: a real
// school's list is "[Owner to fill in: ...]"; this app never makes one up.
import { useEffect, useState, type FormEvent } from 'react';
import { Backpack, BookOpen, Pencil, PencilRuler, Plus, Shirt, Trash2 } from 'lucide-react';
import { Alert, Button, Dialog, EmptyState, ErrorState, Group, HowItWorks, Loadable, PageHeader, Segmented, Skeleton, StatPill, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { friendlyError, supabase } from '../../lib/supabase';
import { t } from '../../lib/i18n';
import { KidChips, kidName, useFamilyKids, useKid, type FamilyKid } from './familyKids';

export type Kind = 'uniform' | 'book' | 'stationery';
interface Item { id: string; kind: Kind; item: string; detail: string | null; sort: number }
const KINDS: Kind[] = ['uniform', 'book', 'stationery'];
const KIND_ICON = { uniform: Shirt, book: BookOpen, stationery: PencilRuler } as const;
const kindTitle = (k: Kind) => t(`sup.kind.${k}`);

function useItems(school: string | null, grade: number | null, tick: number) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!school || !grade) return;
    let live = true;
    setItems(null);
    void supabase.from('supply_items').select('id, kind, item, detail, sort').eq('school_id', school).eq('grade_level', grade)
      .order('sort').order('item').then(({ data, error: e }) => {
        if (!live) return;
        if (e) setError(friendlyError(e));
        else setItems((data as Item[]) ?? []);
      });
    return () => { live = false; };
  }, [school, grade, tick]);
  return { items, error };
}

export default function Supplies() {
  const { active } = useAuth();
  return active?.role === 'school_admin' ? <AdminSupplies school={active.school?.id ?? null} /> : <FamilySupplies />;
}

function FamilySupplies() {
  const kids = useFamilyKids();
  const kid = useKid(kids.data);
  return (
    <>
      <PageHeader title={t('sup.title')} subtitle={t('sup.subtitle')} />
      <Loadable state={kids}>
        {(list) => list.length === 0 ? <EmptyState icon={Backpack} title={t('sup.noChildren')} /> : (
          <div className="space-y-4">
            <KidChips kids={list} selected={kid?.id ?? null} />
            {kid && <KidList key={kid.id} kid={kid} />}
          </div>
        )}
      </Loadable>
    </>
  );
}

function KidList({ kid }: { kid: FamilyKid }) {
  const [tick, setTick] = useState(0);
  const { items, error } = useItems(kid.school_id, kid.grade_level, tick);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    void supabase.from('supply_ticks').select('item_id').eq('student_id', kid.id)
      .then(({ data }) => setDone(new Set(((data ?? []) as { item_id: string }[]).map((r) => r.item_id))));
  }, [kid.id, tick]);
  async function toggle(it: Item, on: boolean) {
    setProblem(null);
    setDone((d) => { const n = new Set(d); if (on) n.add(it.id); else n.delete(it.id); return n; });
    const { error: e } = await supabase.rpc('set_supply_tick', { p_item: it.id, p_student: kid.id, p_on: on });
    if (e) { setProblem(friendlyError(e)); setTick((n) => n + 1); }
  }
  if (!kid.grade_level) return <EmptyState icon={Backpack} title={t('sup.noClass', { name: kidName(kid) })} />;
  if (error) return <ErrorState message={error} onRetry={() => setTick((n) => n + 1)} />;
  if (!items) return <Skeleton lines={6} />;
  if (items.length === 0) return <EmptyState icon={Backpack} title={t('sup.noList', { grade: kid.grade_level })} />;
  const have = items.filter((i) => done.has(i.id)).length;
  return (
    <>
      <p className="sh-stat-pills" data-supply-summary="">
        <StatPill label={`${t('sup.grade')}:`} value={String(kid.grade_level)} />
        <StatPill label={`${t('sup.ready')}:`} value={t('sup.readyOf', { n: have, m: items.length })} testid="supply-ready" />
      </p>
      {KINDS.map((k) => {
        const rows = items.filter((i) => i.kind === k);
        if (rows.length === 0) return null;
        const Icon = KIND_ICON[k];
        return (
          <Group key={k} title={kindTitle(k)} count={`${rows.filter((r) => done.has(r.id)).length}/${rows.length}`} testid={`supply-${k}`}>
            <ul className="sh-rows">
              {rows.map((it) => (
                <li key={it.id}>
                  <label className="sh-row sh-check-row" data-supply-item={it.item}>
                    <span className="sh-icon-badge" data-tone="brand" aria-hidden="true"><Icon className="size-[18px]" strokeWidth={1.9} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="sh-row-title block">{it.item}</span>
                      {it.detail && <span className="sh-row-detail block text-meta text-ink-600">{it.detail}</span>}
                    </span>
                    <input type="checkbox" checked={done.has(it.id)} onChange={(e) => void toggle(it, e.currentTarget.checked)} />
                  </label>
                </li>
              ))}
            </ul>
          </Group>
        );
      })}
      {problem && <Alert tone="error" title={t('kids.notDone')}>{problem}</Alert>}
      <HowItWorks id="supplies-how">
        <p>{t('sup.how1')}</p>
        <p className="mt-2">{t('sup.how2')}</p>
      </HowItWorks>
    </>
  );
}

function AdminSupplies({ school }: { school: string | null }) {
  return (
    <>
      <PageHeader title={t('sup.title')} subtitle={t('sup.adminSubtitle')} />
      <div className="space-y-4">
        <SupplyEditor school={school} kinds={KINDS} />
        <HowItWorks id="supplies-admin-how"><p>{t('sup.adminHow')}</p></HowItWorks>
      </div>
    </>
  );
}

/**
 * The admin's list for one grade: add, edit and remove (owner, Friday 1 January 2027: the school admin adds
 * and edits all of it). Used on Uniform and booklist (every kind) and in School setup (Uniform: uniform
 * items; Booklist: books and stationery). While the list is empty the placeholder shows what is still to come.
 */
export function SupplyEditor({ school, kinds, placeholder, testid = 'supply-admin-list' }:
  { school: string | null; kinds: Kind[]; placeholder?: string; testid?: string }) {
  const [grade, setGrade] = useState(7);
  const [tick, setTick] = useState(0);
  const { items: all, error } = useItems(school, grade, tick);
  const items = all?.filter((i) => kinds.includes(i.kind)) ?? null;
  const [kind, setKind] = useState<Kind>(kinds[0] ?? 'uniform');
  const [item, setItem] = useState('');
  const [detail, setDetail] = useState('');
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [editing, setEditing] = useState<Item | null>(null);
  const [eKind, setEKind] = useState<Kind>(kinds[0] ?? 'uniform');
  const [eItem, setEItem] = useState('');
  const [eDetail, setEDetail] = useState('');
  const [busy, setBusy] = useState(false);
  async function add(e: FormEvent) {
    e.preventDefault();
    if (!school || item.trim().length < 2) { setNote({ ok: false, text: t('sup.itemNeeded') }); return; }
    const { error: err } = await supabase.rpc('add_supply_item', {
      p_school: school, p_grade: grade, p_kind: kind, p_item: item.trim(), p_detail: detail.trim() || null,
    });
    if (err) setNote({ ok: false, text: friendlyError(err) });
    else { setNote({ ok: true, text: t('sup.added', { item: item.trim() }) }); setItem(''); setDetail(''); setTick((n) => n + 1); }
  }
  async function remove(it: Item) {
    const { error: err } = await supabase.rpc('remove_supply_item', { p_item: it.id });
    setNote(err ? { ok: false, text: friendlyError(err) } : { ok: true, text: t('sup.removed', { item: it.item }) });
    setTick((n) => n + 1);
  }
  function startEdit(it: Item) {
    setEditing(it); setEKind(it.kind); setEItem(it.item); setEDetail(it.detail ?? '');
  }
  async function save() {
    if (!editing) return;
    if (eItem.trim().length < 2) { setNote({ ok: false, text: t('sup.itemNeeded') }); return; }
    setBusy(true);
    const { error: err } = await supabase.rpc('edit_supply_item', { p_item: editing.id, p_kind: eKind, p_item_name: eItem.trim(), p_detail: eDetail.trim() || null });
    setBusy(false);
    setEditing(null);
    setNote(err ? { ok: false, text: friendlyError(err) } : { ok: true, text: t('schoolSetup.saved', { item: eItem.trim() }) });
    setTick((n) => n + 1);
  }
  return (
    <div className="space-y-4" data-supply-editor={kinds.join(' ')}>
      <label className="block max-w-xs">
        <span className="mb-1 block text-caption font-semibold text-ink-600">{t('sup.grade')}</span>
        <select className="min-h-11 w-full rounded-field border border-line bg-white px-3" value={grade} onChange={(e) => setGrade(Number(e.currentTarget.value))} data-supply-grade="">
          {Array.from({ length: 13 }, (_, i) => i + 1).map((g) => <option key={g} value={g}>{t('sup.gradeN', { n: g })}</option>)}
        </select>
      </label>
      {error ? <ErrorState message={error} onRetry={() => setTick((n) => n + 1)} /> : !items ? <Skeleton lines={5} /> : (
        <Group title={t('sup.listFor', { n: grade })} count={items.length} testid={testid}>
          {items.length === 0 ? (
            <div className="py-3 text-ink-600">
              <p>{t('sup.noList', { grade })}</p>
              {placeholder && <p className="mt-1 text-caption" data-owner-placeholder="">{placeholder}</p>}
            </div>
          ) : (
            <ul className="sh-rows">
              {items.map((it) => {
                const Icon = KIND_ICON[it.kind];
                return (
                  <li key={it.id} className="sh-row" data-admin-supply={it.item}>
                    <span className="sh-icon-badge" data-tone="brand" aria-hidden="true"><Icon className="size-[18px]" strokeWidth={1.9} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="sh-row-title block">{it.item}</span>
                      <span className="sh-row-detail block text-meta text-ink-600">{[kindTitle(it.kind), it.detail].filter(Boolean).join(' · ')}</span>
                    </span>
                    <Button variant="ghost" icon={Pencil} onClick={() => startEdit(it)} aria-label={t('schoolSetup.editLabel', { item: it.item })}>{t('schoolSetup.edit')}</Button>
                    <Button variant="ghost" icon={Trash2} onClick={() => void remove(it)} aria-label={t('sup.removeLabel', { item: it.item })}>{t('meet.remove')}</Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Group>
      )}
      {placeholder && items && items.length > 0 && items.some((i) => /\(DEMO\)|Sample/.test(`${i.item} ${i.detail ?? ''}`)) && (
        <p className="text-caption text-ink-600" data-owner-placeholder="">{t('schoolSetup.sampleNote')} {placeholder}</p>
      )}
      <Group title={t('sup.addTitle')} testid="supply-add">
        <form className="space-y-3 py-3" onSubmit={(e) => void add(e)}>
          {kinds.length > 1 && (
            <Segmented label={t('sup.kindLabel')} name={`supply-kind-${kinds.join('-')}`} value={kind} onChange={(v) => setKind(v)}
              options={kinds.map((k) => ({ value: k, text: kindTitle(k) }))} />
          )}
          <TextField label={t('sup.item')} value={item} maxLength={120} onChange={(e) => setItem(e.currentTarget.value)} />
          <TextField label={t('sup.detail')} value={detail} maxLength={200} onChange={(e) => setDetail(e.currentTarget.value)} />
          <Button type="submit" icon={Plus}>{t('sup.add')}</Button>
        </form>
      </Group>
      {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('kids.done') : t('kids.notDone')}>{note.text}</Alert>}
      <Dialog open={editing !== null} title={t('schoolSetup.editTitle')} onClose={() => setEditing(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>{t('schoolSetup.cancel')}</Button>
            <Button busy={busy} onClick={() => void save()} data-save-supply="">{t('schoolSetup.save')}</Button>
          </>
        }>
        <div className="space-y-3">
          {kinds.length > 1 && (
            <Segmented label={t('sup.kindLabel')} name={`supply-edit-kind-${kinds.join('-')}`} value={eKind} onChange={(v) => setEKind(v)}
              options={kinds.map((k) => ({ value: k, text: kindTitle(k) }))} />
          )}
          <TextField label={t('schoolSetup.itemName')} value={eItem} maxLength={120} onChange={(e) => setEItem(e.currentTarget.value)} data-edit-item="" />
          <TextField label={t('schoolSetup.itemDetail')} value={eDetail} maxLength={200} onChange={(e) => setEDetail(e.currentTarget.value)} />
        </div>
      </Dialog>
    </div>
  );
}
