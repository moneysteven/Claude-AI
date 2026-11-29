// The walk in (3.4) and the trees (4.9): the same sequence engine.
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MODE, $ } from './util.js';
import { pinSequence, captionsOf, createSequence } from './sequence.js';

let walkSeq = null;
const getWalkSeq = () => (walkSeq ||= createSequence('aisle-walk', $('[data-walk] canvas')));

/** The first 12 frames load during the preloader (a task for its counter). */
export function preloadWalk() {
  if (MODE.reduced) return Promise.resolve();
  const seq = getWalkSeq();
  return seq ? seq.preload(12) : Promise.resolve();
}

export function initWalk() {
  const section = $('[data-walk]');
  if (!section || MODE.reduced) return null;
  const stage = $('[data-walk-stage]', section);
  const big = $('[data-walk-big]', stage);
  const scene = pinSequence({
    stage, canvas: $('canvas', stage), name: 'aisle-walk', big,
    captions: captionsOf(stage), endSlot: $('[data-walk-slot]', stage), endText: $('.walk__text', stage),
    pinDesktop: 3.2, pinTouch: 2.2, seq: getWalkSeq(),
  });
  if (!scene) return null;
  scene.seq.preload(12).then(() => scene.seq.loadRest());
  // "Come in." is split by characters; they rise once as the walk begins.
  const split = SplitText.create(big, { type: 'chars', mask: 'chars' });
  gsap.set(split.chars, { yPercent: 100 });
  ScrollTrigger.create({
    trigger: section, start: 'top 70%', once: true,
    onEnter: () => gsap.to(split.chars, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.04 }),
  });
  return scene;
}

export function initTrees() {
  const block = $('[data-trees]');
  if (!block || MODE.reduced || !block.getClientRects().length) return null;
  const stage = $('[data-trees-stage]', block);
  const big = $('[data-trees-big]', stage);
  const scene = pinSequence({
    stage, canvas: $('canvas', stage), name: 'tree-lot-to-sky', big,
    captions: captionsOf(stage), pinDesktop: 2, pinTouch: 1.6,
  });
  if (!scene) return null;
  ScrollTrigger.create({ trigger: stage, start: 'top 250%', once: true, onEnter: () => scene.seq.preload(12).then(() => scene.seq.loadRest()) });
  return scene;
}
