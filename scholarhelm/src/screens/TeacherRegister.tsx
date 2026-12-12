/**
 * 05 Teacher Register (mockup 05). Opens straight on the current class.
 * P / L / A per student, "Mark All Present", live counts, one "Save Register".
 * The caption says "will be told": true for push and email, the only channels
 * on. SMS is off, so the app never says "texted".
 */
import { useMemo, useState } from 'preact/hooks';
import { Avatar, RegisterControl, type Mark } from '../components/ui';
import { Icon } from '../components/Icon';
import { Screen, Sheet, TEACHER_TABS, TabBar } from '../components/layout';
import { registerCounts, registerView } from '../lib/views';
import { haptic } from '../lib/haptics';
import { addLog } from '../lib/store';
import { DEMO_NOTHING_SENT, notify } from '../lib/notify';

export function TeacherRegister() {
  const [classId, setClassId] = useState('form-10b');
  const v = registerView(undefined, classId);
  const [marks, setMarks] = useState<Record<string, Mark>>(() => Object.fromEntries(v.rows.map((r) => [r.id, r.mark])));
  const [classSheet, setClassSheet] = useState(false);
  const counts = useMemo(() => registerCounts(Object.values(marks)), [marks]);

  const choose = (id: string) => {
    setClassSheet(false);
    if (id === classId) return;
    const next = registerView(undefined, id);
    setClassId(id);
    setMarks(Object.fromEntries(next.rows.map((r) => [r.id, r.mark])));
  };

  const save = () => {
    haptic('success');
    addLog({ kind: 'register', title: `${v.title} register saved`, sub: `${counts.present} present, ${counts.late} late, ${counts.absent} absent` });
    notify(counts.told === 0 ? counts.toast : `${counts.toast} ${DEMO_NOTHING_SENT}`);
  };

  return (
    <>
      <Screen footer>
        <header class="sh-register__head">
          <p class="t-eyebrow">{v.eyebrow}</p>
          <div class="sh-register__title-row">
            <h1 class="t-display">{v.title}</h1>
            <button type="button" class="sh-btn sh-btn--secondary sh-btn--pill sh-class-pill" aria-haspopup="dialog" aria-label={`Class ${v.classLabel}. Change class`} onClick={() => setClassSheet(true)}>
              <span class="t-body">{v.classLabel}</span>
              <Icon name="expand" size="row" class="c-ink-2" />
            </button>
          </div>
        </header>

        <div class="sh-register__counts" aria-live="polite">
          <p class="t-sub">
            <span class="sh-count">
              <strong class="c-ink">{counts.present}</strong> present
            </span>
            <span class="sh-count">
              <strong class="c-warn">{counts.late}</strong> late
            </span>
            <span class="sh-count">
              <strong class="c-danger">{counts.absent}</strong> absent
            </span>
          </p>
          <button
            type="button"
            class="sh-btn sh-btn--text sh-hit sh-mark-all"
            onClick={() => {
              haptic('light');
              setMarks(Object.fromEntries(Object.keys(marks).map((k) => [k, 'P' as Mark])));
            }}
          >
            <span>Mark All Present</span>
          </button>
        </div>

        <div class="sh-list sh-list--people sh-register" role="list" aria-label={`${v.title} register`}>
          {v.rows.map((r) => (
            <div class="sh-row sh-row--people sh-register__row" role="listitem">
              <Avatar initials={r.initials} small />
              <span class="sh-row__main sh-row__title">{r.name}</span>
              <RegisterControl name={r.name} value={marks[r.id]!} onChange={(m) => setMarks({ ...marks, [r.id]: m })} />
            </div>
          ))}
        </div>

        {v.note && <p class="t-cap c-ink-2 sh-section-tight">{v.note}</p>}

        <div class="sh-sticky-footer">
          <button type="button" class="sh-btn sh-btn--primary sh-btn--block" onClick={save}>
            <span>Save Register</span>
          </button>
          <p class="t-cap c-ink-2 sh-register__caption">{counts.caption}</p>
        </div>
      </Screen>
      <TabBar tabs={TEACHER_TABS} selected="register" />
      <Sheet open={classSheet} onClose={() => setClassSheet(false)} title="Choose a class">
        <ul class="sh-list sh-list--flat">
          {v.classes.map((c) => (
            <li>
              <button type="button" class="sh-row" onClick={() => choose(c.id)} aria-current={c.label === v.classLabel ? 'true' : undefined}>
                <span class="sh-row__main">
                  <span class="sh-row__title t-strong">{c.label}</span>
                  <span class="sh-row__sub">{c.sub}</span>
                </span>
                {c.label === v.classLabel && <Icon name="done" size="button" class="c-accent" />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
