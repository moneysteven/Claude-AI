// Stage 4, Part C (Friday 1 January 2027): answers as rich native cards, not walls of text. The ring for a
// mark or attendance uses the solid locked grade colours from the one shared grading function; the
// timetable, fee, map (the child's own school only), week plan, checklist and drafts-pack cards are built
// only from what the server read with the person's own sign-in.
import { Link } from 'react-router';
import { MapPin } from 'lucide-react';
import { formatCount } from '../lib/countUp';
import { formatTime } from '../lib/format';
import { t } from '../lib/i18n';
import { sourceRoute, type HelmCard } from './helm';

/** A small ring in front of the key number: the share filled in the band's solid colour. */
export function RingKey({ percent, colour }: { percent: number; colour: string }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent));
  return (
    <svg className="sh-helm-ring" width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" data-helm-ring="">
      <circle className="sh-helm-ring-track" cx="18" cy="18" r={r} strokeWidth="4" />
      <circle className="sh-helm-ring-fill" cx="18" cy="18" r={r} strokeWidth="4" style={{ stroke: colour }}
        strokeDasharray={`${(c * p) / 100} ${c}`} transform="rotate(-90 18 18)" />
    </svg>
  );
}

export function AnswerVisual({ card, allowed, onSource }: { card: HelmCard; allowed: string[]; onSource: () => void }) {
  switch (card.kind) {
    case 'timetable':
      return (
        <section className="sh-helm-card" data-helm-card="timetable" aria-label={card.title}>
          <h4>{card.title}</h4>
          <ul>
            {card.lessons.map((l) => (
              <li key={l.subject + l.starts_at} className="sh-helm-card-row">
                <span>{l.subject}{l.room ? ` · ${l.room}` : ''}</span>
                <span>{t('s4.card.fromTo', { from: formatTime(l.starts_at), to: formatTime(l.ends_at) })}</span>
              </li>
            ))}
          </ul>
        </section>
      );
    case 'fee':
      return (
        <section className="sh-helm-card" data-helm-card="fee" aria-label={t('s4.card.fee', { name: card.child })}>
          <h4>{t('s4.card.fee', { name: card.child })}</h4>
          <ul>
            <li className="sh-helm-card-row"><span>{t('s4.card.balance')}</span><span>{formatCount(card.balance, 'jmd')}</span></li>
            <li className="sh-helm-card-row"><span>{t('s4.card.charged')}</span><span>{formatCount(card.charged, 'jmd')}</span></li>
            <li className="sh-helm-card-row"><span>{t('s4.card.paid')}</span><span>{formatCount(card.paid, 'jmd')}</span></li>
          </ul>
        </section>
      );
    case 'map': {
      const to = sourceRoute(card.route, allowed);
      return (
        <section className="sh-helm-card" data-helm-card="map">
          <h4 className="flex items-center gap-2"><MapPin aria-hidden="true" className="size-5" strokeWidth={2} />{card.school}</h4>
          <p className="text-subhead text-ink-600">{t('s4.card.mapOwn')}</p>
          {to && <Link to={to} onClick={onSource} className="sh-helm-source">{t('s4.card.openMap')}</Link>}
        </section>
      );
    }
    case 'week':
      return (
        <section className="sh-helm-card" data-helm-card="week" aria-label={card.title}>
          <h4>{card.title}</h4>
          {card.days.map((d) => (
            <div key={d.day} className="sh-helm-day" data-helm-day={d.day}>
              <h5>{d.label}</h5>
              {d.items.length ? (
                <ul>{d.items.map((x, i) => <li key={i} className="sh-helm-card-row" data-kind={x.kind}><span>{x.text}</span>{x.time && <span>{x.time}</span>}</li>)}</ul>
              ) : <p className="text-subhead text-ink-600">{t('s4.card.nothing')}</p>}
            </div>
          ))}
        </section>
      );
    case 'checklist':
      return (
        <section className="sh-helm-card" data-helm-card="checklist" aria-label={card.title}>
          {card.sample && <p className="sh-helm-sample" data-helm-sample-label="">{t('s4.doc.sampleLabel')}</p>}
          <h4>{card.title}</h4>
          {card.summary && <p className="text-subhead">{card.summary}</p>}
          {card.items.length > 0 && (
            <ul data-helm-checklist="">{card.items.map((x) => <li key={x} className="sh-helm-check"><input type="checkbox" aria-label={x} /><span>{x}</span></li>)}</ul>
          )}
          {card.dates.length > 0 && (
            <>
              <h5 className="text-caption font-semibold uppercase tracking-wide text-ink-600">{t('s4.doc.dates')}</h5>
              <ul data-helm-dates="">{card.dates.map((d) => <li key={d.day + d.text} className="sh-helm-card-row"><span>{d.text}</span><span>{d.label}</span></li>)}</ul>
            </>
          )}
        </section>
      );
    case 'pack':
      return (
        <section className="sh-helm-card" data-helm-card="pack" aria-label={card.title}>
          <h4>{card.title}</h4>
          {card.sections.map((s) => (
            <div key={s.heading} className="sh-helm-day" data-helm-section={s.heading}>
              <h5>{s.heading}</h5>
              <ul>{s.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </div>
          ))}
        </section>
      );
  }
}
