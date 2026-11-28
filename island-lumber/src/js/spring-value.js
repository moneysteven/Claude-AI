// Animate a number along one of the spring tokens on motion's frame loop (no extra rAF loop).
// Used where a value, not a CSS property, has to move: the rail's glide, the lightbox zoom.
import { spring as springGenerator, frame, cancelFrame } from 'motion';

export function springValue({ from, to, velocity = 0, stiffness, damping, mass = 1, onUpdate, restDelta = 0.01, restSpeed = 0.05 }) {
  const generator = springGenerator({ keyframes: [from, to], velocity, stiffness, damping, mass, restDelta, restSpeed });
  let start = null;
  let stopped = false;
  let resolve;
  const finished = new Promise((r) => { resolve = r; });
  const step = ({ timestamp }) => {
    if (stopped) return;
    if (start === null) start = timestamp;
    const { value, done } = generator.next(timestamp - start);
    onUpdate(value);
    if (done) {
      stopped = true;
      cancelFrame(step);
      resolve();
    }
  };
  frame.update(step, true);
  return {
    stop() {
      if (stopped) return;
      stopped = true;
      cancelFrame(step);
      resolve();
    },
    finished,
    then: (a, b) => finished.then(a, b),
  };
}
