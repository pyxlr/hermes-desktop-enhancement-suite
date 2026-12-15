// Tabler pin geometry, matching the host's shell icon family.
const PIN_PATH = 'm15 4.5l-4 4L7 10l-1.5 1.5l7 7L14 17l1.5-4l4-4M9 15l-4.5 4.5M14.5 4L20 9.5';

export function mountNavigationPin(document, hover) {
  let button;
  let observer;
  const sync = () => {
    const nav = document.querySelector('[data-slot="global-nav"]');
    const search = nav?.querySelector('.portal-nav-header .portal-nav-search-btn');
    const visible = hover.getSnapshot().enabled && document.documentElement.dataset.shell === 'portal' && nav?.dataset.collapsed === 'false' && search;
    if (!visible) { button?.remove(); button = undefined; return; }
    if (!button || button.parentElement !== search.parentElement) {
      button?.remove();
      button = document.createElement('button');
      button.type = 'button';
      button.dataset.hdes = 'navigation-pin';
      button.className = search.className;
      button.style.flexShrink = '0';
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      for (const [name, value] of Object.entries({ viewBox: '0 0 24 24', width: '16', height: '16', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(name, value);
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', PIN_PATH); svg.appendChild(path); button.appendChild(svg);
      button.addEventListener('click', () => { hover.togglePin(nav); });
      search.parentElement.insertBefore(button, search);
    }
    const pinned = hover.isPinned();
    const label = pinned ? 'Unpin sidebar' : 'Pin sidebar';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(pinned));
    button.title = label;
    button.style.color = pinned ? 'var(--ui-accent)' : '';
  };
  const unsubscribe = hover.subscribe(sync);
  if (document.defaultView?.MutationObserver) {
    observer = new document.defaultView.MutationObserver(sync);
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-collapsed', 'data-shell'] });
  }
  sync();
  return () => { observer?.disconnect(); unsubscribe(); button?.remove(); button = undefined; };
}
