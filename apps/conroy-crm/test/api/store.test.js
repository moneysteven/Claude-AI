// store.refuses_other_prefix (PHASE-1-BRIEF.md §3 ports, §9.2): the file store refuses any key outside
// t/<ctx tenant>/, before the disk is touched, whatever the key looks like. Also the other local ports' safety rules:
// the anchor store never overwrites, and the outbox mailer never overwrites or writes a readable file.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readdir, stat, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDiskStore, checkKey } from '../../server/ports/store/disk.js';
import { createStore } from '../../server/ports/store/index.js';
import { createDiskAnchors } from '../../server/ports/anchors/disk.js';
import { createOutboxMailer } from '../../server/ports/mailer/outbox.js';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
let dir;

before(async () => { dir = await mkdtemp(join(tmpdir(), 'crm-ports-')); });
after(async () => { await rm(dir, { recursive: true, force: true }); });

test('store.refuses_other_prefix', async () => {
  const store = createDiskStore({ dir: join(dir, 'files') });
  const ctxA = Object.freeze({ tenantId: A });
  const ctxB = Object.freeze({ tenantId: B });
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

  // Its own prefix works.
  await store.put(ctxA, `t/${A}/logo/0123456789abcdef-512.png`, png, { contentType: 'image/png' });
  const got = await store.get(ctxA, `t/${A}/logo/0123456789abcdef-512.png`);
  assert.deepEqual(got.bytes, png);
  assert.equal(got.contentType, 'image/png');
  await store.put(ctxB, `t/${B}/logo/fedcba9876543210-512.png`, png);

  // Another business's key is refused for every operation, even though the file exists.
  for (const op of [
    () => store.get(ctxA, `t/${B}/logo/fedcba9876543210-512.png`),
    () => store.put(ctxA, `t/${B}/logo/evil-512.png`, png),
    () => store.remove(ctxA, `t/${B}/logo/fedcba9876543210-512.png`),
  ]) {
    await assert.rejects(op(), { name: 'StoreError', message: 'file key outside this business' });
  }
  assert.ok(await store.get(ctxB, `t/${B}/logo/fedcba9876543210-512.png`), 'B\'s file is untouched');

  // Keys that try to leave the prefix any other way are refused by their shape.
  for (const key of [
    `t/${A}/logo/../../${B}/logo/fedcba9876543210-512.png`, `t/${A}/../${B}/logo/x.png`, `t/${A}/logo/..`,
    `t/${A}/logo/a/b.png`, `/t/${A}/logo/x.png`, `t/${A}//logo/x.png`, `t/${A}/logo/x.png/`, `t/${A}/Logo/x.png`,
    `t/${A}/logo/x%2f..%2fy.png`, `t/${A}/logo/x y.png`, `t/${A}/logo/x.png#type`, `t/${A}/logo/x\u0000.png`,
    `T/${A}/logo/x.png`, `t/AAAAAAAA-1111-4111-8111-111111111111/logo/x.png`, `t/${A}/logo/${'a'.repeat(81)}`, `t/${A}`, '', null, 42,
  ]) {
    await assert.rejects(store.get(ctxA, key), { name: 'StoreError' }, String(key));
    await assert.rejects(store.put(ctxA, key, png), { name: 'StoreError' }, String(key));
  }

  // No business in the context, or a context for a different business than the key: refused.
  for (const ctx of [null, undefined, {}, { tenantId: null }, { tenantId: B }]) {
    assert.throws(() => checkKey(ctx, `t/${A}/logo/x.png`), { name: 'StoreError' });
  }

  // Nothing was written outside the two businesses' own folders, and no side file can be named by a key.
  assert.deepEqual((await readdir(join(dir, 'files', 't'))).sort(), [A, B]);
  assert.deepEqual((await readdir(join(dir, 'files', 't', B, 'logo'))).sort(), ['fedcba9876543210-512.png']);
  assert.deepEqual((await readdir(join(dir, 'files', 't', A, 'logo'))).sort(), ['0123456789abcdef-512.png', '0123456789abcdef-512.png#type']);
  assert.equal((await stat(join(dir, 'files', 't', A, 'logo', '0123456789abcdef-512.png'))).mode & 0o777, 0o600);

  // A missing file is null, not an error; remove is idempotent.
  assert.equal(await store.get(ctxA, `t/${A}/logo/missing-512.png`), null);
  await store.remove(ctxA, `t/${A}/logo/0123456789abcdef-512.png`);
  await store.remove(ctxA, `t/${A}/logo/0123456789abcdef-512.png`);
  assert.equal(await store.get(ctxA, `t/${A}/logo/0123456789abcdef-512.png`), null);

  // The adapter the server builds from its configuration is this one, with the same rule.
  const configured = createStore({ fileStore: 'disk', fileStoreDir: join(dir, 'files2') }, {});
  await assert.rejects(configured.get(ctxA, `t/${B}/logo/x.png`), { name: 'StoreError' });
});

test('store.anchors_append_only_and_outbox_private', async () => {
  const anchors = createDiskAnchors({ dir: join(dir, 'anchors') });
  const hash = Buffer.alloc(32, 7);
  const ref = await anchors.put({ tenantId: A, seq: 5, hash, at: '2026-06-15T12:00:00.000Z' });
  assert.match(ref, new RegExp(`^disk:${A}/0{18}5-`));
  await assert.rejects(anchors.put({ tenantId: A, seq: 5, hash: Buffer.alloc(32, 8), at: '2026-06-15T12:00:00.000Z' }), { code: 'EEXIST' }, 'never overwritten');
  assert.equal((await anchors.latest(A)).hash, hash.toString('hex'));
  const [name] = await readdir(join(dir, 'anchors', A));
  assert.equal((await stat(join(dir, 'anchors', A, name))).mode & 0o777, 0o444, 'read-only');
  await assert.rejects(anchors.put({ tenantId: '../x', seq: 1, hash, at: 'x' }), /bad business id/);
  assert.equal(await anchors.latest(B), null);

  const outboxDir = join(dir, 'outbox');
  await mkdir(outboxDir, { recursive: true });
  const mailer = createOutboxMailer({ dir: outboxDir });
  const msg = { to: 'pat@example.test', from: 'Ocean Grill <no-reply@mail.example.test>', subject: 'Your code', text: 'Your code is 123456.', html: '<p>Your code is 123456.</p>' };
  const sent = await mailer.deliver(msg);
  assert.match(sent.providerMsgId, /^outbox-\d{15}-[0-9a-f]{12}$/);
  const files = await readdir(outboxDir);
  assert.equal(files.length, 1);
  assert.equal((await stat(join(outboxDir, files[0]))).mode & 0o777, 0o600, 'only the server can read the outbox');
  await writeFile(join(outboxDir, 'stray.txt'), 'x');
  assert.equal((await mailer.list()).length, 1, 'list reads only messages');
  await assert.rejects(mailer.deliver({ ...msg, subject: 'Line\r\nBcc: someone@evil.example' }), 'a header break is refused');
});
