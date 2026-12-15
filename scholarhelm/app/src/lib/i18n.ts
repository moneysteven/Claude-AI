// Screen text goes through t() (docs/PHASES.md, step 2b), so the words of a
// screen live in one place and another language can be added later.
// English only for now. A key that has no English line does not compile,
// and the unit test "i18n › every string has an English line" checks it too.
//
//   t('family.thingsToDo')                     "Things to do"
//   t('greeting.line', { hello: 'Good morning', name: 'Marcia' })
//   tn('teacher.notes', 3)                     picks ".one" or ".other" and fills {n}
import { EN } from './strings.en';

export type StringKey = keyof typeof EN;
type Vars = Record<string, string | number>;

function fill(line: string, vars?: Vars): string {
  if (!vars) return line;
  return line.replace(/\{(\w+)\}/g, (all, name: string) => (name in vars ? String(vars[name]) : all));
}

export function t(key: StringKey, vars?: Vars): string {
  return fill(EN[key], vars);
}

/** Plural: uses "key.one" for 1 and "key.other" for anything else, with {n} filled in. */
export function tn(key: string, n: number, vars?: Vars): string {
  const k = `${key}.${n === 1 ? 'one' : 'other'}` as StringKey;
  return fill(EN[k] ?? k, { n, ...vars });
}
