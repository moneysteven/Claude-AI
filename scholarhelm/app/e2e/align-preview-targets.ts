// The preview's alignment targets, shared by e2e/alignment-preview.spec.ts and e2e/master-align-preview.spec.ts
// (kept out of the spec files so importing them never runs a spec's tests twice).
import type { PillTarget, RowTarget, Target } from './align-measure';

export const AVATARS = '.v27-av, .v29-av, .avatar, .v12-av, .set-av, .role-btn.me-btn:not(.gear)';
export const PREVIEW_CENTRES: Target[] = [
  { name: 'initials avatar', sel: AVATARS, content: 'text' },
  { name: 'school building', sel: '.v36-badge, .v27-crest, .lv-crest', content: 'icon' },
  { name: 'icon in a circle or tile', sel: '.ico, .tile-ico, .tool-ico, .v13-qc, .v13-tic, .v36-hw-icon, .icon-btn, .v28-ctl, .role-btn.me-btn.gear, .note-btn, .v43-helm-icon, .z-back', content: 'icon' },
  { name: 'checkmark', sel: '.v13-done, .radio', content: 'icon' },
  { name: 'tab bar icon over its label', sel: '#tabbar .tab', content: 'icon', axes: 'x' },
  { name: 'tab bar label', sel: '#tabbar .tab', content: { text: ':scope > span' }, axes: 'x' },
  { name: 'badge or count', sel: '.badge, .v13-count, .note-btn > i', content: 'text' },
  { name: 'grade ring number', sel: '.v29-hero', box: '.v29-ring', content: { text: '.v29-centre' } },
  { name: 'toggle knob', sel: 'input.switch', content: { pseudo: '::after' }, axes: 'y' },
  { name: '"Demo data – not real" pill across the screen', sel: '#navbar .nav-right:has(.demo-pill)', content: { child: '.demo-pill' }, axes: 'x' },
];
export const PREVIEW_PILLS: PillTarget[] = [
  { name: 'header pill', sel: '.v27-top' },
  { name: 'Helm AI pill', sel: '#v37-fab.v43-helm-pill:not(.v43-helm-icon)' },
  { name: 'child switcher pill', sel: '.v13-switch' },
  { name: '"Demo data – not real" pill', sel: '.demo-pill' },
  { name: 'chip', sel: 'button.chip' },
  { name: 'day pill', sel: '.v27-pill' },
  { name: 'tag', sel: '.v28-tag, .v13-now' },
];
export const PREVIEW_ROWS: RowTarget[] = [
  { name: 'family Home header pills', sels: ['.v27-top.v27-school', '.v27-headrow #v37-fab', '.v27-top.v27-kid'], equalHeight: true },
  { name: 'top bar', sels: ['#navbar .me-btn', '#navbar .v36-badge', '#navbar .nav-school', '#navbar #v37-fab', '#navbar .note-btn'] },
];
