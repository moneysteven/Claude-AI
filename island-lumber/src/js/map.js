// The Visit section shows a static island drawing. An interactive map (OpenStreetMap) loads
// only after a click on "Show interactive map", so nothing third-party loads on page view.
export function initMap() {
  const holder = document.querySelector('[data-map-embed]');
  const button = holder?.querySelector('[data-map-load]');
  if (!button) return;
  button.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = holder.dataset.src;
    frame.title = 'Interactive map: Island Lumber Company, 1 Polpis Road, Nantucket';
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer-when-downgrade';
    holder.replaceChildren(frame);
    const note = document.createElement('p');
    note.className = 'small muted';
    note.textContent = 'Map data © OpenStreetMap contributors.';
    holder.append(note);
    frame.focus();
  }, { once: true });
}
