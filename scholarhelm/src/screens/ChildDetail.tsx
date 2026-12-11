/**
 * 03 Child detail (mockup 03): back link, name, class line, the two stat cards
 * (Attendance ring; Average line), Subjects (3 shown plus "All 9") and homework.
 */
import { useState } from 'preact/hooks';
import { Chip, Progress } from '../components/ui';
import { Icon } from '../components/Icon';
import { PARENT_TABS, Screen, Sheet, TabBar } from '../components/layout';
import { ChartButton, ChartTable, LineChart, Ring } from '../charts/charts';
import { childDetail } from '../lib/views';
import { useUid } from '../lib/preview';

export function ChildDetail() {
  const v = childDetail();
  const [table, setTable] = useState<null | 'attendance' | 'average'>(null);
  const [all, setAll] = useState(false);
  const uid = useUid('child');
  return (
    <>
      <Screen>
        <a class="sh-back" href="#/s/parent-today">
          <Icon name="back" size="button" />
          <span>{v.back}</span>
        </a>
        <h1 class="t-display sh-detail__name">{v.name}</h1>
        <p class="t-sub sh-detail__line">{v.line}</p>

        <div class="sh-grid-2 sh-section sh-detail__stats">
          <ChartButton onOpen={() => setTable('attendance')}>
            <div class="sh-card sh-stat">
              <p class="t-eyebrow">Attendance</p>
              <div class="sh-stat__value-row">
                <Ring value={v.attendance.percent} label={`Attendance ${v.attendance.percent}%`} />
                <span class="t-title sh-stat__big">{v.attendance.percent}%</span>
              </div>
              <p class="sh-stat__caption t-cap-size">{v.attendance.caption}</p>
            </div>
          </ChartButton>
          <ChartButton onOpen={() => setTable('average')}>
            <div class="sh-card sh-stat">
              <p class="t-eyebrow">Average</p>
              <span class="t-title sh-stat__big">{v.average.value}%</span>
              <LineChart data={v.average.series} label={`Average by test this term, from ${v.average.series[0]!.value}% to ${v.average.value}%`} />
              <p class="sh-stat__caption t-cap-size">{v.average.caption}</p>
            </div>
          </ChartButton>
        </div>

        <section class="sh-card sh-section sh-subjects" aria-labelledby={`${uid}-subjects`}>
          <div class="sh-card__head">
            <h2 class="t-body t-strong" id={`${uid}-subjects`}>
              Subjects
            </h2>
            <button type="button" class="sh-btn sh-btn--text sh-btn--inline sh-hit sh-subjects__all" onClick={() => setAll(true)}>
              <span>{v.subjectsAll}</span>
            </button>
          </div>
          <ul class="sh-subjects__list">
            {v.subjectsShown.map((s) => (
              <li class="sh-subject">
                <div class="sh-subject__row">
                  <span class="sh-row__main">
                    <span class="sh-row__title">{s.name}</span>
                    <span class="sh-row__sub sh-row__sub--cap">{s.teacher}</span>
                  </span>
                  {s.needsAttention && <Chip tone="warn">Needs attention</Chip>}
                  <span class="t-body t-strong sh-subject__mark">{s.mark}%</span>
                </div>
                <Progress value={s.mark} warn={s.needsAttention} label={`${s.name} ${s.mark}%`} />
              </li>
            ))}
          </ul>
        </section>

        <div class="sh-stack sh-section-tight">
          {v.homework.map((h) => (
            <section class="sh-card sh-homework" aria-label={`${h.title}, ${h.sub}, ${h.status}`}>
              <span class="sh-row__main">
                <span class="sh-row__title t-strong">{h.title}</span>
                <span class="sh-row__sub">{h.sub}</span>
              </span>
              <Chip tone={h.tone}>{h.status}</Chip>
            </section>
          ))}
        </div>
      </Screen>
      <TabBar tabs={PARENT_TABS} selected="children" />
      <Sheet open={table === 'attendance'} onClose={() => setTable(null)} title="Attendance this term">
        <p class="t-sub">
          {v.attendance.present} of {v.attendance.total} days present ({v.attendance.percent}%). Late counts as present: {v.attendance.late} late.
        </p>
        <ChartTable
          caption="Attendance this term"
          unit=""
          rows={[
            { label: 'Days present', value: v.attendance.present },
            { label: 'Of which late', value: v.attendance.late },
            { label: 'Days absent', value: v.attendance.total - v.attendance.present },
            { label: 'School days so far', value: v.attendance.total },
          ]}
        />
      </Sheet>
      <Sheet open={table === 'average'} onClose={() => setTable(null)} title="Average by test">
        <p class="t-sub">{v.average.caption}. Each figure is the average of released marks in all subjects.</p>
        <ChartTable caption="Average by test this term" rows={v.average.series} />
      </Sheet>
      <Sheet open={all} onClose={() => setAll(false)} title={`${v.name}: all subjects`}>
        <ul class="sh-subjects__list">
          {v.subjects.map((s) => (
            <li class="sh-subject">
              <div class="sh-subject__row">
                <span class="sh-row__main">
                  <span class="sh-row__title">{s.name}</span>
                  <span class="sh-row__sub sh-row__sub--cap">{s.teacher}</span>
                </span>
                {s.needsAttention && <Chip tone="warn">Needs attention</Chip>}
                <span class="t-body t-strong sh-subject__mark">{s.mark}%</span>
              </div>
              <Progress value={s.mark} warn={s.needsAttention} label={`${s.name} ${s.mark}%`} />
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
