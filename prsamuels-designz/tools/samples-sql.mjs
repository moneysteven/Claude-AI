/* Writes supabase/sample-charts.sql: the optional demo charts, for Supabase. */
import { writeFileSync } from 'node:fs';
import { products, bundles } from '../site/data/products.js';
const q = (v) => (v === null || v === undefined ? 'null' : typeof v === 'boolean' || typeof v === 'number' ? String(v) : Array.isArray(v) ? `array[${v.map(q)}]::text[]` : typeof v === 'object' ? `'${JSON.stringify(v).replace(/'/g, "''")}'` : `'${v.replace(/'/g, "''")}'`);
const rows = (list, cols) => list.map((r, i) => `(${cols.map((c) => q(c === 'position' ? i : r[c]))})`).join(',\n');
const pc = ['id', 'title', 'grades', 'subject', 'type', 'wide', 'description', 'previews', 'personalizable', 'status', 'featured', 'sample', 'position'];
const bc = ['id', 'name', 'products', 'price', 'published', 'sample', 'position'];
writeFileSync(new URL('../supabase/sample-charts.sql', import.meta.url), `-- Optional: the sample charts and bundles, all marked "Sample".
-- "Remove all sample charts" in the dashboard clears them again.
insert into public.products (${pc}) values\n${rows(products, pc)}\non conflict do nothing;
insert into public.bundles (${bc}) values\n${rows(bundles, bc)}\non conflict do nothing;\n`);
