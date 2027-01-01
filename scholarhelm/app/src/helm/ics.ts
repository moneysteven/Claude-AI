// Stage 4, Part D (Friday 1 January 2027): "add school events, meetings and deadlines to the phone's
// calendar (.ics) after confirming". The file is made on the phone from the receipt of a confirmed action
// and opened or shared; nothing is sent anywhere. RFC 5545, times in UTC (Jamaica is UTC-5 all year).
import type { HelmEvent } from './helm';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const dayOnly = (iso: string) => iso.slice(0, 10).replace(/-/g, '');
/** Long lines are folded at 75 octets, as the standard asks. */
function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) { out.push(rest.slice(0, 74)); rest = ` ${rest.slice(74)}`; }
  out.push(rest);
  return out.join('\r\n');
}

export function buildIcs(events: HelmEvent[], now = new Date(), uidSeed = 'scholarhelm'): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ScholarHelm JA//Helm AI//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  events.forEach((e, i) => {
    lines.push('BEGIN:VEVENT', `UID:${uidSeed}-${i}-${dayOnly(e.start)}@scholarhelm.ja`, `DTSTAMP:${stamp(now)}`);
    if (e.allDay || /^\d{4}-\d{2}-\d{2}$/.test(e.start)) {
      const start = dayOnly(e.start);
      const endDay = new Date(`${e.end?.slice(0, 10) ?? e.start.slice(0, 10)}T12:00:00Z`);
      endDay.setUTCDate(endDay.getUTCDate() + 1);
      lines.push(`DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${dayOnly(endDay.toISOString())}`);
    } else {
      const start = new Date(e.start);
      const end = e.end ? new Date(e.end) : new Date(start.getTime() + 60 * 60 * 1000);
      lines.push(`DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`);
    }
    lines.push(`SUMMARY:${esc(e.title.slice(0, 200))}`);
    if (e.where) lines.push(`LOCATION:${esc(e.where.slice(0, 200))}`);
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** Opens the file (the phone offers to add it to its calendar). */
export function downloadIcs(events: HelmEvent[], name = 'scholarhelm-events.ics'): void {
  const blob = new Blob([buildIcs(events)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
