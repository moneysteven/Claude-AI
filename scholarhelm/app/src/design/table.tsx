// Wide tables for teachers and admins on computers (docs/PHASES.md, step
// 2b, "Computer layout"). From 1280 px the page grows to use the extra
// width and a list is shown as a real table with a column per fact; phones
// and narrow windows keep the card list. Only one of the two is drawn, so
// screen readers and the keyboard never meet the same row twice.
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { t } from '../lib/i18n';

export const WIDE_QUERY = '(min-width: 1280px)';

/** True on a screen 1280 px or wider. Follows the window as it is resized. */
export function useWide(): boolean {
  const get = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(WIDE_QUERY).matches;
  const [wide, setWide] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const m = window.matchMedia(WIDE_QUERY);
    const on = () => setWide(m.matches);
    on();
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  return wide;
}

/** Lets the page use the full width of a computer screen while it is open. */
export function useWidePage(on = true): void {
  useEffect(() => {
    if (!on) return;
    document.documentElement.setAttribute('data-wide-page', '');
    return () => document.documentElement.removeAttribute('data-wide-page');
  }, [on]);
}

export interface Column {
  key: string;
  label: string;
  /** Numbers line up on the right. */
  align?: 'left' | 'right';
  /** Shown to screen readers only (for example an actions column). */
  hiddenLabel?: boolean;
}

export interface Row {
  key: string;
  cells: Record<string, ReactNode>;
  /** The whole row opens this page; the first cell becomes the link. */
  to?: string;
}

/** `bare` when it already sits inside a card. */
export function DataTable({ caption, columns, rows, bare = false }: { caption: string; columns: Column[]; rows: Row[]; bare?: boolean }) {
  return (
    <div className={`${bare ? '' : 'sh-chunky'} overflow-x-auto`} data-wide-table="">
      <table className="sh-table w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`px-4 py-3 text-caption font-semibold uppercase tracking-wide text-ink-600 ${c.align === 'right' ? 'text-right' : ''}`}>
                {c.hiddenLabel ? <span className="sr-only">{c.label}</span> : c.label}
              </th>
            ))}
            {rows.some((r) => r.to) && <th scope="col" className="w-10"><span className="sr-only">{t('table.open')}</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-line">
              {columns.map((c, i) => {
                const cell = r.cells[c.key] ?? '';
                const Tag = i === 0 ? 'th' : 'td';
                return (
                  <Tag key={c.key} scope={i === 0 ? 'row' : undefined}
                    className={`px-4 py-2 align-middle ${i === 0 ? 'font-semibold' : ''} ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}>
                    {i === 0 && r.to ? <Link to={r.to} className="inline-flex min-h-11 items-center text-ink">{cell}</Link> : cell}
                  </Tag>
                );
              })}
              {rows.some((x) => x.to) && (
                <td className="px-2 text-ink-500">{r.to && <ChevronRight aria-hidden="true" className="size-5" />}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
