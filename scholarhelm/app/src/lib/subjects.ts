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
