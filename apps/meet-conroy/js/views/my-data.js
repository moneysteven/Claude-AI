// #my-data · Download all my data (item 140, section 9.2). Owned by the My data builder.
// Contract: docs/VIEW-CONTRACT.md. CSS: css/views/my-data.css (.v-my-data).
//
// What's included → "Prepare my download" → building (the gold C-ring fills while each kind of data is really packed
// into a JSZip archive and its tile ticks) → ready (a gold glint, the real size and file count) → "Download ZIP",
// a REAL ZIP of the demo data: JSON, CSV, TXT and Markdown, plus the original images and video if you keep them in.
// The one orchestrated moment is that build. Honesty line: downloading keeps a copy; it doesn't delete the account.
// In the real app the ZIP is built on the server and sent through a short-lived link; this demo builds it on the
// device from the SAMPLE data, and says so.
import { loadJSZip, fetchBlob, csv, fmtBytes, slug } from '../downloads.js';
import { dlButton, bindDownload } from '../ui.js';
import { fitTitle } from './purchases.js';

export const meta = { title: 'Download all my data' };

const C_LEN = 84;                                   // the C-ring: 84% of a circle, the gap on the right like the logo's C

export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const today = data.jaToday(), B = DEMO.business, A = DEMO.account;
  const dir = `meet-conroy-data-${today}`;
  const zipName = `${dir}.zip`;
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

  /* ================================================================ what goes in the ZIP (built from DEMO) */
  const media = DEMO.library.filter(i => (i.type === 'image' || i.type === 'video') && i.src);
  const images = media.filter(i => i.type === 'image'), videos = media.filter(i => i.type === 'video');
  const inv = DEMO.invoices.filter(i => i.status !== 'quote'), quotes = DEMO.invoices.length - inv.length;
  const sched = DEMO.posts.filter(p => p.status === 'scheduled').length, drafts = DEMO.posts.length - sched;
  const files = buildTextFiles();
  const textBytes = files.reduce((n, f) => n + new Blob([f.data]).size, 0);
  const mediaBytes = media.reduce((n, m) => n + (m.bytes || 0), 0);

  const KINDS = [
    { id: 'profile', icon: 'user', name: 'Profile and business', count: 'Name, email, hours, prices' },
    { id: 'notes', icon: 'note', name: 'Smart Notes', count: plural(DEMO.notes.length, 'note') },
    { id: 'chats', icon: 'chat', name: 'Chats with Conroy', count: plural(1, 'chat') },
    { id: 'invoices', icon: 'receipt', name: 'Invoices and quotes', count: `${plural(inv.length, 'invoice')} · ${plural(quotes, 'quote')}` },
    { id: 'clients', icon: 'users', name: 'Client list', count: plural(DEMO.clients.length, 'client') },
    { id: 'posts', icon: 'autopost', name: 'Auto Post', count: `${sched} scheduled · ${plural(drafts, 'draft')}` },
    { id: 'purchases', icon: 'bag', name: 'Purchases list', count: plural(DEMO.purchases.length, 'purchase') },
    { id: 'reports', icon: 'chart', name: 'Reports', count: 'Monday report · health check' },
    { id: 'images', icon: 'image', name: 'Images', count: `${plural(images.length, 'image')} · original quality`, media: true },
    { id: 'videos', icon: 'video', name: 'Videos', count: `${plural(videos.length, 'clip')} · original quality`, media: true },
  ];

  root.innerHTML = `
  <div class="md" data-state="idle">
    <div class="md__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>

    <header class="md-hero">
      <div class="md-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond"><span>All my data</span></p><span class="pill pill--caps">Sample</span></div>
      <h1 class="display md-hero__title"><span class="mask"><span>Your stuff</span></span><span class="mask"><span class="gold">is yours.</span></span></h1>
      <p class="lede md-hero__lede">One ZIP with everything you made in Meet Conroy, and the details we keep about you.</p>
    </header>

    <section class="card card--gold circuit md-pack" aria-labelledby="md-pack-h">
      <div class="md-ring" aria-hidden="true">
        <svg viewBox="0 0 100 100">
          <circle class="md-ring__track" cx="50" cy="50" r="42" pathLength="100" transform="rotate(28.8 50 50)"/>
          <circle class="md-ring__val" cx="50" cy="50" r="42" pathLength="100" transform="rotate(28.8 50 50)"/>
        </svg>
        <span class="md-ring__glow"></span>
        <span class="md-ring__mid">
          <span class="md-ring__zip">${icon('zip', { stroke: 1.6 })}</span>
          <span class="md-ring__pct num tnum"><span data-pct>0</span><small>%</small></span>
          <span class="md-ring__done">${icon('check', { stroke: 2.4 })}</span>
        </span>
      </div>
      <div class="md-pack__text">
        <h2 class="md-pack__h" id="md-pack-h">Your download</h2>
        <p class="md-pack__file" data-file>${esc(zipName)}</p>
        <p class="md-pack__meta tnum" data-meta></p>
      </div>
      <div class="md-pack__progress" role="progressbar" aria-labelledby="md-pack-h" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden>
        <p class="md-pack__now" data-now>Starting…</p>
        <span class="bar"><span></span></span>
      </div>
      <div class="toggle-row md-pack__opt">
        <span id="md-media-l" class="md-pack__optl"><span>Include images and videos</span><span class="md-pack__optsub tnum">${esc(fmtBytes(mediaBytes))} · original files</span></span>
        <button class="switch" type="button" role="switch" aria-checked="true" aria-labelledby="md-media-l" data-media><span class="switch__track"></span></button>
      </div>
      <div class="md-pack__act" data-act>
        <button class="btn btn--gold btn--lg btn--block" type="button" data-prepare>${icon('zip')}<span>Prepare my download</span></button>
      </div>
      <p class="md-pack__foot" data-foot>Built on this device from the sample data. Downloading is free and doesn't use your plan.</p>
      <p class="sr-only" role="status" aria-live="polite" data-live></p>
    </section>

    <section class="md-incl" aria-labelledby="md-incl-h">
      <div class="md-sec-head"><p class="eyebrow">What's included</p><h2 id="md-incl-h">In your ZIP</h2></div>
      <ul class="md-tiles" role="list">
        ${KINDS.map((k, i) => `
        <li class="md-tile" data-kind="${k.id}" data-state="wait" style="--i:${Math.min(i, 5)}">
          <span class="icon-tile">${icon(k.icon)}</span>
          <span class="md-tile__body"><span class="md-tile__name">${esc(k.name)}</span><span class="md-tile__count tnum">${esc(k.count)}</span></span>
          <span class="md-tile__mark" aria-hidden="true">${icon('check', { stroke: 2.6 })}</span>
        </li>`).join('')}
      </ul>
    </section>

    <section class="md-honest" aria-labelledby="md-honest-h">
      <span class="icon-tile icon-tile--lg">${icon('shield')}</span>
      <div class="md-honest__text">
        <h2 class="md-honest__h" id="md-honest-h">Downloading keeps a copy for you. It doesn't delete your account.</h2>
        <p class="md-sub">Everything stays in your account as it is. Want to close your account instead? That's in <a class="link" href="#account">Account</a>.</p>
      </div>
    </section>

    <section class="md-how" aria-labelledby="md-how-h">
      <div class="md-sec-head"><p class="eyebrow">In the real app</p><h2 id="md-how-h">How your export works</h2></div>
      <ol class="md-how__list" role="list">
        <li><span class="md-how__n" aria-hidden="true">1</span><span>We build your ZIP on our server.</span></li>
        <li><span class="md-how__n" aria-hidden="true">2</span><span>You get a secure link that works for a short time. <span class="md-owner">[Owner to fill in: export link lifetime]</span></span></li>
        <li><span class="md-how__n" aria-hidden="true">3</span><span>If it's big, we'll email you or let you know when it's ready.</span></li>
      </ol>
      <p class="md-sub md-how__law">${icon('info')}<span>This is your right to get and move your data under Jamaica's Data Protection Act 2020. In this demo, the ZIP is made right here on your device.</span></p>
    </section>
  </div>`;

  const md = root.querySelector('.md'), pct = root.querySelector('[data-pct]'), val = root.querySelector('.md-ring__val');
  const metaEl = root.querySelector('[data-meta]'), nowEl = root.querySelector('[data-now]'), prog = root.querySelector('.md-pack__progress');
  const bar = prog.querySelector('.bar'), act = root.querySelector('[data-act]'), foot = root.querySelector('[data-foot]');
  const live = root.querySelector('[data-live]'), sw = root.querySelector('[data-media]'), heading = root.querySelector('#md-pack-h');
  const tiles = Object.fromEntries([...root.querySelectorAll('.md-tile')].map(t => [t.dataset.kind, t]));
  let withMedia = true, alive = true, run = 0, unbind = null;
  ctx.onCleanup(() => { alive = false; unbind?.(); });

  fitTitle(root.querySelector('.md-hero__title'));
  const countFiles = m => files.length + (m ? media.length : 0);
  const showEstimate = () => {
    metaEl.textContent = `About ${fmtBytes(textBytes + (withMedia ? mediaBytes : 0))} · ${countFiles(withMedia)} files · ${KINDS.filter(k => withMedia || !k.media).length} kinds of data`;
    KINDS.filter(k => k.media).forEach(k => { tiles[k.id].dataset.state = withMedia ? 'wait' : 'skip'; tiles[k.id].querySelector('.md-tile__count').textContent = withMedia ? k.count : 'Left out · still in Library'; });
  };
  showEstimate();

  const setRing = p => {
    val.style.strokeDasharray = `${(C_LEN * p).toFixed(2)} 100`;
    pct.textContent = Math.round(p * 100);
    bar.style.setProperty('--v', p.toFixed(3));
    prog.setAttribute('aria-valuenow', Math.round(p * 100));
  };
  setRing(0);

  /* ---------------------------------------------------------------- the switch */
  sw.addEventListener('click', () => {
    if (md.dataset.state === 'building') return;
    withMedia = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', withMedia);
    if (md.dataset.state !== 'idle') toIdle(); else showEstimate();
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- states */
  function toIdle() {
    run++; unbind?.(); unbind = null;
    md.dataset.state = 'idle'; md.classList.remove('is-ready');
    heading.textContent = 'Your download';
    prog.hidden = true; setRing(0);
    Object.values(tiles).forEach(t => { t.dataset.state = 'wait'; });
    showEstimate();
    act.innerHTML = `<button class="btn btn--gold btn--lg btn--block" type="button" data-prepare>${icon('zip')}<span>Prepare my download</span></button>`;
    foot.textContent = 'Built on this device from the sample data. Downloading is free and doesn\'t use your plan.';
    act.querySelector('[data-prepare]').addEventListener('click', build, { signal: ctx.signal });
  }
  root.querySelector('[data-prepare]').addEventListener('click', build, { signal: ctx.signal });

  async function build() {
    const my = ++run;
    const quick = ctx.reduceMotion;
    md.dataset.state = 'building'; md.classList.remove('is-ready');
    heading.textContent = 'Packing it up…';
    prog.hidden = false; setRing(0);
    act.innerHTML = ''; foot.textContent = 'You can keep using the app. This takes a few seconds.';
    sw.setAttribute('aria-disabled', 'true');
    live.textContent = 'Preparing your download.';
    const steps = KINDS.filter(k => withMedia || !k.media);
    try {
      const JSZip = await loadJSZip();
      const zip = new JSZip();
      const top = zip.folder(dir);
      for (let i = 0; i < steps.length; i++) {
        const k = steps[i], t0 = performance.now();
        if (!alive || my !== run) return;
        tiles[k.id].dataset.state = 'run';
        nowEl.textContent = `${k.name} · ${i + 1} of ${steps.length}`;
        if (k.media) {
          for (const m of (k.id === 'images' ? images : videos)) {
            const blob = await fetchBlob(m.src);
            top.file(`${k.id}/${slug(m.title)}.${m.src.split('.').pop()}`, blob, { binary: true, compression: 'STORE', date: new Date(`${m.made}T12:00:00-05:00`) });
          }
        } else {
          files.filter(f => f.kind === k.id).forEach(f => top.file(f.name, f.data, { date: new Date() }));
          if (k.id === 'profile') files.filter(f => f.kind === 'root').forEach(f => top.file(f.name, f.data));
        }
        const left = (quick ? 0 : 240) - (performance.now() - t0);
        if (left > 0) await ui.wait(left);
        if (!alive || my !== run) return;
        tiles[k.id].dataset.state = 'done';
        setRing(((i + 1) / steps.length) * .78);
      }
      nowEl.textContent = 'Zipping it all up…';
      const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'DEFLATE', compressionOptions: { level: 6 } },
        m => { if (alive && my === run) setRing(.78 + .22 * (m.percent / 100)); });
      if (!alive || my !== run) return;
      if (!quick) await ui.wait(260);
      ready(blob, Object.values(zip.files).filter(f => !f.dir).length);
    } catch (e) {
      console.error(e);
      if (!alive || my !== run) return;
      md.dataset.state = 'error'; heading.textContent = "Couldn't finish";
      prog.hidden = true;
      foot.textContent = 'Something stopped the download from being made. Check your connection and try again.';
      act.innerHTML = `<button class="btn btn--solid btn--lg btn--block" type="button">${icon('refresh')}<span>Try again</span></button>`;
      act.querySelector('button').addEventListener('click', build, { signal: ctx.signal });
      live.textContent = "Couldn't finish preparing your download.";
    } finally { sw.removeAttribute('aria-disabled'); }
  }

  function ready(blob, n) {
    md.dataset.state = 'ready'; setRing(1);
    heading.textContent = 'Ready.';
    prog.hidden = true;
    metaEl.textContent = `${fmtBytes(blob.size)} · ${plural(n, 'file')} · made just now`;
    void md.offsetWidth; md.classList.add('is-ready');
    act.innerHTML = `${dlButton({ label: 'Download ZIP', variant: 'gold', size: 'lg', block: true })}
      <button class="btn btn--quiet btn--sm md-pack__again" type="button">${icon('refresh')}<span>Prepare it again</span></button>`;
    unbind = bindDownload(act.querySelector('.dl'), async () => ({ filename: zipName, mime: 'application/zip', data: blob }), { name: 'your data ZIP' });
    act.querySelector('.md-pack__again').addEventListener('click', () => { toIdle(); root.querySelector('[data-prepare]')?.focus(); }, { signal: ctx.signal });
    foot.innerHTML = `In the real app this comes as a secure link that works for a short time. <span class="md-owner">[Owner to fill in: export link lifetime]</span>`;
    live.textContent = `Your download is ready. ${fmtBytes(blob.size)}, ${n} files.`;
    ui.haptic([10, 40, 16]);
    requestAnimationFrame(() => act.querySelector('.dl')?.focus({ preventScroll: true }));
  }

  /* ---------------------------------------------------------------- entrance */
  await ctx.launch;
  if (!root.isConnected) return;
  requestAnimationFrame(() => requestAnimationFrame(() => md.classList.add('is-in')));

  /* ================================================================ the files (text): JSON, CSV, TXT, Markdown */
  function buildTextFiles() {
    const out = [], add = (kind, name, d) => out.push({ kind, name, data: d });
    const json = o => JSON.stringify(o, null, 2) + '\n';
    const long = iso => (iso ? data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '');
    const who = m => (m.from === 'conroy' ? 'Conroy' : A.name);
    const H = DEMO.health, BN = DEMO.bottlenecks;

    add('root', 'README.txt', [
      'MEET CONROY · YOUR DATA', '',
      `Prepared ${long(today)} (Jamaica time) for ${A.name}, ${B.name}.`, '',
      'THIS IS SAMPLE DATA',
      `Everything in this ZIP comes from the Meet Conroy demo business, ${B.name}. It is made up.`, '',
      'WHAT IS INSIDE',
      'all-data.json        Everything below in one file, for moving to another app.',
      'profile/             Your name, email, business details, opening hours and prices.',
      'notes/               Smart Notes as Markdown and plain text.',
      'chats/               Your chats with Conroy as text and JSON.',
      'invoices/            Invoices and quotes as CSV and JSON.',
      'clients/             Your client list as CSV (opens in Excel or Google Sheets).',
      'auto-post/           Scheduled posts and drafts, with their captions.',
      'purchases/           The list of things you bought. The files themselves download from Purchases.',
      'reports/             The Monday Bottleneck report and your Business health check.',
      'library/             A list of everything you made.',
      'images/ and videos/  The original files, if you kept them in.', '',
      'A COPY, NOT A DELETE',
      "Downloading keeps a copy for you. It doesn't delete your account.",
      'To delete your account, open Account, then Delete my account.', '',
      'In the real app this ZIP is built on our server and sent through a secure link that works for a short time.',
      '[Owner to fill in: export link lifetime]', '',
    ].join('\r\n'));

    add('root', 'all-data.json', json({
      exported: today, timeZone: data.TZ, sample: true, note: `Demo data for ${B.name}. Made up.`,
      account: A, business: B, hours: DEMO.hours, services: DEMO.services, clients: DEMO.clients, invoices: DEMO.invoices,
      notes: DEMO.notes, chats: [{ title: 'Chat: Sunday post', messages: DEMO.chat }], posts: DEMO.posts,
      purchases: DEMO.purchases.map(({ cover, make, ...p }) => p),
      reports: { mondayBottlenecks: BN, healthCheck: H },
      library: DEMO.library.map(({ id, type, title, made, format }) => ({ id, type, title, made, format })),
    }));

    add('profile', 'profile/account.json', json({ name: A.name, email: A.email, plan: A.plan, usage: A.usage, since: A.since, sample: true }));
    add('profile', 'profile/business.json', json({ ...B, hours: DEMO.hours, sample: true }));
    add('profile', 'profile/prices.csv', csv(DEMO.services.map(s => ({ Service: s.name, 'Price (JMD)': s.price, Minutes: s.mins, Note: s.note }))));
    add('profile', 'profile/opening-hours.txt', data.DAY_ORDER.map(d => `${data.DAY_NAMES[d].padEnd(10)} ${(DEMO.hours[d] || []).map(([a, b]) => `${data.fmtTime(a)} to ${data.fmtTime(b)}`).join(', ') || 'Closed'}`).join('\r\n') + '\r\n(sample hours)\r\n');

    DEMO.notes.forEach(n => {
      const base = `notes/${slug(n.title)}`;
      add('notes', `${base}.md`, `# ${n.title}\n\n*${long(n.made)} · sample note · ${n.backup}*\n\n## Summary\n\n${n.summary.map(x => `- ${x}`).join('\n')}\n\n## Transcript\n\n${n.transcript}\n`);
      add('notes', `${base}.txt`, `${n.title}\r\n${long(n.made)} · sample note\r\n\r\nSUMMARY\r\n${n.summary.map(x => `- ${x}`).join('\r\n')}\r\n\r\nTRANSCRIPT\r\n${n.transcript}\r\n`);
    });

    add('chats', 'chats/sunday-post.txt', `Chat with Conroy: Sunday post\r\n${B.name} · sample chat\r\n\r\n` +
      DEMO.chat.map(m => `${who(m)}: ${m.text}${m.draft ? `\r\n  [Draft caption] ${m.draft.caption}` : ''}`).join('\r\n\r\n') + '\r\n');
    add('chats', 'chats/sunday-post.json', json({ title: 'Chat: Sunday post', sample: true, messages: DEMO.chat }));

    add('invoices', 'invoices/invoices.csv', csv(DEMO.invoices.flatMap(i => i.items.map(l => ({
      Number: i.id, Type: i.status === 'quote' ? 'Quote' : 'Invoice', Client: i.client, Status: i.status, Issued: i.issued, Due: i.due,
      Item: l.desc, Qty: l.qty, 'Price (JMD)': l.price, 'Amount (JMD)': data.lineTotal(l), 'Total (JMD)': data.invoiceTotal(i),
    })))));
    add('invoices', 'invoices/invoices.json', json(DEMO.invoices.map(i => ({ ...i, total: data.invoiceTotal(i), currency: 'JMD', sample: true }))));

    add('clients', 'clients/clients.csv', csv(DEMO.clients.map(c => ({ Name: c.name, Phone: c.phone, 'Last visit': c.last, 'Last service': c.service, Visits: c.visits, Note: c.note }))));

    add('posts', 'auto-post/posts.csv', csv(DEMO.posts.map(p => ({ Date: p.date || '', Time: p.time || '', Platform: p.platform, Status: p.status, Media: data.findLibrary(p.media)?.title || p.media, Caption: p.caption }))));
    add('posts', 'auto-post/captions.txt', DEMO.posts.map(p => `${p.status === 'draft' ? 'DRAFT' : `${data.fmtDate(p.date)} ${data.fmtTime(p.time)}`} · ${p.platform}\r\n${p.caption}`).join('\r\n\r\n') + '\r\n');

    add('purchases', 'purchases/purchases.csv', csv(DEMO.purchases.map(p => ({ Title: p.title, Seller: p.seller, Kind: p.kind, Format: p.format, 'Price (USD)': p.priceUSD, Bought: p.bought,
      Status: p.status === 'confirmed' ? 'Payment confirmed' : 'Waiting for payment', 'Where to get the file': p.status === 'confirmed' ? 'Purchases' : 'Unlocks when payment is confirmed' }))));

    add('reports', 'reports/monday-bottleneck-report.txt', [`MONDAY BOTTLENECK REPORT · week of ${long(BN.week)}`, `${B.name} · sample data`, '',
      ...BN.items.flatMap(b => [`${b.rank}. ${b.title}`, `   ${b.impact}`, ...b.evidence.map(e => `   - ${e}`), `   My fix: ${b.fix}`, ''])].join('\r\n'));
    add('reports', 'reports/business-health-check.txt', [`BUSINESS HEALTH CHECK · ${long(H.ran)}`, `${B.name} · sample data`, '', `Overall score: ${H.score} / 100`,
      ...H.sections.map(s => `  ${s.name}: ${s.score}`), '', 'WHAT I FOUND', ...H.findings.map(f => `- ${f.tone === 'good' ? 'Working well' : 'Fix this'}: ${f.title}. ${f.detail}`), ''].join('\r\n'));
    add('reports', 'library/everything-you-made.csv', csv(DEMO.library.map(i => ({ Title: i.title, Type: i.type, Format: i.format, Made: i.made }))));
    return out;
  }
}
