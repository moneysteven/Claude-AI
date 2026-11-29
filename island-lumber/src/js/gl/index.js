// Starts the shared canvas (MODE.full and MODE.touch) and mirrors every <img data-gl>.
import gsap from 'gsap';
import { createGL } from './gl.js';
import { MODE, root, $$ } from '../util.js';
import { scrollState } from '../scroll.js';
import { light } from '../daylight.js';

let api = null;
const tick = (time) => api?.frame(time);

export function startGL(probe = null) {
  if (api || !(MODE.full || MODE.touch)) return api;
  try {
    api = createGL({
      touch: Boolean(MODE.touch),
      hover: Boolean(MODE.full),
      forced: Boolean(MODE.forced),
      probe,
      state: () => ({ y: scrollState.y, velocity: scrollState.velocity, timeOfDay: light.timeOfDay }),
    });
  } catch (error) {
    console.warn('[gl]', error);
    api = null;
  }
  if (!api) {
    root.classList.add('gl-failed');
    return null;
  }
  $$('img[data-gl]').forEach((img, i) => api.add(img, i));
  root.classList.add('gl-on');
  gsap.ticker.add(tick);
  api.onLost = () => stopGL();
  return api;
}

/** Back to DOM images and the static rings (context lost, or the fps watchdog chose lite). */
export function stopGL() {
  if (!api) return;
  gsap.ticker.remove(tick);
  api.destroy();
  api = null;
  root.classList.remove('gl-on');
  root.classList.add('gl-failed');
}

export const getGL = () => api;
