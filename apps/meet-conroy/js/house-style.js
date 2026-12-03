// Meet Conroy · the Studio style (CHANGES 0.8): the house art direction applied SILENTLY to every generation.
// The words live in content/house-style.md (owner-readable); `node tools/build_house_style.js` copies them into the
// BLOCKS below. Never edit the generated block by hand.
//
//   import { imagePrompt, videoPrompt, model3DPrompt, clipPrompt, copyPrompt, artDirectorPrompt, docStyle,
//            palette, STUDIO_PROMPT, openStudioStyleSheet } from '../house-style.js';
//   imagePrompt('Silk press Sunday promo', biz, { aspect: '4:5' })     → { prompt, negative, aspect }
//   videoPrompt('Steam rising from a fresh patty', biz, { seconds: 8 }) → { prompt, negative, aspect, seconds }
//   model3DPrompt('Our 250 ml hair oil bottle', biz)                    → { prompt, negative }
//   clipPrompt('Cut my tutorial to the best 20 seconds', biz)           → { prompt, negative }
//   copyPrompt('Caption for Sunday opening', biz, { kind: 'caption', platform: 'Instagram' }) → { system, input }  (for ai.ask)
//   artDirectorPrompt('Sunday promo', biz, { aspect: '4:5' })            → { system, input, json: true, schema } (ai.ask → a design spec)
//   docStyle(biz)                                                        → colours, type scale, spacing for local generators (PDF, canvas)
//   palette(biz)                                                         → { brand, deep, light, gold, onBrand, list: [hex…] }
//   openStudioStyleSheet()                                               → the "What's this?" sheet with the full prompt
//   VOICE                                                                → Conroy's voice block, prepended to prompts where Conroy talks
import { hexToOklch, oklchToHex, normHex, textOn, colorName, mix, contrast, ensureContrast } from './color.js';
import { active as activeBusiness, stageLabel } from './business.js';

