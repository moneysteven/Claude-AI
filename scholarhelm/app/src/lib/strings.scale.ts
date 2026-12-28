// English lines for the scale and reliability audit (Monday 28 December
// 2026): the register's save states, and "Show more" on lists that can
// grow. Merged into EN in strings.en.ts. British spelling, no em dashes.
export const SCALE_EN = {
  'reg.saving': 'Saving the register',
  'reg.waitingTitle': 'Not saved yet',
  'reg.waitingOffline': "Will retry when you're back online. You can keep teaching; this phone keeps the marks.",
  'reg.waitingSlow': 'The connection is slow. It will try again by itself in a moment.',
  'reg.tryNow': 'Try again now',
  'reg.retry': 'Retry',
  'reg.pendingBadge': 'Not saved yet',

  'list.more': 'Show more',
  'list.moreLoading': 'Loading more',
  'list.moreFailed': "Couldn't load more. Check your signal and try again.",
  'msg.earlier': 'Show earlier messages',
  'notices.older': 'Show older notices',
} as const;
