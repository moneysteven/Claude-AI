// QR parent linking (28 December 2026): helpers for the browser tests and
// pictures. The camera is faked with Chromium's own test camera playing a
// video of a demo child's QR (made here, in the system's temporary folder),
// so the real scanner, decoder and linking run end to end. Everything a test
// changes in the local demo database is put back afterwards.
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import qrcode from 'qrcode-generator';
import { sql } from './ck3-shared';

export const KEMAR_CODE = 'SH-7KQM-4XR2-9D'; // Demo High, 7A, born 2 February 2013
export const KAI_CODE = 'SH-8K4M-92QX-7P'; // Demo Primary, 1 Blue, born 3 March 2019 (not linked to the demo parent)
export const KAI_DOB = '2019-03-03';
export const COPARENT = 'demo.coparent@demohigh.example';
export const ADMIN = 'demo.admin@demohigh.example';

/** A Y4M video (the format Chromium's fake camera plays) showing `text` as a QR on white. */
export function qrVideo(text: string): string {
  const qr = qrcode(0, 'M');
  qr.addData(text || 'X', 'Alphanumeric');
  qr.make();
  // An empty text: a plain grey picture (a camera pointed at nothing), for pictures of the viewfinder.
  const n = text ? qr.getModuleCount() : 0;
  const W = 640, H = 480, scale = 10, side = (n + 8) * scale;
  const x0 = Math.floor((W - side) / 2), y0 = Math.floor((H - side) / 2);
  const y = Buffer.alloc(W * H, text ? 235 : 90);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!qr.isDark(r, c)) continue;
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) y[(y0 + (r + 4) * scale + dy) * W + x0 + (c + 4) * scale + dx] = 16;
  }
  const uv = Buffer.alloc((W / 2) * (H / 2), 128);
  const frame = Buffer.concat([Buffer.from('FRAME\n'), y, uv, uv]);
  const file = path.join(os.tmpdir(), `scholarhelm-qr-${text || 'blank'}.y4m`);
  writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`), frame, frame, frame, frame]));
  return file;
}

/** Puts the demo's linking back as the seed made it (demo data only, local database). */
export function restoreLinking() {
  // Kai is not linked to the demo parent; no wrong-try locks are left.
  sql(`update public.guardian_links set deleted_at = now(), removed_how = 'school'
        where deleted_at is null and student_id = (select id from public.students where student_number = 'DPS-0002')
          and guardian_user_id = (select id from auth.users where email = 'demo.parent@demohigh.example')`);
  sql(`delete from private.link_tries`);
  // Dwayne is linked to Kemar again, with one pending unlink request from Kemar.
  sql(`update public.guardian_links set deleted_at = null, removed_by = null, removed_how = null
        where id = (select g.id from public.guardian_links g where g.source = 'qr_code'
                     and g.guardian_user_id = (select id from auth.users where email = '${COPARENT}')
                     and g.student_id = (select id from public.students where student_number = 'DHS-0001')
                   order by g.created_at limit 1)`);
  sql(`delete from public.parent_unlink_requests where parent_id = (select id from auth.users where email = '${COPARENT}')`);
  sql(`insert into public.parent_unlink_requests (school_id, link_id, student_id, parent_id, created_at)
       select g.school_id, g.id, g.student_id, g.guardian_user_id, now() - interval '1 hour' from public.guardian_links g
        where g.deleted_at is null and g.source = 'qr_code'
          and g.guardian_user_id = (select id from auth.users where email = '${COPARENT}')
          and g.student_id = (select id from public.students where student_number = 'DHS-0001')`);
  sql(`delete from public.rate_limit_counters where subject in (select id::text from auth.users where email in ('${COPARENT}', 'demo.parent@demohigh.example'))`);
}
