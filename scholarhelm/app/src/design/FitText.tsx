// Master fix Checkpoint 2 (owner, Saturday 2 January 2027): "'Manning's High' and 'Shanique' NEVER truncate to
// 'Mannin...' and 'Shaniqu...' on 390 px iPhone". FitText shows the first of its forms that fits its box whole
// (longest first) and fits again whenever the row around it changes width. The last form is kept if none fits.
// Screen readers are given the full name by the caller (hidden text), so the shorter form is for the eye only.
import { useLayoutEffect, useRef, useState } from 'react';

/** The forms of a school's name, longest first: as it is, without "School", then without "High", "Primary and
 *  Infant" and the like ("Little London High" gives "Little London"). */
export function schoolNameForms(name: string): string[] {
  const a = name.trim();
  const b = a.replace(/\s+School$/i, '');
  const c = b.replace(/\s+(Technical High|Comprehensive High|High|Primary(\s+and\s+Infant)?|All[- ]Age|Infant|Junior(\s+High)?|Prep(aratory)?)$/i, '');
  return [...new Set([a, b, c].filter(Boolean))];
}

export function FitText({ forms, className = '', ...rest }: { forms: string[]; className?: string } & Record<`data-${string}`, string>) {
  const el = useRef<HTMLSpanElement>(null);
  const [i, setI] = useState(0);
  const key = forms.join('\u0000');
  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    const fit = () => {
      if (!node.getClientRects().length) return;
      let pick = forms.length - 1;
      for (let k = 0; k < forms.length; k++) {
        node.textContent = forms[k]!;
        if (node.scrollWidth <= node.clientWidth + 0.5) { pick = k; break; }
      }
      node.textContent = forms[pick]!;
      setI(pick);
    };
    fit();
    // The row, and the pill itself: a button that arrives in the row later (Helm AI's) narrows the pill without
    // changing the row's width.
    const pill = node.parentElement;
    const row = pill?.parentElement;
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    if (ro) for (const e of [row, pill]) if (e) ro.observe(e);
    if (document.fonts?.ready) void document.fonts.ready.then(fit);
    return () => ro?.disconnect();
  }, [key]);
  return <span ref={el} className={`truncate ${className}`} {...rest}>{forms[Math.min(i, forms.length - 1)]}</span>;
}
