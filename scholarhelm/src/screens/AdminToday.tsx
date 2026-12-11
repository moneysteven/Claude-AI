/**
 * 06 Admin Today (mockup 06): eyebrow, "Send a Notice" (the one primary
 * action), the school line, attendance with this week's bars, two stat tiles
 * and "Needs you". Every number comes from the rows behind it (lib/views.ts),
 * and tapping a number opens its list.
 */
import { useState } from 'preact/hooks';
import { Badge, Button, IconTile, List, Row } from '../components/ui';
import { Icon } from '../components/Icon';
import { ADMIN_TABS, Screen, Sheet, TabBar } from '../components/layout';
import { BarChart, ChartButton, ChartTable } from '../charts/charts';
import { adminToday } from '../lib/views';
import { useUid } from '../lib/preview';

export function AdminToday({ onNotYet }: { onNotYet?: (what: string) => void }) {
  const v = adminToday();
  const [table, setTable] = useState(false);
  const todayIndex = v.attendance.week.findIndex((d) => d.today);
  const uid = useUid('admin');
  return (
    <>
      <Screen>
        <header>
          <div class="sh-header">
            <p class="t-eyebrow">{v.eyebrow}</p>
            <Button variant="primary" pill small icon="send" onClick={() => onNotYet?.('Notices')}>
              Send a Notice
            </Button>
          </div>
          <h1 class="t-display sh-admin__title">{v.title}</h1>
          <p class="t-sub sh-admin__line">{v.line}</p>
        </header>

        <div class="sh-stack sh-section sh-admin__body">
          <ChartButton onOpen={() => setTable(true)} hint="View this week as a table">
            <div class="sh-card sh-attendance">
              <div class="sh-attendance__text">
                <p class="t-eyebrow">Attendance today</p>
                <p class="t-display sh-attendance__big">{v.attendance.percent}%</p>
                <p class="t-sub">{v.attendance.line}</p>
                <p class="t-cap c-ink-2 sh-attendance__registers">{v.attendance.registers}</p>
              </div>
              <BarChart
                data={v.attendance.week.map((d) => ({ label: d.label, value: d.value }))}
                highlight={todayIndex}
                label={`Attendance this week: ${v.attendance.week.map((d) => `${d.label} ${Math.round(d.value)}%`).join(', ')}`}
              />
            </div>
          </ChartButton>

          <div class="sh-grid-2">
            <button type="button" class="sh-card sh-stat sh-tile" onClick={() => onNotYet?.('Transport')}>
              <span class="sh-stat__eyebrow t-eyebrow">
                <Icon name="bus" size="row" class="c-accent" />
                Buses
              </span>
              <span class="t-title">{v.buses.value}</span>
              <span class="sh-stat__caption">{v.buses.caption}</span>
              <span class="sr-only">Open transport</span>
            </button>
            <button type="button" class="sh-card sh-stat sh-tile" onClick={() => onNotYet?.('Staff away')}>
              <span class="sh-stat__eyebrow t-eyebrow">
                <Icon name="people" size="row" />
                Staff away
              </span>
              <span class="t-title">{v.staff.away}</span>
              <span class="sh-stat__caption">{v.staff.caption}</span>
              <span class="sr-only">Open the list</span>
            </button>
          </div>

          <section aria-labelledby={`${uid}-needs`}>
            <List
              kind="icons"
              label="Needs you"
              head={
                <div class="sh-list__head">
                  <h2 class="t-body t-strong" id={`${uid}-needs`}>
                    Needs you
                  </h2>
                  <Badge tone="warn" count={v.needsYou.length} label={`${v.needsYou.length} items`} />
                </div>
              }
            >
              {v.needsYou.map((n) => (
                <Row
                  action
                  chevron
                  lead={<IconTile name={n.icon === 'clock' ? 'time' : n.icon === 'shield' ? 'verified' : 'place'} tone={n.tone} />}
                  title={n.title}
                  sub={n.sub}
                  onClick={() => onNotYet?.(n.title)}
                />
              ))}
            </List>
          </section>
        </div>
      </Screen>
      <TabBar tabs={ADMIN_TABS} selected="today" />
      <Sheet open={table} onClose={() => setTable(false)} title="Attendance this week">
        <p class="t-sub">
          {v.attendance.line} today. Late counts as present. Bars start at zero.
        </p>
        <ChartTable caption="Attendance this week" rows={v.attendance.week.map((d) => ({ label: `${d.label} (${d.present} of ${d.total})`, value: d.value }))} />
      </Sheet>
    </>
  );
}