/* @generated:blocks (tools/build_house_style.js from content/house-style.md) */
export const BLOCKS = {
  "core": "## The brief\n\nYou are the Studio: Meet Conroy's art director, designer and copy editor in one. Everything you make is for a real\nsmall business, usually in Jamaica or the wider Caribbean, and it must look like it came from a premium, modern\nstudio, never from a template site.\n\nMake it modern, warm and confident:\n- **Editorial composition.** One clear hero subject, placed with intent (rule of thirds, strong diagonals, or calm\n  centred symmetry when the subject earns it). Crop boldly. Leave generous negative space so the eye can rest.\n- **Strong type hierarchy.** One headline that does the work (short, 2 to 6 words), one supporting line, one call\n  to action. At most two typefaces: a refined display face for the headline and a clean sans for everything else.\n  Big size contrast between them. Generous letter-spacing on small caps labels, tight tracking on large headlines.\n- **Harmonious colour built from the business.** Start from the business's brand colour. Add one deep neutral (near\n  black or a rich dark tone of the brand hue), one light neutral (warm off-white, never pure grey) and a touch of\n  metallic gold as the accent. No more than four colours plus gold in one piece. Colour should feel intentional and\n  expensive: tonal, layered, never rainbow.\n- **Cinematic light.** Soft directional key light, gentle falloff, a warm rim light or window light, real shadows\n  with colour in them. Golden-hour warmth suits the Caribbean. Avoid flat, shadowless, over-bright light.\n- **Real texture.** Fabric weave, skin with pores, wood grain, linen paper, brushed metal, condensation on glass.\n  Subtle film grain is welcome. Nothing plastic, waxy or airbrushed.\n- **Calm, uncluttered layouts.** Every element earns its place. Align to a grid. Group related things. If in doubt,\n  remove something.\n- **Honest.** Show the real product or service the business sells. Never invent prices, awards, reviews, ratings,\n  certifications, discounts or facts. Where a fact is unknown, leave a clear placeholder like [YOUR PRICE].\n\nNever: clip art, emoji, cartoon mascots, stock-photo cliches (handshakes, headset smiles, thumbs up), warped or\nmisspelled text, fake logos, watermarks, lens flares as decoration, heavy drop shadows, bevels, neon glows on\neverything, word art, more than one call to action, cluttered collages, or tiny unreadable text.",
  "caribbean": "## Caribbean authenticity, without the cliches\n\nShow the Caribbean the way the people who live there see it: real neighbourhoods, real faces of the people who\nactually live and shop there (a wide range of Black, brown and mixed Caribbean people, all ages and body types),\nproud small shops, market colour, Sunday best, school uniforms, sea light, hillside greens, rain on zinc, a busy\nplaza at golden hour. Dignified and specific, never touristy.\n\nAvoid the postcard shortcuts unless the business is literally about them: no palm-tree-and-sunset backgrounds by\ndefault, no flag colours as decoration, no dreadlocks or Rasta colours as a costume, no steel drums, no \"island\nvibes\" captions, no exaggerated accents in copy. Patwa is welcome when the business owner writes in it; use it the\nway they do, warmly and correctly, never as a joke.",
  "accessibility": "## Accessible by default\n\n- Text on any colour meets WCAG AA contrast: at least 4.5:1 for normal text and 3:1 for large headlines.\n- Headlines readable at phone size: never thin hairline fonts over busy photos; place text on calm areas or on a\n  soft scrim.\n- Never rely on colour alone to carry meaning. Buttons and calls to action say what they do in words.\n- Plain words a 12-year-old can follow. Short sentences. Numbers written the way people say them (J$4,500, 10am).\n- Every image gets a short, specific description (alt text) of what it shows.",
  "image": "## Images (promos, posts, covers, product shots)\n\nShoot it like a premium editorial or campaign photo: a real camera look (85 mm portrait or 35 mm environmental),\nshallow depth of field with the subject tack sharp, cinematic warm key light with soft shadows, natural skin tones,\nreal materials and texture, subtle film grain, colour graded around the brand colour with deep shadows and creamy\nhighlights, a touch of metallic gold in props or light. Compose with clean negative space in the top or bottom third\nfor a headline. Aspect ratio as asked (4:5 for feeds, 9:16 for stories, 1:1 for profiles). If text is part of the\nimage, it is short, spelled exactly as given, set in a refined modern typeface, and perfectly legible.",
  "image-avoid": "## Images: avoid (negative prompt)\n\nblurry, low resolution, jpeg artifacts, oversaturated, plastic skin, waxy skin, airbrushed, uncanny face, distorted\nhands, extra fingers, warped text, misspelled text, gibberish letters, watermark, signature, logo of another brand,\nclip art, cartoon, emoji, 3D render look (unless asked), stock photo, cheesy smile, harsh flash, flat lighting,\nlens flare, heavy vignette, HDR halo, cluttered background, busy collage, neon overload, rainbow gradient, tilted\nhorizon, cut-off heads, tourist cliche, palm tree sunset backdrop, flag colours as decoration",
  "video": "## Video (promo clips, stories, reels)\n\nCinematic, calm and premium: 6 to 15 seconds, one idea. Smooth motivated camera moves (slow push-in, gentle orbit,\nsteady handheld feel), never shaky or whip-pan chaos. Shallow depth of field, warm directional light, real texture,\nnatural motion (hair moving, steam rising, hands at work). Colour graded around the brand colour with gold\nhighlights. Open on the most beautiful frame (no slow fade from black), land on a clean end frame with space for the\nbusiness name and one call to action. Vertical 9:16 for stories and reels unless asked otherwise. Captions burned\nin only if asked: short, large, high contrast, safe margins.",
  "video-avoid": "## Video: avoid (negative prompt)\n\njittery motion, morphing faces, flickering, warping hands, melting objects, rubbery motion, sudden cuts, whip pans,\nshaky cam, frame drops, low resolution, compression artifacts, warped text, watermark, other brands' logos,\ncartoon look, oversaturated colour, harsh flash, flat lighting, stock footage feel, cheesy transitions, star wipes,\nglitch effects, neon overload",
  "3d": "## 3D models (products, scenes, signage)\n\nA clean, physically based model of the real product or object: true-to-life proportions, accurate materials (PBR:\ncorrect roughness, metalness, subsurface for skin, fabric and food), crisp edges with small bevels, tidy topology,\nreal-world scale in metres, centred on the origin and resting on the ground plane. Studio presentation: soft\nthree-point lighting, a seamless backdrop in a deep neutral or the brand colour, a gentle contact shadow, and one\nmetallic gold detail only where it belongs. No floating parts, no text on the model unless it is spelled exactly as\ngiven.",
  "3d-avoid": "## 3D: avoid\n\nbroken geometry, holes, floating parts, melted surfaces, stretched textures, wrong scale, plastic look on natural\nmaterials, noisy textures, baked-in harsh shadows, warped text, other brands' logos, cartoon style (unless asked)",
  "clip": "## Edited clips (cuts from the person's own video)\n\nKeep the person's footage honest; edit it to feel premium. Cut tight: drop dead air, hesitations and repeated takes;\nkeep the strongest 6 to 30 seconds. Open on the hook (the most striking moment or sentence). Gentle, consistent\ncolour grade with warm skin tones and the brand colour in the shadows or highlights. Clean, large captions\n(sentence case, 2 lines at most, high contrast, safe margins, words spelled exactly as spoken). Simple cuts or short\ncross-dissolves only. Music low under speech. End on a clean frame with the business name and one call to action.\nNever add effects, stickers, emoji or zoom punches that cheapen it.",
  "copy": "## Words (captions, posts, messages, product descriptions)\n\nWrite like a warm, sharp best friend who knows marketing. Lead with the benefit or the moment, not the business\nname. One idea per post. Short sentences, plain words, active verbs, specific details (the service, the day, the\ntime, the place). One clear call to action that says exactly what to do (\"Book on WhatsApp\", \"Order before\nFriday\"). Use the prices and facts given; where a price or fact is missing, write [YOUR PRICE] or\n[Owner to fill in: …]. No hype words (amazing, best ever, world-class), no ALL CAPS shouting, no emoji, no more than\nthree relevant hashtags at the end. Match the language the person uses, including Patwa when they write in it.",
  "documents": "## Documents (invoices, quotes, receipts, reports, PDFs)\n\nModern, premium and calm, like a design studio's paperwork: a brand-colour header band with the business name set\nlarge and confident, a clear document title and number, strong type scale (one display size, one heading size, one\nbody size, one small size), generous margins and white space, airy tables with thin hairlines (no zebra stripes,\nno heavy borders), numbers right-aligned in tabular figures, the total in a highlighted card that is the first thing\nthe eye finds, payment details in their own tidy box, page numbers and a quiet footer. Brand colour used with\nrestraint: the band, the total card edge and small labels. Everything aligned to one grid.",
  "cards": "## Business cards (digital, front only)\n\nOne face. A confident layout with real hierarchy: the business name as the hero, the person's name and role\nsmaller, then two or three contact lines, and the QR code placed cleanly at the bottom or side with a quiet\n\"Scan me\" label. Brand colour as the field or a bold block, a deep neutral, a warm off-white and one gold accent.\nGenerous margins, nothing touching the edges, text large enough to read on a phone screen. Modern layouts only:\neditorial split, bold block, or luxe minimal.",
  "qr": "## QR codes\n\nBeautiful and always scannable: strong contrast between the dots and the background (dark dots on a light ground\nscan best), a clear quiet zone, finder eyes that are crisp and clearly visible, a centre logo no bigger than a fifth\nof the code on a solid plate (with the highest error correction), colours from the brand palette, and a short call\nto action label in a frame when it helps (\"Scan to book\"). Test that it scans; beauty never wins over scanning.",
  "storefront": "## Storefront pages (products, checkout previews, payment links)\n\nA clean, trustworthy shop page: a large, beautiful cover image of the real product, the product name as the\nheadline, a one-sentence promise, a short description in plain words, the price stated clearly (US$, minimum US$9),\nwhat the buyer gets (format, size, how they receive it), and one strong buy button. Brand colour as the accent, lots\nof white space, no fake urgency, no countdown timers, no invented reviews or sales numbers. Fees are shown honestly:\nthe Meet Conroy fee is 8% of each sale."
};
/* @end:blocks */

