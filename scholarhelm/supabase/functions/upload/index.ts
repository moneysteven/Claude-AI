// ScholarHelm JA - `upload` Edge Function: checks a file the app put in
// the private "inbox" bucket and, only if it is safe, copies it to the
// real bucket (step 3). Contract: docs/API.md, "Uploads".
//
// 1. The app uploads to inbox/<school>/<own user id>/<uuid>.bin.
// 2. The app calls this function with { purpose, school_id, ref_id, inbox_path }.
// 3. upload_check (run as the person) says whether they may, and where the
//    file goes. The inbox copy is always deleted.
// 4. The first bytes decide the kind. SVG is refused. Images are
//    re-encoded (2 megapixels, 2 MB at most). PDFs with active content are
//    refused. Then the file is stored in the real bucket and recorded.
// 5. A crest is set on the school (set_school_brand) and a homework file
//    attached (attach_homework_file), both run as the person. An absence
//    photo's path is returned for the note.
import { bearer, claimsOf, env, preflight, readJson, reply, rpc } from '../_shared/http.ts';
import { imageSize, Kind, Refused, reencodeImage, scanPdf, sniff } from '../_shared/filecheck.ts';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const MAX_INBOX = 5 * 1024 * 1024;

function storage(path: string, init: RequestInit = {}): Promise<Response> {
  const service = env('SUPABASE_SERVICE_ROLE_KEY');
  return fetch(`${env('SUPABASE_URL')}/storage/v1/object/${path}`, {
    ...init,
    headers: { apikey: service, Authorization: `Bearer ${service}`, ...(init.headers ?? {}) },
  });
}

async function handle(req: Request): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const token = bearer(req);
  if (!token) return reply(req, 401, { error: 'not_signed_in' });
  const body = await readJson(req, 2048);
  if (!body) return reply(req, 400, { error: 'invalid_input' });
  const purpose = String(body.purpose ?? '');
  const school = String(body.school_id ?? '');
  const ref = body.ref_id == null ? null : String(body.ref_id);
  const inbox = String(body.inbox_path ?? '');
  if (!new RegExp(`^${UUID}$`).test(school) || (ref !== null && !new RegExp(`^${UUID}$`).test(ref))) {
    return reply(req, 400, { error: 'invalid_input' });
  }

  // May this person upload this? (Also proves the token is genuine.)
  const check = await rpc<{ bucket: string; folder: string; kinds: string[]; max_side: number }>(
    'upload_check', { p_purpose: purpose, p_school: school, p_ref: ref }, token);
  if (!check.ok || !check.data) return reply(req, check.status, { error: check.code, detail: check.detail });
  const user = String(claimsOf(token).sub ?? '');
  // Only the person's own inbox folder at this school.
  if (!new RegExp(`^${school}/${user}/${UUID}\\.bin$`).test(inbox) || user.length !== 36) {
    return reply(req, 400, { error: 'invalid_input' });
  }

  const got = await storage(`inbox/${inbox}`);
  let bytes: Uint8Array;
  try {
    if (!got.ok) { await got.body?.cancel(); return reply(req, 404, { error: 'not_found' }); }
    const buf = new Uint8Array(await got.arrayBuffer());
    if (buf.length === 0 || buf.length > MAX_INBOX) return reply(req, 413, { error: 'too_large' });
    bytes = buf;
  } finally {
    // The inbox copy never stays, checked or not.
    await storage('inbox', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [inbox] }) })
      .then((r) => r.body?.cancel()).catch(() => undefined);
  }

  const kind: Kind = sniff(bytes);
  if (kind === 'svg') return reply(req, 415, { error: 'svg_refused' });
  if (!check.data.kinds.includes(kind)) return reply(req, 415, { error: 'wrong_type', kind });

  let out: Uint8Array; let ext: string; let contentType: string; let finalKind: 'png' | 'jpeg' | 'pdf';
  let width: number | undefined; let height: number | undefined;
  try {
    if (kind === 'pdf') {
      const found = await scanPdf(bytes);
      if (found.length) return reply(req, 422, { error: 'pdf_active_content', found });
      out = bytes; ext = 'pdf'; contentType = 'application/pdf'; finalKind = 'pdf';
    } else {
      const size = imageSize(bytes, kind);
      if (!size) return reply(req, 422, { error: 'unreadable' });
      // A crest keeps PNG (transparency); other pictures become JPEG.
      const to = purpose === 'crest' && kind === 'png' ? 'png' : 'jpeg';
      const img = await reencodeImage(bytes, kind, to, check.data.max_side);
      out = img.bytes; width = img.width; height = img.height;
      ext = to === 'png' ? 'png' : 'jpg'; contentType = to === 'png' ? 'image/png' : 'image/jpeg'; finalKind = to;
    }
  } catch (e) {
    if (e instanceof Refused) return reply(req, e.code === 'too_large' ? 413 : 422, { error: e.code, detail: e.detail });
    throw e;
  }

  const name = `${purpose === 'crest' ? 'crest-' : ''}${crypto.randomUUID()}.${ext}`;
  const path = `${check.data.folder}/${name}`;
  const put = await storage(`${check.data.bucket}/${path}`, {
    method: 'POST', body: out, headers: { 'Content-Type': contentType, 'x-upsert': 'false', 'Cache-Control': 'no-store' },
  });
  if (!put.ok) { await put.body?.cancel(); return reply(req, 500, { error: 'store_failed' }); }
  await put.body?.cancel();
  const rec = await rpc('upload_record', {
    p_user: user, p_school: school, p_purpose: purpose, p_ref: ref, p_bucket: check.data.bucket,
    p_path: path, p_bytes: out.length, p_kind: finalKind,
  }, 'service');
  if (!rec.ok) return reply(req, 500, { error: 'error' });

  if (purpose === 'crest') {
    const set = await rpc('set_school_brand', { p_school: school, p_crest_path: path }, token);
    if (!set.ok) return reply(req, set.status, { error: set.code, detail: set.detail });
  } else if (purpose === 'homework' && ref) {
    const att = await rpc('attach_homework_file', { p_homework: ref, p_path: path }, token);
    if (!att.ok) return reply(req, att.status, { error: att.code, detail: att.detail });
  } else if (purpose === 'handin' && ref) {
    // Step 4b: a student's own work, handed in for this homework.
    const att = await rpc('attach_handin_file', { p_homework: ref, p_path: path }, token);
    if (!att.ok) return reply(req, att.status, { error: att.code, detail: att.detail });
  }
  return reply(req, 200, { bucket: check.data.bucket, path, kind: finalKind, bytes: out.length, width, height });
}

Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
