// Helm AI - Part 2: answering from the school's own knowledge documents, with a source chip.
//
// The search itself is public.helm_search, called with the person's own token, so the row rules
// decide which school's documents it can see (only their own). This file turns a question into
// search words (Patois and casual spelling first), decides whether the best chunk is good enough to
// answer from, and builds the demo answer from that chunk's own sentences. When nothing relevant is
// found it says "I don't have that yet - ask the school office" and offers a draft to the office.
// It never guesses a policy, a date, a fee, a grade or a name.

export interface Chunk {
  chunk_id: string; doc_id: string; title: string; kind: string; page: number | null; heading: string | null;
  content: string; score: number; matched: number; terms: number;
}
export interface DocSource { label: string; route: string }

// Jamaican Patois and casual spelling, to plain English words (whole words only). Kept short and
// common; the reply is always in clear simple English.
const PATOIS: [RegExp, string][] = [
  [/\bwen\b/g, 'when'], [/\bwha(t|d)?\b|\bwat\b/g, 'what'], [/\bwah\b/g, 'what'], [/\bweh\b/g, 'where'], [/\bwhey\b/g, 'where'],
  [/\bskool\b|\bskul\b|\bschol\b/g, 'school'], [/\bpickney\b|\bpikni\b|\bpickni\b/g, 'child'], [/\bdem\b/g, 'them'],
  [/\bfi\b/g, 'to'], [/\bdi\b/g, 'the'], [/\bnuh\b|\bnah\b/g, 'not'], [/\bting\b/g, 'thing'], [/\bbout\b/g, 'about'], [/\bseh\b/g, 'say'],
  [/\byuh\b|\byu\b|\bu\b/g, 'you'], [/\bur\b|\byuh\b/g, 'your'], [/\bmi\b/g, 'my'], [/\baffi\b|\bhaffi\b/g, 'have to'],
  [/\btmrw\b|\btmr\b|\btomoz\b|\btumaro\b|\btomorow\b/g, 'tomorrow'], [/\b2day\b|\btday\b/g, 'today'], [/\bpls\b|\bplz\b/g, 'please'],
  [/\bcarry (it |them |one )?(go|to) (school|class)\b|\bcarry\b/g, 'bring'], [/\bcyaan\b|\bcaan\b/g, 'cannot'], [/\bgwaan\b/g, 'going on'], [/\bdeh\b/g, 'is'], [/\bbwoy\b/g, 'boy'], [/\bgyal\b/g, 'girl'],
  [/\bfee dem\b/g, 'fees'], [/\bbook list\b/g, 'booklist'], [/\bunifrom\b|\buniforn\b/g, 'uniform'], [/\bexamz\b/g, 'exams'],
  [/\bhow much it cost\b|\bhow much fi pay\b/g, 'how much is the fee'],
  // "When school start back?" / "open back" / "go back": the day school reopens.
  [/\b(start|open|go|come|reopen)s? back\b|\bback to school\b/g, 'reopen'],
];

export function normalise(question: string): string {
  let q = ` ${question.toLowerCase().replace(/[\u2018\u2019]/g, "'")} `;
  for (const [re, word] of PATOIS) q = q.replace(re, word);
  return q.replace(/\s+/g, ' ').trim();
}