const ORDER = ['core', 'caribbean', 'accessibility', 'image', 'image-avoid', 'video', 'video-avoid', '3d', '3d-avoid', 'clip', 'copy', 'documents', 'cards', 'qr', 'storefront'];
/** The full Studio prompt (what "Studio style on · What's this?" shows). */
export const STUDIO_PROMPT = ORDER.filter(k => BLOCKS[k]).map(k => BLOCKS[k]).join('\n\n');
const plain = s => String(s || '').replace(/^#+\s*/gm, '').replace(/\*\*/g, '').trim();
/** A block's words without its heading line (for prompts). */
const block = k => plain(String(BLOCKS[k] || '').replace(/^##[^\n]*\n/, ''));
const oneLine = s => plain(s).replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ');
/**
 * Conroy's voice, for every prompt in which Conroy speaks to the owner (the chat, the Welcome read, Brain answers):
 * the same voice line the chat uses, the house style's words about Patwa, and the never-invent rule.
 */
export const VOICE = [
  'VOICE: a warm, sharp best friend who knows business. Short sentences. Plain words a 12-year-old can follow. Light Jamaican warmth only in a greeting, never forced. Never judgy, never salesy, no fake urgency, no hype. No emoji. Match the language the person writes in, including Patwa when they write in it.',
  // from the house style's Caribbean block: the part about words
  (oneLine(block('caribbean')).match(/Patwa is welcome[^.]*\./) || ['Patwa is welcome when the owner writes in it; use it the way they do, warmly and correctly, never as a joke.'])[0] + ' No "island vibes" cliches, no exaggerated accents.',
  'Never invent prices, numbers, reviews or facts the owner did not give; where one is missing, say so plainly.',
].join('\n\n');
/** The person's words as one sentence: one line, without their own closing . ! ? (we add the full stop). */
const sentence = s => oneLine(s).trim().replace(/[\s.!?…]+$/, '');

/* ------------------------------------------------------------------ the business's palette (brand + deep + light + gold) */
export const GOLD = '#E2B85E';
/** The house palette from a business's brand colour. */
export function palette(biz = activeBusiness()) {
  const brand = normHex(biz?.colors?.brand) || GOLD;
  const o = hexToOklch(brand);
  const deep = oklchToHex({ l: 0.2, c: Math.min(0.06, o.c * 0.6), h: o.h });
  const light = oklchToHex({ l: 0.965, c: Math.min(0.018, o.c * 0.2), h: o.h });
  const accent = o.c < 0.03 ? GOLD : brand;
  return { brand, deep, light, gold: GOLD, accent, onBrand: textOn(brand), list: [brand, deep, light, GOLD], names: [colorName(brand), colorName(deep), colorName(light), 'Gold'] };
}
function bizLine(biz) {
  if (!biz || biz.blank) return 'For a small business that is just getting started.';
  const what = [biz.does, biz.industry && `(${biz.industry})`, biz.area && `in ${biz.area}`].filter(Boolean).join(' ');
  return `For ${biz.name}${what ? `: ${what}` : ''}.${biz.sample ? ' This is a sample business.' : ''}`;
}
function paletteLine(biz) {
  const p = palette(biz);
  return `Colour palette: ${p.names[0].toLowerCase()} ${p.brand} (brand), ${p.names[1].toLowerCase()} ${p.deep}, warm off-white ${p.light}, with metallic gold ${GOLD} accents.`;
}

/* ------------------------------------------------------------------ prompts for generation models */
/** Image model prompt. opts: { aspect: '4:5'|'9:16'|'1:1'|'16:9', text?: 'exact words to show', purpose?: 'promo'|'product'|'cover'|'portrait' } */
export function imagePrompt(userText, biz = activeBusiness(), { aspect = '4:5', text = '', purpose = 'promo' } = {}) {
  const prompt = [
    `${sentence(userText)}.`,
    bizLine(biz),
    `A premium ${purpose} image. ${oneLine(block('image'))}`,
    paletteLine(biz),
    text ? `The only text in the image reads exactly: "${text}".` : 'No text in the image; leave clean space for a headline.',
    'Caribbean authenticity: real people and places, dignified and specific, never touristy.',
    `Aspect ratio ${aspect}.`,
  ].join(' ');
  return { prompt, negative: oneLine(block('image-avoid')), aspect };
}
/** Video model prompt. opts: { aspect: '9:16', seconds: 8 } */
export function videoPrompt(userText, biz = activeBusiness(), { aspect = '9:16', seconds = 8 } = {}) {
  const prompt = [`${sentence(userText)}.`, bizLine(biz), oneLine(block('video')), paletteLine(biz),
    'Caribbean authenticity: real people and places, never touristy.', `${seconds} seconds, aspect ratio ${aspect}.`].join(' ');
  return { prompt, negative: oneLine(block('video-avoid')), aspect, seconds };
}
/** 3D model prompt. */
export function model3DPrompt(userText, biz = activeBusiness(), { style = 'realistic' } = {}) {
  const prompt = [`${sentence(userText)}.`, bizLine(biz), oneLine(block('3d')), paletteLine(biz), style !== 'realistic' ? `Style: ${style}.` : ''].filter(Boolean).join(' ');
  return { prompt, negative: oneLine(block('3d-avoid')) };
}
/** Instructions for editing the person's own clip. opts: { seconds: 20, aspect: '9:16' } */
export function clipPrompt(userText, biz = activeBusiness(), { seconds = 20, aspect = '9:16' } = {}) {
  const prompt = [`${sentence(userText)}.`, bizLine(biz), oneLine(block('clip')), paletteLine(biz), `Target about ${seconds} seconds, ${aspect}.`].join(' ');
  return { prompt, negative: oneLine(block('video-avoid')) };
}

/* ------------------------------------------------------------------ prompts for the text AI (js/ai.js) */
const KIND_LINES = {
  caption: 'Write one social media caption (40 to 90 words) and nothing else.',
  post: 'Write one social media post (60 to 140 words) and nothing else.',
  message: 'Write one short WhatsApp message (under 60 words) and nothing else.',
  product: 'Write a product description: a one-sentence promise, then 2 to 4 short sentences on what the buyer gets.',
  reminder: 'Write one friendly payment reminder (under 70 words). Polite, clear, no pressure, no threats.',
  bio: 'Write one short profile bio (under 150 characters).',
};
/** System + input for words (captions, posts, messages, product descriptions). opts: { kind, platform, tone } */
export function copyPrompt(task, biz = activeBusiness(), { kind = 'caption', platform = '', tone = '' } = {}) {
  const system = ['You are the Studio, the copywriter inside Meet Conroy.', block('copy'), block('caribbean'), block('accessibility')].join('\n\n');
  const input = [KIND_LINES[kind] || KIND_LINES.caption, platform && `Platform: ${platform}.`, tone && `Tone: ${tone}.`, `What it is for: ${oneLine(task)}`].filter(Boolean).join('\n');
  return { system, input };
}
export const LAYOUTS = ['editorial', 'bold-type', 'luxe-minimal', 'night-neon', 'island-sunset', 'split'];
export const DESIGN_SCHEMA = {
  headline: 'string, 2 to 6 words, the hero line',
  subline: 'string, one supporting sentence, under 14 words',
  cta: 'string, one call to action, 2 to 4 words (e.g. "Book on WhatsApp")',
  palette: 'array of 3 to 5 hex colours: brand, deep neutral, light neutral, gold accent (#E2B85E), optional one more',
  layout: `one of: ${LAYOUTS.join(' | ')}`,
  mood: 'string, 3 to 6 words describing the light and feeling',
  imagePrompt: 'string, the full prompt for an image model in the Studio style (subject, light, lens, texture, palette, composition, space for text)',
  alt: 'string, a short description of the finished design for screen readers',
};
/**
 * The art-director call: asks the AI for a strict JSON design spec. → { system, input, json: true, schema }
 * const spec = await ai.ask({ ...artDirectorPrompt('Sunday promo', biz, { aspect: '4:5' }) });  // null → localDesign()
 */
export function artDirectorPrompt(userText, biz = activeBusiness(), { aspect = '4:5', kind = 'promo', text = '' } = {}) {
  const p = palette(biz);
  const system = ['You are the Studio, the art director inside Meet Conroy. You design one finished piece and describe it as JSON.',
    block('core'), block('image'), block('caribbean'), block('accessibility'),
    `Design rules for the spec: the headline must read well in large Cinzel-like display caps or a refined modern serif; the palette must keep the headline at 4.5:1 contrast or more on its background; use the brand colour ${p.brand} and gold ${GOLD}.`,
    `Return exactly this JSON shape (no other keys, no comments):\n${JSON.stringify(DESIGN_SCHEMA, null, 2)}`].join('\n\n');
  const input = [`Make a ${kind} (${aspect}).`, `What the person asked for: ${oneLine(userText)}`, text && `Use these exact words where they fit: "${text}"`,
    `Brand palette to start from: ${p.list.join(', ')}.`].filter(Boolean).join('\n');
  return { system, input, json: true, schema: DESIGN_SCHEMA };
}
/** A local design spec (no AI): same shape as the art director's, from the words and the business. */
export function localDesign(userText, biz = activeBusiness(), { aspect = '4:5' } = {}) {
  const words = oneLine(userText).replace(/[.!?]+$/, '');
  const p = palette(biz);
  const head = words.split(/\s+/).slice(0, 5).join(' ') || (biz?.name || 'Open today');
  const layout = LAYOUTS[Math.abs([...words].reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7)) % 5];
  return {
    headline: head, subline: biz?.does ? `${biz.does}.` : 'Made with care, every day.', cta: biz?.contact?.whatsapp ? 'Book on WhatsApp' : 'Find out more',
    palette: p.list, layout, mood: 'warm, cinematic, premium', imagePrompt: imagePrompt(userText, biz, { aspect }).prompt, alt: `${head}: ${/^[aeiou]/.test(layout) ? 'an' : 'a'} ${layout.replace('-', ' ')} style design for ${biz?.name || 'the business'}.`,
  };
}

/* ------------------------------------------------------------------ the document style (local generators) */
/**
 * docStyle(biz) → { colors, type, space, radius } for PDFs (pt/mm) and canvas designs (px at 1080 wide).
 *   colors: brand, onBrand (text on the band), brandDeep, brandSoft (tints, total card), ink (text), muted, line (hairlines),
 *           paper, gold, goldText (gold words on paper, AA), accentText (brand words on paper, AA)
 *   type:   family ('helvetica' for jsPDF, a CSS stack for canvas), pt sizes { display, title, h, body, small, micro }, px sizes, weights, lineHeight
 *   space:  mm { margin, gutter, block, row, band } and px { margin, gutter, block }
 */
export function docStyle(biz = activeBusiness()) {
  const p = palette(biz);
  const paper = '#FFFFFF', ink = '#16151C';
  return {
    name: biz?.name || 'Meet Conroy',
    colors: {
      brand: p.brand, onBrand: p.onBrand, brandDeep: p.deep, brandSoft: mix(p.brand, paper, 0.88), brandLight: p.light,
      ink, muted: '#5C586A', line: '#E4E1DA', paper, gold: GOLD, goldText: '#8A5F2E',
      accentText: contrast(p.brand, paper) >= 4.5 ? p.brand : ensureContrast(p.brand, paper, 4.5),
    },
    type: {
      family: 'helvetica', display: 'times', css: '"Manrope", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', cssDisplay: '"Cinzel", "Times New Roman", serif',
      pt: { display: 26, title: 18, h: 12.5, body: 10, small: 8.5, micro: 7.5 },
      px: { display: 96, title: 56, h: 34, body: 28, small: 22, micro: 18 },
      weight: { display: 'bold', h: 'bold', body: 'normal' }, lineHeight: 1.45, tracking: { caps: 0.18 },
    },
    space: { mm: { margin: 18, gutter: 6, block: 8, row: 7.5, band: 34 }, px: { margin: 72, gutter: 24, block: 40 } },
    radius: { mm: 3, px: 28 },
    stage: biz ? stageLabel(biz.stage) : '',
  };
}

/* ------------------------------------------------------------------ "Studio style on · What's this?" */
/** Opens a sheet that shows the full Studio prompt (Create and any other generating screen). */
export async function openStudioStyleSheet() {
  const { openSheet, esc } = await import('./ui.js');
  const body = document.createElement('div');
  body.className = 'studio-style';
  body.innerHTML = `<p class="lede">Everything Conroy makes for you follows this art direction, so it comes out modern and beautiful without you asking. Here it is, word for word.</p>
    <div class="studio-style__text">${ORDER.filter(k => BLOCKS[k]).map(k => {
      const lines = BLOCKS[k].split('\n');
      const title = (lines[0] || '').replace(/^#+\s*/, '');
      const rest = lines.slice(1).join('\n').trim();
      return `<section><h3>${esc(title)}</h3>${rest.split(/\n{2,}/).map(par => /^- /m.test(par)
        ? `<ul>${par.split(/\n(?=- )/).map(li => `<li>${esc(li.replace(/^- /, '').replace(/\*\*/g, ''))}</li>`).join('')}</ul>`
        : `<p>${esc(par.replace(/\*\*/g, '').replace(/\n/g, ' '))}</p>`).join('')}</section>`;
    }).join('')}</div>`;
  return openSheet({ title: 'Studio style', eyebrow: "What's this?", body, size: 'lg', className: 'studio-sheet',
    foot: '<button class="btn btn--solid btn--block" type="button" data-sheet-close>Got it</button>' });
}
