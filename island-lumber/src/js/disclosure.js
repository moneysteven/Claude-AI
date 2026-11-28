// "See the list" disclosures. Native <details> works without script; with script the height
// animates on spring.soft (measured), and the chevron turns 180 degrees (CSS).
import { animate } from 'motion/mini';
import { spring, waapi } from './motion-tokens.js';
import { prefersReducedMotion } from './a11y.js';

export function initDisclosures() {
  for (const details of document.querySelectorAll('[data-disclosure]')) {
    const summary = details.querySelector('summary');
    const panel = details.querySelector('.disclosure__panel');
    let anim = null;
    let token = 0;

    summary.addEventListener('click', (event) => {
      if (prefersReducedMotion()) return; // native, instant toggle
      event.preventDefault();
      const id = ++token;
      const from = details.open ? panel.getBoundingClientRect().height : 0;
      anim?.stop();
      const opening = !details.open || details.classList.contains('is-closing');

      if (opening) {
        details.classList.remove('is-closing');
        details.open = true;
        panel.style.height = 'auto';
        const to = panel.getBoundingClientRect().height;
        panel.style.height = `${from}px`;
        panel.style.willChange = 'height';
        anim = animate(panel, { height: [`${from}px`, `${to}px`] }, waapi(spring.soft));
        anim.then(() => {
          if (id !== token) return;
          panel.style.height = '';
          panel.style.willChange = '';
        });
      } else {
        details.classList.add('is-closing');
        panel.style.willChange = 'height';
        anim = animate(panel, { height: [`${from}px`, '0px'] }, waapi(spring.soft));
        anim.then(() => {
          if (id !== token) return;
          details.open = false;
          details.classList.remove('is-closing');
          panel.style.height = '';
          panel.style.willChange = '';
        });
      }
    });
  }
}
