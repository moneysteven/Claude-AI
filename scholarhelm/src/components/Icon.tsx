/**
 * One free line-icon set: Lucide (ISC licence), 1.75 px stroke, round caps and joins.
 * One icon per concept (Part 2.6). Screens import icons from here only, so a
 * concept can never pick up a second icon by accident.
 */
import {
  Bell,
  Book,
  BusFront,
  Calendar,
  ChartLine,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  Ellipsis,
  FileText,
  GraduationCap,
  House,
  Inbox,
  ListChecks,
  Mail,
  MapPin,
  MessageCircle,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Upload,
  Users,
  WifiOff,
} from 'lucide-preact';
import type { ComponentType } from 'preact';
import { icon as iconTokens } from '../design/tokens';

/** concept → icon. Never reuse an icon for two meanings. */
export const ICONS = {
  today: House,
  people: Users, // Children and People
  bus: BusFront,
  messages: MessageCircle, // Messages and Notices
  register: ListChecks,
  calendar: Calendar,
  marks: ChartNoAxesColumn,
  more: Ellipsis,
  privacy: Shield, // privacy, security and gate safety
  verified: ShieldCheck, // checked and trusted: "Only Kemar's school", verifying a guardian
  trend: ChartLine, // attendance trends (Ministry viewer)
  place: MapPin,
  time: Clock,
  document: FileText, // documents and forms
  school: GraduationCap,
  lesson: Book,
  done: Check,
  forward: ChevronRight,
  back: ChevronLeft,
  expand: ChevronDown,
  send: Send,
  email: Mail, // signing in with an email code
  offline: WifiOff,
  error: CircleAlert,
  empty: Inbox,
  retry: RefreshCw,
  notifications: Bell, // the notifications inbox
  upload: Upload, // uploading notes, files and photos
} as const;

export type IconName = keyof typeof ICONS;

type Size = 'tab' | 'button' | 'row';

export function Icon({
  name,
  size = 'row',
  class: className,
  label,
}: {
  name: IconName;
  size?: Size | number;
  class?: string;
  /** Give a label only when the icon carries meaning on its own. Otherwise it is hidden from screen readers. */
  label?: string;
}) {
  const Cmp = ICONS[name] as ComponentType<Record<string, unknown>>;
  const px = typeof size === 'number' ? size : iconTokens[size];
  return (
    <Cmp
      size={px}
      strokeWidth={iconTokens.stroke}
      absoluteStrokeWidth={false}
      class={className}
      aria-hidden={label ? undefined : 'true'}
      aria-label={label}
      role={label ? 'img' : undefined}
      focusable="false"
    />
  );
}
