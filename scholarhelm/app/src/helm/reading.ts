// Stage 4, Part D (Friday 1 January 2027): "take a photo or upload a PDF of a school notice, booklist or
// timetable; Helm AI turns it into a checklist, calendar items or a summary (photos are processed and not
// kept unless the user saves them). Students cannot upload faces."
//
// What works today, with no AI service and no key: a text file (.txt) is read on this phone and its words
// are sent once with the question; the server turns them into a checklist and dates (rules, no AI). The
// words are never saved. Reading the words in a photo or a scanned PDF needs an AI service that can read
// images, which is not switched on (docs/HELM-SETUP.md, Stage 4): the app says so plainly and offers a
// clearly labelled sample notice instead of pretending. Students cannot add photos at all here, so no face
// can be uploaded by a student.
import type { HelmRole } from './helm';

export interface ReadDoc { name: string; text: string; sample?: boolean }
export type ReadResult = { ok: true; doc: ReadDoc } | { ok: false; reason: 'needs_service' | 'photo_student' | 'too_big' | 'empty' };

export const DOC_MAX_CHARS = 6_000;
const FILE_MAX_BYTES = 200 * 1024;

export async function readDocument(f: File, role: HelmRole): Promise<ReadResult> {
  const isText = f.type === 'text/plain' || /\.txt$/i.test(f.name);
  if (!isText) return { ok: false, reason: role === 'student' && f.type.startsWith('image/') ? 'photo_student' : 'needs_service' };
  if (f.size > FILE_MAX_BYTES) return { ok: false, reason: 'too_big' };
  const text = (await f.text()).replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').trim().slice(0, DOC_MAX_CHARS);
  if (text.length < 10) return { ok: false, reason: 'empty' };
  return { ok: true, doc: { name: f.name.slice(0, 80), text } };
}

/** The labelled sample (invented, marked DEMO): what Helm AI does with a notice, without reading a photo. */
export const SAMPLE_NOTICE: ReadDoc = {
  name: 'Sample notice (DEMO)',
  sample: true,
  text: [
    'Sample notice (DEMO). Not a real notice.',
    'Grade 7 Science Fair',
    'The Science Fair is on Friday 29 January 2027 in the school hall.',
    'Please bring:',
    '- a project board',
    '- glue and markers',
    '- a packed lunch',
    'Project plans are due on Wednesday 20 January 2027.',
    'Parents are welcome from 10:00 am.',
  ].join('\n'),
};
