/**
 * 02 Parent Today (mockup 02).
 * Greeting; one card per child (the first in full, the others as a row);
 * "Needs you" with one primary action; "Coming up" below the fold.
 */
import { Fragment } from 'preact';
import { Avatar, Button, Chip, List, MyAvatar, Row, ScreenTitle } from '../components/ui';
import { Icon } from '../components/Icon';
import { PARENT_TABS, Screen, TabBar } from '../components/layout';
import { parentToday } from '../lib/views';
import { IS_DEMO } from '../lib/env';
import { useUid } from '../lib/preview';

const ROW_ICON = { clock: 'time', book: 'lesson', bus: 'bus' } as const;

export function ParentToday({ onNotYet }: { onNotYet?: (what: string) => void }) {
  const v = parentToday();
  const [first, ...others] = v.children;
  const uid = useUid('today');
  return (
    <>
      <Screen>
        <ScreenTitle
          eyebrow={v.eyebrow}
          title={v.title}
          aside={
            <>
              {IS_DEMO && <span class="sh-chip sh-chip--neutral sh-demo-chip">Demo</span>}
              <MyAvatar initials={v.userInitials} name="Andrea Campbell" onClick={() => onNotYet?.('Settings')} />
            </>
          }
        />

        <div class="sh-stack sh-section">
          {first && (
            <section class="sh-card sh-child-card" aria-label={`${first.firstName}, ${first.status.label}`}>
              <a class="sh-child-card__head" href="#/s/child-detail">
                <Avatar initials={first.initials} />
                <span class="sh-row__main">
                  <span class="sh-row__title t-strong">{first.firstName}</span>
                  <span class="sh-row__sub sh-row__sub--cap">{first.line}</span>
                </span>
                <Chip tone={first.status.tone} icon="done">
                  {first.status.label}
                </Chip>
              </a>
              <div class="sh-child-card__rows" role="list">
                {first.rows.map((r) => (
                  <div class="sh-row sh-row--glyph" role="listitem">
                    <Icon name={ROW_ICON[r.icon]} size="row" class="c-ink-2" />
                    <span class="sh-row__main sh-row__title">
                      {r.parts.map((p) => (p.strong ? <strong class="t-strong">{p.text}</strong> : <Fragment>{p.text}</Fragment>))}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {v.needsYou.map((n) => (
            <section class="sh-card" aria-labelledby={`${uid}-${n.id}`}>
              <p class="t-eyebrow c-warn sh-needs__eyebrow">
                <Icon name="document" size="row" />
                Needs you
              </p>
              <h2 class="t-body t-strong sh-needs__title" id={`${uid}-${n.id}`}>
                {n.title}
              </h2>
              <p class="t-sub">{n.sub}</p>
              <Button variant="primary" block inCard class="sh-needs__action" onClick={() => onNotYet?.('Signing forms')}>
                {n.action}
              </Button>
            </section>
          ))}

          {others.map((c) => (
            <a class="sh-card sh-child-row" href="#/s/child-detail">
              <Avatar initials={c.initials} />
              <span class="sh-row__main">
                <span class="sh-row__title t-strong">{c.firstName}</span>
                <span class="sh-row__sub sh-row__sub--cap">{c.line}</span>
              </span>
              <Chip tone={c.status.tone}>{c.status.label}</Chip>
              <Icon name="forward" size="button" class="sh-chevron" />
            </a>
          ))}
        </div>

        {v.comingUp.length > 0 && (
          <section class="sh-section" aria-labelledby={`${uid}-coming-up`}>
            <h2 class="t-body t-strong sh-section-title" id={`${uid}-coming-up`}>
              Coming up
            </h2>
            <List kind="icons" label="Coming up">
              {v.comingUp.map((e) => (
                <Row
                  lead={
                    <span class="sh-icon-tile" aria-hidden="true">
                      <Icon name="calendar" size="row" />
                    </span>
                  }
                  title={e.title}
                  sub={e.sub}
                />
              ))}
            </List>
          </section>
        )}
      </Screen>
      <TabBar tabs={PARENT_TABS} selected="today" />
    </>
  );
}
