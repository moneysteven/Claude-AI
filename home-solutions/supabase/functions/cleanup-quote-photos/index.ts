// cleanup-quote-photos
// Deletes website uploads in quote-photos/incoming/ that are older than 24 hours and that no
// quote points at (quotes.photo_path): photos chosen in the estimator whose quote was never
// sent. Keeps the free-tier storage from filling up with abandoned uploads.
//
// Runs every hour from pg_cron (see supabase/migrations/20261201001200_maintenance.sql). Safe
// to run any time and as often as you like: it only ever removes stale, unreferenced files.
// Uses the storage API (never deletes rows from storage.objects directly, which would leave
// the files behind). SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the Edge
// runtime automatically; nothing to configure.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const BUCKET = 'quote-photos';
const FOLDER = 'incoming';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const PAGE = 1000;

Deno.serve(async () => {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return json({ ok: false, error: 'missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY' }, 500);
  const db = createClient(url, key, { auth: { persistSession: false } });
  const cutoff = Date.now() - MAX_AGE_MS;

  // Oldest first, so we can stop at the first file younger than 24 hours.
  const stale: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await db.storage.from(BUCKET).list(FOLDER, {
      limit: PAGE, offset, sortBy: { column: 'created_at', order: 'asc' },
    });
    if (error) return json({ ok: false, error: error.message }, 500);
    if (!data || data.length === 0) break;
    let done = false;
    for (const f of data) {
      if (!f.id || !f.created_at) continue; // a sub-folder, not a file
      if (Date.parse(f.created_at) >= cutoff) { done = true; break; }
      stale.push(`${FOLDER}/${f.name}`);
    }
    if (done || data.length < PAGE) break;
  }

  let removed = 0;
  for (let i = 0; i < stale.length; i += 100) {
    const batch = stale.slice(i, i + 100);
    const { data: used, error } = await db.from('quotes').select('photo_path').in('photo_path', batch);
    if (error) return json({ ok: false, error: error.message, removed }, 500);
    const keep = new Set((used ?? []).map((q: { photo_path: string | null }) => q.photo_path));
    const drop = batch.filter((p) => !keep.has(p));
    if (drop.length === 0) continue;
    const { error: rmError } = await db.storage.from(BUCKET).remove(drop);
    if (rmError) return json({ ok: false, error: rmError.message, removed }, 500);
    removed += drop.length;
  }
  return json({ ok: true, checked: stale.length, removed });
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
