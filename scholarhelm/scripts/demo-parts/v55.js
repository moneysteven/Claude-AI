  // ======== V55 (Friday 1 January 2027): Helm AI chat, Part 1, the message box ========
  // The same as the real app (app/src/helm/composer/: Composer.tsx, attach.ts, scan.ts, docx.ts, chips.ts,
  // and the wiring in HelmSheet.tsx), in the preview's Helm AI sheet. It replaces the old one-line question
  // box, the "Try asking" chips in the chat, and the "Voice mode" and "Read a notice or booklist" buttons:
  //  - One floating glass bar that grows with the words (up to 6 lines, then it scrolls), with a soft
  //    emerald ring while it has focus.
  //  - "+" opens a glass menu: Take photo, Photo library, Upload file (PDF, Word, text, photos) and Scan
  //    document (the page is found, cropped and straightened on this phone). Students get the three photo
  //    items switched off: "Photos for students come once face blurring is switched on." Pasting a picture
  //    and dropping files on a computer work too.
  //  - Attachments show as rounded chips above the words with a remove button (44 pt), a ring while the
  //    file is prepared on this phone, and tap to preview. At most 5 files, 20 MB each. A photo is drawn
  //    again and saved as a new JPEG, which drops the camera's details (EXIF) and where it was taken.
  //  - Words in a text file or a Word document (.docx) are read on this phone and given to the preview's
  //    answer engine the same way the notice reading already works (V53). This preview has no AI service:
  //    reading a photo or a PDF needs it, so the sheet says so, offers the labelled sample notice, and the
  //    photo or PDF is not sent ("Not sent: ...").
  //  - The microphone: tap to dictate into the box, tap again to stop. The waveform button starts the V53
  //    voice mode; it sits where Send goes while the box is empty.
  //  - One Send button ("Ask") that turns into Stop while Helm AI answers.
  //  - On an empty chat, suggestion chips for the role and the time of day (Jamaica time) sit above the bar.
  // Nothing added here is kept or sent anywhere.
  const V55 = { files: [], menu: false, err: "", errT: 0, preview: null, dictating: false, rec: null, note: false, root: null, seq: 0, drag: 0 };
  const V55_MAX_FILES = 5, V55_MAX_BYTES = 20 * 1024 * 1024, V55_DOC_MAX = 6000, V55_LINES = 6, V55_PHOTO_MAX = 2048;
  // The same words as app/src/lib/strings.chat.ts (and the helm and s4 lines the box uses).
  const V55_T = {
    add: "Add a photo or file", addMenu: "Add to your message", takePhoto: "Take photo", library: "Photo library", upload: "Upload file",
    uploadHint: "PDF, Word or text", scan: "Scan document", scanHint: "Finds the page, crops and straightens it",
    studentPhotosLater: "Photos for students come once face blurring is switched on.", dictate: "Dictate", dictateStop: "Stop dictating",
    dictating: "Listening. Tap the microphone again to stop.", drop: "Drop files to add them", attachments: "Attached files",
    remove: (n) => `Remove ${n}`, preview: (n) => `Preview ${n}`, preparing: (n, p) => `Preparing ${n}, ${p}%`, previewTitle: "Attached file",
    close: "Close", removeFile: "Remove file", scanned: "Scanned: page found, cropped and straightened.",
    scannedWhole: "No clear page edges were found, so the whole photo is kept (levels evened out).", useOriginal: "Use the original photo",
    useScan: "Use the scan", cleaned: "Location and camera details were removed from this photo on your phone.",
    wordsRead: (n) => `Words read on your phone: ${n}.`, noPreview: "No preview for this kind of file.",
    err: {
      too_many: () => "You can add up to 5 files to one message.", too_big: (n) => `${n} is over 20 MB. Choose a smaller file.`,
      wrong_type: (n) => `${n} cannot be added. Add a photo, a PDF, a Word document or a text file.`,
      old_word: (n) => `${n} is an old Word file (.doc). Save it as .docx in Word and add it again.`,
      photo_student: () => "Students cannot add photos yet. You can add a PDF, a Word document or a text file.",
      unreadable: (n) => `${n} could not be read. Try another copy of the file.`,
    },
    notSent: (names) => `Not sent: ${names}. Reading photos and PDFs needs the AI service, which is not switched on yet.`,
    suggested: "Try asking", askLabel: "Your question", askPlaceholder: "Ask Helm AI", ask: "Ask", stop: "Stop", voice: "Voice mode",
    needsService: "Reading the words in a photo or PDF needs the AI service, which is not switched on yet. Text files and Word documents are read on your phone. You can also try the sample notice to see how it works. Nothing you pick is kept.",
    useSample: "Try the sample notice", docAsk: "Make a checklist from this",
  };
  const V55_I = {
    plus: '<path d="M5 12h14M12 5v14"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    images: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    fileUp: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M12 12v6"/><path d="m15 15-3-3-3 3"/>',
    scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
    wave: '<path d="M2 10v3M6 6v11M10 3v18M14 8v7M18 5v13M22 10v3"/>',
    up: '<path d="m5 12 7-7 7 7M12 19V5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8M16 13H8M16 17H8"/>',
  };
  const v55Svg = (k, size, w, cls) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"${cls ? ` class="${cls}"` : ""}>${V55_I[k]}</svg>`;
  const v55Esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const v55Rec = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;

  // ---------- Suggestion chips by role and time of day (app/src/helm/composer/chips.ts) ----------
  // Only questions this preview already answers; the time's order first, then the role's own list; at most 6.
  const V55_ORDER = {
    parent: { morning: ["My morning brief", "When is the bus coming?", "What homework is due?", "How is my child doing?"],
      afternoon: ["What homework is due?", "How is my child doing?", "Explain fractions simply", "Draft a message to the teacher"],
      evening: ["What homework is due?", "How is my child doing?", "Draft a message to the teacher", "Plan my week"] },
    student: { morning: ["My morning brief", "What's due?", "Quiz me on my weak subjects", "Plan my week"],
      afternoon: ["What's due?", "Help me with fractions step by step", "Quiz me on my weak subjects", "Plan my week"],
      evening: ["What's due?", "Quiz me on my weak subjects", "Help me with fractions step by step", "Plan my week"] },
    teacher: { morning: ["My morning brief", "Who missed 3+ days?", "Who is below 55% in Maths?", "Write a parent note"],
      afternoon: ["Who is below 55% in Maths?", "Who missed 3+ days?", "Draft a report card comment", "Write a parent note"],
      evening: ["Prepare tomorrow", "Draft a report card comment", "Who is below 55% in Maths?", "Who missed 3+ days?"] },
    admin: { morning: ["My morning brief", "Attendance today", "Bus status", "Show the early warning list"],
      afternoon: ["Attendance today", "Show the early warning list", "Attendance trend", "Bus status"],
      evening: ["Attendance trend", "Show the early warning list", "Attendance today", "Prepare the weekly report"] },
  };
  function v55Minutes() {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Jamaica", hour: "numeric", minute: "numeric", hour12: false }).formatToParts(new Date());
    const g = (t) => Number((p.find((x) => x.type === t) || {}).value || 0);
    return (g("hour") % 24) * 60 + g("minute");
  }
  const v55DayPart = (m) => (m < 12 * 60 ? "morning" : m < 17 * 60 ? "afternoon" : "evening");
  function v55Chips(role) {
    const own = V37_Q[role] || [];
    return [...new Set([...(V55_ORDER[role] || {})[v55DayPart(v55Minutes())] || [], ...own])].filter((q) => own.includes(q)).slice(0, 6);
  }

  // ---------- What happens to a file (app/src/helm/composer/attach.ts) ----------
  function v55Classify(f, student, count) {
    if (count >= V55_MAX_FILES) return "too_many";
    if (f.size > V55_MAX_BYTES) return "too_big";
    if (/^image\//.test(f.type)) return student ? "photo_student" : "image";
    if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) return "pdf";
    if (/\.docx$/i.test(f.name) || f.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return "word";
    if (/\.doc$/i.test(f.name) || f.type === "application/msword") return "old_word";
    if (f.type === "text/plain" || /\.txt$/i.test(f.name)) return "text";
    return "wrong_type";
  }
  const v55Refused = (k) => !["image", "pdf", "word", "text"].includes(k);
  const v55Tidy = (t) => t.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").trim().slice(0, V55_DOC_MAX);
  function v55JoinDocs(list) {
    const w = list.filter((a) => a.state === "ready" && a.text);
    if (!w.length) return null;
    const text = w.length === 1 ? w[0].text : w.map((a) => `${a.name}\n${a.text}`).join("\n\n");
    return { name: w.map((a) => a.name).join(", ").slice(0, 80), text: text.slice(0, V55_DOC_MAX) };
  }
  const v55NeedsService = (list) => list.filter((a) => a.state === "ready" && (a.kind === "image" || a.kind === "pdf"));

  // The words of a Word document (.docx, a zip holding word/document.xml), read with the browser's own
  // DecompressionStream (app/src/helm/composer/docx.ts). Old .doc files are refused before this.
  const v55u16 = (b, o) => b[o] | (b[o + 1] << 8);
  const v55u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  async function v55Inflate(data) {
    const ds = new DecompressionStream("deflate-raw"), w = ds.writable.getWriter();
    w.write(data).catch(() => undefined); w.close().catch(() => undefined);
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  async function v55Unzip(zip, name) {
    let eocd = -1;
    for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) if (v55u32(zip, i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) return null;
    const count = v55u16(zip, eocd + 10);
    let at = v55u32(zip, eocd + 16);
    for (let n = 0; n < count && at + 46 <= zip.length; n++) {
      if (v55u32(zip, at) !== 0x02014b50) return null;
      const method = v55u16(zip, at + 10), csize = v55u32(zip, at + 20), nlen = v55u16(zip, at + 28), xlen = v55u16(zip, at + 30), clen = v55u16(zip, at + 32);
      const local = v55u32(zip, at + 42), fname = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nlen));
      if (fname === name) {
        if (v55u32(zip, local) !== 0x04034b50) return null;
        const start = local + 30 + v55u16(zip, local + 26) + v55u16(zip, local + 28), body = zip.subarray(start, start + csize);
        if (method === 0) return body;
        if (method === 8) return v55Inflate(body);
        return null;
      }
      at += 46 + nlen + xlen + clen;
    }
    return null;
  }
  const V55_ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  const v55DocxText = (xml) => xml.replace(/<w:tab\/>/g, " ").replace(/<w:br\/>/g, "\n").replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => V55_ENT[e]).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/[^\S\n]+/g, " ").split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  async function v55ReadWords(f, kind) {
    let raw;
    if (kind === "text") raw = await f.text();
    else { const xml = await v55Unzip(new Uint8Array(await f.arrayBuffer()), "word/document.xml"); raw = xml ? v55DocxText(new TextDecoder().decode(xml)) : null; }
    if (raw == null) return null;
    const t = v55Tidy(raw);
    return t.length >= 10 ? t : null;
  }

  // ---------- Photos: drawn again (no EXIF), and "Scan document" (app/src/helm/composer/scan.ts) ----------
  const v55Grey = (p) => { const g = new Uint8Array(p.width * p.height); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (p.data[j] * 77 + p.data[j + 1] * 150 + p.data[j + 2] * 29) >> 8; return g; };
  function v55Otsu(grey) {
    const hist = new Array(256).fill(0); for (const v of grey) hist[v]++;
    const total = grey.length; let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, best = 0, at = 127;
    for (let t = 0; t < 256; t++) {
      wB += hist[t]; if (!wB) continue; const wF = total - wB; if (!wF) break;
      sumB += t * hist[t]; const mB = sumB / wB, mF = (sum - sumB) / wF, between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; at = t; }
    }
    return at;
  }
  function v55Largest(grey, w, h, th) {
    const seen = new Uint8Array(w * h), stack = new Int32Array(w * h);
    let bestStart = -1, bestSize = 0;
    const nbs = (i) => { const x = i % w; return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]; };
    for (let s = 0; s < w * h; s++) {
      if (seen[s] || grey[s] <= th) continue;
      let top = 0, size = 0; stack[top++] = s; seen[s] = 1;
      while (top) { const i = stack[--top]; size++; for (const n of nbs(i)) if (n >= 0 && n < w * h && !seen[n] && grey[n] > th) { seen[n] = 1; stack[top++] = n; } }
      if (size > bestSize) { bestSize = size; bestStart = s; }
    }
    const mask = new Uint8Array(w * h);
    if (bestStart < 0) return { mask, size: 0 };
    let top = 0; stack[top++] = bestStart; mask[bestStart] = 1;
    while (top) { const i = stack[--top]; for (const n of nbs(i)) if (n >= 0 && n < w * h && !mask[n] && grey[n] > th) { mask[n] = 1; stack[top++] = n; } }
    return { mask, size: bestSize };
  }
  const v55Area = (q) => { let a = 0; for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; a += p.x * n.y - n.x * p.y; } return Math.abs(a) / 2; };
  function v55FindPage(p) {
    const { width: w, height: h } = p, grey = v55Grey(p), { mask, size } = v55Largest(grey, w, h, v55Otsu(grey));
    if (size < w * h * 0.15) return null;
    let tl = { x: 0, y: 0, v: Infinity }, br = { x: 0, y: 0, v: -Infinity }, tr = { x: 0, y: 0, v: -Infinity }, bl = { x: 0, y: 0, v: Infinity };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      const s = x + y, d = x - y;
      if (s < tl.v) tl = { x, y, v: s }; if (s > br.v) br = { x, y, v: s }; if (d > tr.v) tr = { x, y, v: d }; if (d < bl.v) bl = { x, y, v: d };
    }
    const q = [{ x: tl.x, y: tl.y }, { x: tr.x + 1, y: tr.y }, { x: br.x + 1, y: br.y + 1 }, { x: bl.x, y: bl.y + 1 }], area = v55Area(q);
    if (area < w * h * 0.15 || size < area * 0.8) return null;
    if (area > w * h * 0.97) return null;
    return q;
  }
  function v55Homography(W, H, q) {
    const src = [[0, 0], [W, 0], [W, H], [0, H]], A = [];
    for (let i = 0; i < 4; i++) { const [x, y] = src[i], u = q[i].x, v = q[i].y; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]); A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]); }
    for (let c = 0; c < 8; c++) {
      let piv = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      [A[c], A[piv]] = [A[piv], A[c]];
      const d = A[c][c]; if (Math.abs(d) < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
      for (let k = c; k < 9; k++) A[c][k] /= d;
      for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c]; if (f) for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; }
    }
    return [...A.map((row) => row[8]), 1];
  }
  const v55Dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function v55PageSize(q, max) {
    let w = Math.max(v55Dist(q[0], q[1]), v55Dist(q[3], q[2])), h = Math.max(v55Dist(q[0], q[3]), v55Dist(q[1], q[2]));
    const k = Math.min(1, max / Math.max(w, h));
    return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
  }
  function v55Warp(src, q, W, H) {
    const m = v55Homography(W, H, q), out = new Uint8ClampedArray(W * H * 4), sw = src.width, sh = src.height, s = src.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const X = x + 0.5, Y = y + 0.5, z = m[6] * X + m[7] * Y + m[8];
      const u = (m[0] * X + m[1] * Y + m[2]) / z - 0.5, v = (m[3] * X + m[4] * Y + m[5]) / z - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(u))), y0 = Math.max(0, Math.min(sh - 1, Math.floor(v)));
      const x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
      const fx = Math.max(0, Math.min(1, u - x0)), fy = Math.max(0, Math.min(1, v - y0)), o = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) {
        const a = s[(y0 * sw + x0) * 4 + c], b = s[(y0 * sw + x1) * 4 + c], cc = s[(y1 * sw + x0) * 4 + c], d = s[(y1 * sw + x1) * 4 + c];
        out[o + c] = (a * (1 - fx) + b * fx) * (1 - fy) + (cc * (1 - fx) + d * fx) * fy;
      }
      out[o + 3] = 255;
    }
    return { data: out, width: W, height: H };
  }
  // Each colour is stretched on its own (2nd to 98th percentile), so warm paper reads neutral white.
  function v55Enhance(p) {
    const n = p.width * p.height, lo = [0, 0, 0], hi = [255, 255, 255];
    for (let c = 0; c < 3; c++) {
      const hist = new Array(256).fill(0); for (let i = c; i < p.data.length; i += 4) hist[p.data[i]]++;
      let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * 0.02) { lo[c] = v; break; } }
      acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= n * 0.02) { hi[c] = v; break; } }
    }
    if ([0, 1, 2].every((c) => hi[c] - lo[c] < 16)) return p;
    const k = [0, 1, 2].map((c) => (hi[c] - lo[c] < 16 ? 1 : 255 / (hi[c] - lo[c]))), out = new Uint8ClampedArray(p.data.length);
    for (let i = 0; i < p.data.length; i += 4) { for (let c = 0; c < 3; c++) out[i + c] = (p.data[i + c] - lo[c]) * k[c]; out[i + 3] = 255; }
    return { data: out, width: p.width, height: p.height };
  }
  // Each corner moves a little towards the middle, so no sliver of desk is left along the edges.
  function v55Inset(q, by) {
    const cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
    return q.map((c) => ({ x: c.x + (cx - c.x) * by * 2, y: c.y + (cy - c.y) * by * 2 }));
  }
  function v55Shrink(p, max) {
    const k = Math.min(1, max / Math.max(p.width, p.height));
    if (k === 1) return { px: p, k };
    const w = Math.max(1, Math.round(p.width * k)), h = Math.max(1, Math.round(p.height * k)), out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = Math.min(p.width - 1, Math.floor(x / k)), sy = Math.min(p.height - 1, Math.floor(y / k));
      out.set(p.data.subarray((sy * p.width + sx) * 4, (sy * p.width + sx) * 4 + 4), (y * w + x) * 4);
    }
    return { px: { data: out, width: w, height: h }, k };
  }
  function v55ScanPixels(p, max) {
    const { px: small, k } = v55Shrink(p, 400), q = v55FindPage(small);
    if (!q) return { px: v55Enhance(p), found: false };
    const full = v55Inset(q.map((c) => ({ x: c.x / k, y: c.y / k })), 0.012), { w, h } = v55PageSize(full, max || 1600);
    return { px: v55Enhance(v55Warp(p, full, w, h)), found: true };
  }
  const v55Canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const v55Jpeg = (c) => new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error("encode"))), "image/jpeg", 0.88));
  async function v55CleanPhoto(blob, step) {
    const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
    step(0.4);
    const k = Math.min(1, V55_PHOTO_MAX / Math.max(bmp.width, bmp.height)), c = v55Canvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(bmp, 0, 0, c.width, c.height); if (bmp.close) bmp.close();
    const out = await v55Jpeg(c);
    step(0.7);
    return { blob: out, pixels: () => { const d = g.getImageData(0, 0, c.width, c.height); return { data: d.data, width: d.width, height: d.height }; } };
  }
  async function v55ScanPhoto(blob, step) {
    const clean = await v55CleanPhoto(blob, (p) => step(p * 0.6)), { px, found } = v55ScanPixels(clean.pixels());
    step(0.85);
    const c = v55Canvas(px.width, px.height);
    c.getContext("2d").putImageData(new ImageData(px.data, px.width, px.height), 0, 0);
    return { blob: await v55Jpeg(c), found, original: clean.blob };
  }

  // ---------- The box ----------
  const v55Student = () => v37Role() === "student";
  const v55Q = (sel) => V55.root && V55.root.querySelector(sel);
  const v55Box = () => v55Q(".v55-input");
  function v55Build() {
    const el = document.createElement("div");
    el.className = "v55"; el.setAttribute("data-helm-composer", "");
    el.innerHTML = `<div class="v55-tutor"></div><div class="v55-chipslot"></div>
      <div class="v55-anchor"><div class="v55-menuslot"></div>
        <form class="v55-bar sh-glass v55-g" data-focus-ring="" novalidate>
          <ul class="v55-files" aria-label="${V55_T.attachments}" data-helm-files="" hidden></ul>
          <div class="v55-row">
            <button type="button" class="v55-btn v55-plus" aria-label="${V55_T.add}" aria-haspopup="menu" aria-expanded="false" data-helm-attach="">${v55Svg("plus", 20, 2.2)}</button>
            <label for="v55-q" class="v53-sr">${V55_T.askLabel}</label>
            <textarea id="v55-q" class="v55-input v37-input sh-helm-input" rows="1" maxlength="500" autocomplete="off" enterkeyhint="send" placeholder="${V55_T.askPlaceholder}"></textarea>
            <button type="button" class="v55-btn v55-mic" aria-pressed="false" aria-label="${V55_T.dictate}" data-helm-mic="" hidden>${v55Svg("mic", 20, 2.2)}</button>
            <button type="button" class="v55-btn v55-voice" aria-label="${V55_T.voice}" data-helm-voice-open="" hidden>${v55Svg("wave", 20, 2.2)}</button>
            <button type="submit" class="v55-btn v55-send v37-send" data-state="send" data-helm-send="" aria-label="${V55_T.ask}">
              <span class="v55-send-bg" aria-hidden="true"></span><span class="v55-stop-bg" aria-hidden="true"></span>
              ${v55Svg("up", 20, 2.5, "v55-ico v55-ico-send")}<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" class="v55-ico v55-ico-stop"><rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor"/></svg>
            </button>
          </div>
        </form></div>
      <p class="v55-error" role="status" data-helm-attach-error="" hidden></p>
      <div class="v55-noteslot"></div>
      <input type="file" accept="image/*" capture="environment" class="v53-sr" tabindex="-1" aria-hidden="true" data-helm-camera="" data-v55-in="camera">
      <input type="file" accept="image/*" multiple class="v53-sr" tabindex="-1" aria-hidden="true" data-helm-library="" data-v55-in="library">
      <input type="file" id="v53-file" multiple class="v53-sr" tabindex="-1" aria-hidden="true" data-helm-file="" data-v55-in="upload">
      <input type="file" accept="image/*" capture="environment" class="v53-sr" tabindex="-1" aria-hidden="true" data-helm-scan="" data-v55-in="scan">`;
    const box = el.querySelector(".v55-input");
    box.addEventListener("input", () => { v55Grow(); v55Update(); });
    box.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); v55Send(); } });
    box.addEventListener("paste", (e) => { const got = Array.from((e.clipboardData && e.clipboardData.files) || []); if (!got.length) return; e.preventDefault(); v55Add(got); });
    el.querySelector(".v55-bar").addEventListener("submit", (e) => { e.preventDefault(); if (!V37.busy) v55Send(); });
    el.querySelectorAll("[data-v55-in]").forEach((inp) => inp.addEventListener("change", (e) => {
      // The V53 reader listens for #v53-file on the page; this box reads the file instead.
      e.stopPropagation();
      v55Add(inp.files, inp.dataset.v55In === "scan"); inp.value = "";
    }));
    return el;
  }
  function v55Grow() {
    const el = v55Box(); if (!el) return;
    el.style.height = "auto";
    const cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight) || 24, pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const max = lh * V55_LINES + pad;
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max + 1 ? "auto" : "hidden";
  }
  function v55SetValue(v) { const el = v55Box(); if (!el) return; el.value = v; v55Grow(); v55Update(); }

  // Everything that depends on the state: called after each redraw of the sheet and each change here.
  function v55Update() {
    if (!V55.root) return;
    const busy = !!V37.busy, off = V37.left <= 0, role = v37Role() || "parent";
    const ready = V55.files.filter((f) => f.state === "ready"), preparing = V55.files.some((f) => f.state === "preparing");
    const box = v55Box(), has = !!box.value.trim() || ready.length > 0;
    const R = v55Rec(), voiceOn = typeof V53 !== "undefined" && !!V53.voice;
    const showVoice = !!R && !voiceOn && !busy && !has && !V55.dictating;
    box.disabled = off;
    box.placeholder = V55.dictating ? V55_T.dictating : V55_T.askPlaceholder;
    const plus = v55Q(".v55-plus");
    plus.disabled = off || V55.files.length >= V55_MAX_FILES; plus.setAttribute("aria-expanded", String(V55.menu));
    const mic = v55Q(".v55-mic");
    mic.hidden = !R; mic.disabled = off || busy; mic.setAttribute("aria-pressed", String(V55.dictating)); mic.setAttribute("aria-label", V55.dictating ? V55_T.dictateStop : V55_T.dictate);
    const voice = v55Q(".v55-voice"); voice.hidden = !showVoice; voice.disabled = off;
    const send = v55Q(".v55-send");
    send.hidden = showVoice;
    send.type = busy ? "button" : "submit";
    send.dataset.state = busy ? "stop" : "send";
    send.setAttribute("aria-label", busy ? V55_T.stop : V55_T.ask);
    if (busy) { send.setAttribute("data-v37-stop", ""); send.setAttribute("data-helm-stop", ""); send.removeAttribute("data-helm-send"); }
    else { send.removeAttribute("data-v37-stop"); send.removeAttribute("data-helm-stop"); send.setAttribute("data-helm-send", ""); }
    send.disabled = !busy && (off || preparing || !has);
    // Upload: photos too, except for students (face blurring first).
    v55Q("#v53-file").setAttribute("accept", v55Student()
      ? ".pdf,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,text/plain"
      : ".pdf,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,text/plain,image/*");
    // Suggestion chips: an empty chat only.
    const chipSlot = v55Q(".v55-chipslot"), empty = V37.turns.length === 0, list = empty ? v55Chips(role) : [];
    const key = list.join("\n") + `|${busy || off}`;
    if (chipSlot.dataset.key !== key) {
      chipSlot.dataset.key = key;
      chipSlot.innerHTML = list.length ? `<section class="v55-chips-wrap" aria-labelledby="v55-suggested"><h3 id="v55-suggested" class="v53-sr">${V55_T.suggested}</h3>
        <ul class="v55-chips" data-helm-chips="">${list.map((q) => `<li><button type="button" class="sh-helm-chip" data-v37-ask="${v55Esc(q)}"${busy || off ? " disabled" : ""}>${v55Esc(q)}</button></li>`).join("")}</ul></section>` : "";
    }
    // The "+" menu.
    const menuSlot = v55Q(".v55-menuslot");
    if (V55.menu && !menuSlot.firstChild) {
      const st = v55Student(), dis = st ? " disabled" : "";
      menuSlot.innerHTML = `<div class="v55-menu sh-glass v55-g" role="menu" aria-label="${V55_T.addMenu}" data-helm-add-menu="">
        <button type="button" role="menuitem" class="v55-item"${dis} data-v55-pick="camera" data-helm-add="camera">${v55Svg("camera", 20)}<span>${V55_T.takePhoto}</span></button>
        <button type="button" role="menuitem" class="v55-item"${dis} data-v55-pick="library" data-helm-add="library">${v55Svg("images", 20)}<span>${V55_T.library}</span></button>
        <button type="button" role="menuitem" class="v55-item" data-v55-pick="upload" data-helm-add="upload">${v55Svg("fileUp", 20)}<span>${V55_T.upload}<small>${V55_T.uploadHint}</small></span></button>
        <button type="button" role="menuitem" class="v55-item"${dis} data-v55-pick="scan" data-helm-add="scan">${v55Svg("scan", 20)}<span>${V55_T.scan}<small>${V55_T.scanHint}</small></span></button>
        ${st ? `<p class="v55-menu-note" data-helm-student-photos="">${V55_T.studentPhotosLater}</p>` : ""}</div>`;
    } else if (!V55.menu && menuSlot.firstChild) menuSlot.innerHTML = "";
    // The chips of the files.
    v55DrawFiles();
    const err = v55Q(".v55-error"); err.hidden = !V55.err; err.textContent = V55.err;
    // The AI service note, with the labelled sample notice.
    const noteSlot = v55Q(".v55-noteslot");
    if (V55.note && !noteSlot.firstChild) noteSlot.innerHTML = `<div class="v37-note v55-note" role="status" data-helm-doc-note=""><p>${V55_T.needsService}</p><button type="button" class="btn gray small" data-v53-sample="" data-helm-sample="">${V55_T.useSample}</button></div>`;
    else if (!V55.note && noteSlot.firstChild) noteSlot.innerHTML = "";
  }
  const v55Ext = (f) => ((/\.([a-z0-9]{1,5})$/i.exec(f.name) || [])[1] || f.kind).toUpperCase();
  function v55Ring(p) {
    const r = 14, c = 2 * Math.PI * r;
    return `<svg class="v55-ring" viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><circle cx="18" cy="18" r="${r}" class="v55-ring-track"/><circle cx="18" cy="18" r="${r}" class="v55-ring-fill" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.max(0.05, Math.min(1, p)))}" transform="rotate(-90 18 18)"/></svg>`;
  }
  function v55ThumbHtml(f) {
    return `${f.url && f.kind === "image" ? `<img src="${f.url}" alt="" draggable="false">` : `<span class="v55-doc">${v55Svg("file", 20)}<span>${v55Esc(v55Ext(f))}</span></span>`}${f.state === "preparing" ? v55Ring(f.progress) : ""}`;
  }
  function v55DrawFiles() {
    const ul = v55Q(".v55-files"); if (!ul) return;
    ul.hidden = !V55.files.length;
    const keep = new Set(V55.files.map((f) => String(f.id)));
    ul.querySelectorAll(":scope > li").forEach((li) => { if (!keep.has(li.dataset.id)) li.remove(); });
    for (const f of V55.files) {
      let li = ul.querySelector(`:scope > li[data-id="${f.id}"]`);
      const label = f.state === "preparing" ? V55_T.preparing(f.name, Math.round(f.progress * 100)) : V55_T.preview(f.name);
      const sig = `${f.state}|${f.progress}|${f.url || ""}`;
      if (!li) {
        li = document.createElement("li"); li.className = "v55-file"; li.dataset.id = String(f.id); li.setAttribute("data-helm-chip", f.kind);
        li.innerHTML = `<button type="button" class="v55-thumb" data-v55-preview="${f.id}"></button><button type="button" class="v55-x" data-v55-remove="${f.id}" aria-label="${v55Esc(V55_T.remove(f.name))}" data-helm-remove=""><span>${v55Svg("x", 12, 3)}</span></button>`;
        ul.appendChild(li);
      }
      li.dataset.state = f.state;
      const b = li.querySelector(".v55-thumb");
      b.setAttribute("aria-label", label);
      if (b.dataset.sig !== sig) { b.dataset.sig = sig; b.innerHTML = v55ThumbHtml(f); }
    }
  }
  function v55Patch(id, p) { const f = V55.files.find((x) => x.id === id); if (f) Object.assign(f, p); v55Update(); if (V55.preview === id) v55DrawPreview(); }
  function v55Refuse(r, name) {
    V55.err = V55_T.err[r](name); clearTimeout(V55.errT);
    V55.errT = setTimeout(() => { V55.err = ""; v55Update(); }, 8000);
  }
  async function v55Prepare(a, f, scan) {
    const step = (p) => v55Patch(a.id, { progress: p });
    try {
      if (a.kind === "image") {
        if (scan) {
          const s = await v55ScanPhoto(f, step);
          v55Patch(a.id, { state: "ready", progress: 1, blob: s.blob, url: URL.createObjectURL(s.blob), scanned: true, pageFound: s.found, original: { blob: s.original, url: URL.createObjectURL(s.original) } });
        } else {
          const c = await v55CleanPhoto(f, step);
          v55Patch(a.id, { state: "ready", progress: 1, blob: c.blob, url: URL.createObjectURL(c.blob) });
        }
      } else if (a.kind === "text" || a.kind === "word") {
        step(0.5);
        const text = await v55ReadWords(f, a.kind);
        if (!text) { v55Refuse("unreadable", a.name); v55Patch(a.id, { state: "failed", progress: 1 }); return; }
        v55Patch(a.id, { state: "ready", progress: 1, text, blob: f });
      } else v55Patch(a.id, { state: "ready", progress: 1, blob: f });
    } catch (_) {
      v55Refuse("unreadable", a.name); v55Patch(a.id, { state: "failed", progress: 1 });
    }
  }
  function v55Add(list, scan) {
    if (!list || !V55.root) return;
    V55.err = "";
    const student = v55Student(), added = [];
    let count = V55.files.length, service = false;
    for (const f of Array.from(list)) {
      const k = v55Classify(f, student, count);
      if (v55Refused(k)) { v55Refuse(k, f.name); if (k === "too_many") break; continue; }
      const a = { id: ++V55.seq, name: f.name.slice(0, 80) || "file", kind: k, size: f.size, state: "preparing", progress: 0.08 };
      added.push([a, f]); count++;
      if (k === "image" || k === "pdf") service = true;
    }
    if (added.length) {
      V55.files.push(...added.map((x) => x[0]));
      if (service) V55.note = true;
    }
    v55Update();
    for (const [a, f] of added) v55Prepare(a, f, !!scan && a.kind === "image");
  }
  const v55Revoke = (f) => { if (f.url) URL.revokeObjectURL(f.url); if (f.original) URL.revokeObjectURL(f.original.url); };
  function v55Remove(id) {
    const f = V55.files.find((x) => x.id === id); if (f) v55Revoke(f);
    V55.files = V55.files.filter((x) => x.id !== id);
    v55ClosePreview(); v55Update();
    const b = v55Box(); if (b) b.focus({ preventScroll: true });
  }
  function v55Swap(id) {
    const f = V55.files.find((x) => x.id === id);
    if (!f || !f.original || !f.blob || !f.url) return;
    const cur = { blob: f.blob, url: f.url };
    f.blob = f.original.blob; f.url = f.original.url; f.original = cur; f.scanned = !f.scanned;
    v55Update(); v55DrawPreview();
  }

  // The preview of a file: a glass card over the chat.
  function v55OpenPreview(id) { V55.preview = id; v55DrawPreview(); }
  function v55ClosePreview() { V55.preview = null; const d = document.getElementById("v55-pv"); if (d) { try { if (d.open) d.close(); } catch (_) { /* closed */ } d.remove(); } }
  function v55DrawPreview() {
    const f = V55.files.find((x) => x.id === V55.preview); if (!f || !V55.root) return v55ClosePreview();
    let d = document.getElementById("v55-pv"), fresh = false;
    if (!d) {
      d = document.createElement("dialog"); d.id = "v55-pv"; d.className = "v55-preview sh-glass v55-g"; d.setAttribute("aria-labelledby", "v55-pv-t"); d.setAttribute("data-helm-preview", "");
      d.addEventListener("cancel", (e) => { e.preventDefault(); v55ClosePreview(); });
      V55.root.appendChild(d); fresh = true;
    }
    const words = f.text ? f.text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0;
    d.innerHTML = `<h2 id="v55-pv-t" class="v53-sr">${V55_T.previewTitle}</h2><p class="v55-pv-name">${v55Esc(f.name)}</p>
      ${f.url && f.kind === "image" ? `<img src="${f.url}" alt="${v55Esc(f.name)}" class="v55-pv-img" data-helm-preview-img="">` : f.text ? `<pre class="v55-pv-text">${v55Esc(f.text.slice(0, 600))}</pre>` : `<p class="v55-pv-note">${V55_T.noPreview}</p>`}
      ${f.kind === "image" && f.state === "ready" ? `<p class="v55-pv-note" data-helm-preview-note="">${f.scanned ? (f.pageFound ? V55_T.scanned : V55_T.scannedWhole) : ""} ${V55_T.cleaned}</p>` : ""}
      ${f.text ? `<p class="v55-pv-note">${V55_T.wordsRead(words)}</p>` : ""}
      <div class="v55-pv-row">${f.original ? `<button type="button" class="v55-pill" data-v55-swap="${f.id}" data-helm-swap="">${f.scanned ? V55_T.useOriginal : V55_T.useScan}</button>` : ""}
        <button type="button" class="v55-pill" data-v55-remove="${f.id}">${V55_T.removeFile}</button>
        <button type="button" class="v55-pill v55-pill-main" data-v55-pv-close="">${V55_T.close}</button></div>`;
    if (fresh) { try { d.showModal(); } catch (_) { d.setAttribute("open", ""); } const c = d.querySelector("[data-v55-pv-close]"); if (c) c.focus(); }
  }

  // Dictation: tap to start, tap again to stop; the words go into the box as they are heard.
  function v55Dictate() {
    const R = v55Rec(); if (!R) return;
    if (V55.rec) { V55.rec.stop(); return; }
    const r = new R(); r.lang = "en-JM"; r.interimResults = true; r.continuous = true;
    const base = v55Box().value.trim();
    r.onresult = (e) => {
      const heard = Array.from(e.results).map((x) => (x[0] && x[0].transcript) || "").join(" ").replace(/\s+/g, " ").trim();
      v55SetValue(base && heard ? `${base} ${heard}` : base || heard);
    };
    r.onend = () => { V55.rec = null; V55.dictating = false; v55Update(); const b = v55Box(); if (b) b.focus({ preventScroll: true }); };
    r.onerror = () => { V55.rec = null; V55.dictating = false; v55Update(); };
    V55.rec = r; V55.dictating = true; v55Update();
    try { r.start(); } catch (_) { V55.rec = null; V55.dictating = false; v55Update(); }
  }
  const v55StopDictating = () => { if (V55.rec) try { V55.rec.stop(); } catch (_) { /* stopped */ } };

  // Send: text and Word words go to the preview's answer engine as a notice (V53); photos and PDFs are not sent.
  function v55Send() {
    const box = v55Box(); if (!box) return;
    const ready = V55.files.filter((f) => f.state === "ready"), preparing = V55.files.some((f) => f.state === "preparing");
    const text = box.value;
    if (V37.busy || V37.left <= 0 || preparing || !(text.trim() || ready.length)) return;
    v55StopDictating();
    V55.note = false;
    const send = v55Q(".v55-send"); send.removeAttribute("data-pulse"); void send.offsetWidth; send.setAttribute("data-pulse", "");
    const doc = v55JoinDocs(ready), skipped = v55NeedsService(ready);
    const q = text.trim() || (V55.files.length ? V55_T.docAsk : "");
    V55.files.forEach(v55Revoke); V55.files = []; v55ClosePreview();
    box.value = ""; v55Grow();
    if (skipped.length) V37.turns.push({ id: ++V37.seq, who: "note", text: V55_T.notSent(skipped.map((f) => f.name).join(", ")) });
    if (q && doc) {
      const at = V37.turns.length;
      v53ReadDoc({ name: doc.name, text: doc.text });
      const me = V37.turns[at]; if (me && me.who === "me") me.text = `${q} (${doc.name})`;
      v37Draw();
    } else if (q && text.trim()) v37Ask(q);
    else v37Draw();
  }

  // ---------- Wiring into the sheet ----------
  // The old question box, the "Try asking" list in the chat and the V53 tools row give way to this box.
  v53Foot = function () {};
  function v55Mount() {
    const panel = document.querySelector("#v37-sheet .v37-panel"), foot = panel && panel.querySelector(".v37-foot");
    if (!foot) return;
    if (!V55.root || !panel.contains(V55.root)) { v55Reset(); V55.root = v55Build(); panel.insertBefore(V55.root, foot); }
    const old = foot.querySelector("[data-v37-form]"); if (old) old.remove();
    const body = panel.querySelector(".v37-body");
    if (body) body.querySelectorAll(":scope > .v37-chips").forEach((c) => { const l = c.previousElementSibling; if (l && l.matches("b.v37-label")) l.remove(); c.remove(); });
    const slot = V55.root.querySelector(".v55-tutor"), tutor = foot.querySelector(".v37-tutor");
    slot.innerHTML = ""; if (tutor) slot.appendChild(tutor);
    const voice = panel.querySelector("[data-helm-voice]"); if (voice && voice.nextElementSibling !== V55.root) panel.insertBefore(voice, V55.root);
    v55Update(); v55Grow();
  }
  function v55Reset() {
    v55StopDictating(); V55.rec = null; V55.dictating = false;
    V55.files.forEach(v55Revoke); V55.files = []; V55.menu = false; V55.err = ""; V55.note = false; clearTimeout(V55.errT);
    v55ClosePreview(); V55.root = null; V55.drag = 0;
    const d = document.querySelector("[data-helm-drop]"); if (d) d.remove();
  }
  const v55Draw0 = v37Draw;
  v37Draw = function () { const r = v55Draw0.apply(this, arguments); v55Mount(); return r; };
  const v55VoiceDraw0 = v53VoiceDraw;
  v53VoiceDraw = function () { const r = v55VoiceDraw0.apply(this, arguments); if (V55.root) v55Mount(); return r; };
  const v55Close0 = v37Close;
  v37Close = function () { v55Reset(); return v55Close0.apply(this, arguments); };

  document.addEventListener("click", (e) => {
    if (!V55.root || !e.target.closest) return;
    const t = e.target.closest("[data-helm-attach], [data-v55-pick], [data-helm-mic], [data-v55-preview], [data-v55-remove], [data-v55-swap], [data-v55-pv-close], [data-v53-sample]");
    if (!t || !(V55.root.contains(t))) return;
    if (t.hasAttribute("data-helm-attach")) { V55.menu = !V55.menu; return v55Update(); }
    if (t.dataset.v55Pick) { V55.menu = false; v55Update(); const i = V55.root.querySelector(`[data-v55-in="${t.dataset.v55Pick}"]`); if (i) i.click(); return; }
    if (t.hasAttribute("data-helm-mic")) return v55Dictate();
    if (t.dataset.v55Preview) return v55OpenPreview(Number(t.dataset.v55Preview));
    if (t.dataset.v55Remove) return v55Remove(Number(t.dataset.v55Remove));
    if (t.dataset.v55Swap) return v55Swap(Number(t.dataset.v55Swap));
    if (t.hasAttribute("data-v55-pv-close")) return v55ClosePreview();
    if (t.hasAttribute("data-v53-sample")) { V55.note = false; setTimeout(v55Update, 0); }
  });
  // The menu closes on a tap outside it; Escape closes the menu or the preview, not the sheet.
  document.addEventListener("pointerdown", (e) => {
    if (!V55.menu || !V55.root) return;
    if (e.target.closest && (e.target.closest(".v55-menu") || e.target.closest(".v55-plus"))) return;
    V55.menu = false; v55Update();
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !V55.root) return;
    if (V55.preview != null) { e.preventDefault(); e.stopPropagation(); v55ClosePreview(); return; }
    if (V55.menu) { e.preventDefault(); e.stopPropagation(); V55.menu = false; v55Update(); const p = v55Q(".v55-plus"); if (p) p.focus(); }
  }, true);
  // Drop files anywhere on the open sheet (a computer).
  const v55HasFiles = (e) => Array.from((e.dataTransfer && e.dataTransfer.types) || []).includes("Files");
  const v55CanDrop = () => V37.open && V55.root && V37.left > 0;
  function v55DropShow(on) {
    let d = document.querySelector("[data-helm-drop]");
    if (on && !d) { const sh = document.getElementById("v37-sheet"); if (!sh) return; sh.insertAdjacentHTML("beforeend", `<div class="v55-drop" aria-hidden="true" data-helm-drop=""><p>${V55_T.drop}</p></div>`); }
    if (!on && d) d.remove();
  }
  addEventListener("dragenter", (e) => { if (!v55CanDrop() || !v55HasFiles(e)) return; e.preventDefault(); V55.drag++; v55DropShow(true); });
  addEventListener("dragover", (e) => { if (v55CanDrop() && v55HasFiles(e)) e.preventDefault(); });
  addEventListener("dragleave", (e) => { if (!v55CanDrop() || !v55HasFiles(e)) return; V55.drag = Math.max(0, V55.drag - 1); if (!V55.drag) v55DropShow(false); });
  addEventListener("drop", (e) => { if (!v55CanDrop() || !v55HasFiles(e)) return; e.preventDefault(); V55.drag = 0; v55DropShow(false); v55Add(e.dataTransfer && e.dataTransfer.files); });
