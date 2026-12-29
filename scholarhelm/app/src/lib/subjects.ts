// One line icon per subject, so lesson cards read at a glance (same set as
// the rest of the app: lucide). Unknown subjects get a book.
import {
  Activity, BookOpen, BookText, Calculator, Coffee, FlaskConical, Globe, Languages, Monitor, Music,
  Palette, Sun, Utensils, Wrench, type LucideIcon,
} from 'lucide-react';

const RULES: [RegExp, LucideIcon][] = [
  [/devotion|assembly/i, Sun],
  [/math/i, Calculator],
  [/english|literature|reading|language arts/i, BookText],
  [/spanish|french|language/i, Languages],
  [/science|biology|chemistry|physics|lab/i, FlaskConical],
  [/social|geography|history|civics/i, Globe],
  [/information|computer|ict|technology/i, Monitor],
  [/physical|p\.?e\.?\b|sport/i, Activity],
  [/art|drawing|craft/i, Palette],
  [/music/i, Music],
  [/technical|wood|metal|building/i, Wrench],
  [/lunch/i, Utensils],
  [/break/i, Coffee],
];

export function subjectIcon(name: string): LucideIcon {
  return RULES.find(([re]) => re.test(name))?.[1] ?? BookOpen;
}

/**
 * A quiet colour family per subject, for the small icon tile on a homework card (28 December 2026).
 * It uses the app's own area hues (styles.css), so Day, Night and high contrast follow: Maths ochre,
 * languages clay, sciences green, social studies sand, everything else sea teal.
 */
export type SubjectHue = 'marks' | 'messages' | 'attendance' | 'calendar' | 'learning';
const HUES: [RegExp, SubjectHue][] = [
  [/math/i, 'marks'],
  [/english|literature|reading|language|spanish|french/i, 'messages'],
  [/science|biology|chemistry|physics|agri/i, 'attendance'],
  [/social|geography|history|civics|religio/i, 'calendar'],
];
export function subjectHue(name: string): SubjectHue {
  return HUES.find(([re]) => re.test(name))?.[1] ?? 'learning';
}