// Words that say nothing about which document is meant (the search would match every chunk).
const GENERIC = new Set(['school', 'schools', 'student', 'students', 'child', 'children', 'kid', 'kids', 'son', 'daughter', 'parent',
  'parents', 'teacher', 'teachers', 'helm', 'ai', 'please', 'tell', 'know', 'want', 'need', 'help', 'find', 'show', 'give', 'get', 'can',
  'could', 'would', 'should', 'may', 'does', 'do', 'did', 'is', 'are', 'was', 'what', 'when', 'where', 'which', 'who', 'how', 'why', 'my',
  'our', 'your', 'the', 'a', 'an', 'this', 'that', 'it', 'me', 'i', 'we', 'you', 'about', 'any', 'some', 'there', 'thing', 'things',
  'year', 'demo', 'high', 'scholarhelm', 'app', 'much', 'many', 'say', 'going', 'on', 'bring', 'go',
  // Stage 3 evals: "day" and "time" alone matched "The school day" for "When is sports day?".
  'day', 'days', 'time', 'times',
  // Common English small words (the database's own search leaves these out too).
  'to', 'in', 'of', 'for', 'at', 'and', 'or', 'be', 'will', 'with', 'from', 'by', 'if', 'have', 'has', 'had', 'am', 'im', 'its', 'so',
  'not', 'no', 'yes', 'them', 'they', 'he', 'she', 'his', 'her', 'their', 'us', 'all', 'up', 'out', 'into', 'than', 'then', 'too', 'very']);

/** The question's search words: Patois turned to English, generic words left out. */
export function searchWords(question: string): string[] {
  const words = normalise(question).replace(/[^a-z0-9$' -]/g, ' ').split(/\s+/).map((w) => w.replace(/^'+|'+$/g, '')).filter(Boolean);
  return [...new Set(words.filter((w) => w.length > 1 && !GENERIC.has(w)))];
}

/** Is the best chunk good enough to answer from? At least half the search words, or two of them. */
export function relevant(best: Chunk | undefined): boolean {
  if (!best || best.matched < 1) return false;
  return best.matched >= 2 || best.matched / Math.max(best.terms, 1) >= 0.5;
}

/** "Student Handbook (DEMO) p.4", and the reader screen it opens. */
export function sourceOf(c: Chunk): DocSource {
  const label = `${c.title}${c.page ? ` p.${c.page}` : ''}`;
  return { label, route: `/school-info?doc=${c.doc_id}${c.page ? `#p${c.page}` : ''}` };
}

const sentences = (t: string) => t.split(/(?<=[.!?])\s+(?=[A-Z[])/).map((s) => s.trim()).filter(Boolean);

/**
 * The demo answer: the chunk's own sentences that share the most search words with the question
 * (at most two), word for word, so nothing is invented. "(DEMO)" markers stay, as on every demo screen.
 */
export function extractAnswer(c: Chunk, words: string[]): string {
  const stems = words.map((w) => w.replace(/(ing|es|s|ed)$/, '')).filter((w) => w.length > 2);
  const all = sentences(c.content);
  const scored = all.map((s, i) => ({ s, i, n: stems.filter((w) => s.toLowerCase().includes(w)).length }));
  const best = scored.filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.i - b.i).slice(0, 2).sort((a, b) => a.i - b.i).map((x) => x.s);
  return (best.length ? best : all.slice(0, 2)).join(' ');
}

export const DONT_HAVE = "I don't have that yet - ask the school office.";

/** The draft to the office when nothing relevant is found: the person checks it and sends it themselves. */
export function officeDraft(question: string, firstName: string): { kind: 'message'; text: string; target: string; for: string } {
  const q = question.trim().replace(/\s+/g, ' ').slice(0, 300);
  return {
    kind: 'message',
    text: `Good day,\n\nCould you help me with this question, please: "${q}"\n\nThank you,\n${firstName || ''}`.trimEnd(),
    target: '/messages/new',
    for: 'the school office',
  };
}

/** Words that show a question is about school, even when no document answers it. */
export const SCHOOL_WORDS = /\b(school|class|classes|lesson|term|holiday|break|reopen|fee|fees|pay|payment|receipt|uniform|book|booklist|exam|exams|test|pep|csec|cape|sba|bus|homework|assignment|teacher|principal|office|attendance|absent|absence|late|marks?|grades?|report|notice|canteen|lunch|sport|sports|club|trip|slip|meeting|timetable|subject|rule|rules|policy|phone|hair|shoes|registration|gate|bursar|counsellor|nurse|library|pta|graduation|prize|merit|spotlight|detention|suspension|transport)\b/i;
