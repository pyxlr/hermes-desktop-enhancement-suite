export const HOVER_SETTINGS_KEY = 'navigation-hover.v1';
const DEFAULTS = Object.freeze({ enabled: false, expandDelay: 200, collapseDelay: 400 });

export function parseHoverSettings(value) {
  if (!value || typeof value.enabled !== 'boolean') throw new Error('Choose whether hover expansion is enabled.');
  const delay = (input) => {
    if (!/^\d+$/.test(String(input)) || Number(input) > 10000) {
      throw new Error('Enter a delay between 0 and 10000 ms (whole numbers).');
    }
    return Number(input);
  };
  return Object.freeze({ enabled: value.enabled, expandDelay: delay(value.expandDelay), collapseDelay: delay(value.collapseDelay) });
}

export function createNavigationHover(ctx, clock = globalThis) {
  let settings = DEFAULTS;
  let error = '';
  let document;
  let disposed = false;
  let attached = false;
  let timer;
  let owned;
  let inside = false;
  let pinned = false;
  const listeners = new Set();
  const publish = () => listeners.forEach((fn) => fn());
  try { settings = parseHoverSettings(ctx.storage.get(HOVER_SETTINGS_KEY, DEFAULTS)); }
  catch { error = 'Saved hover settings could not be read. Hover expansion is disabled.'; }
  const cancel = () => { if (timer !== undefined) clock.clearTimeout(timer); timer = undefined; };
  const supported = (nav) => nav?.isConnected && document.documentElement.dataset.shell === 'portal' && nav.dataset.dragging !== 'true';
  const toggle = (nav, collapsed) => {
    if (!supported(nav) || (nav.dataset.collapsed === 'true') === collapsed) return false;
    const button = nav.querySelector('button[data-slot="global-nav-badge"]');
    if (!button || button.disabled) return false;
    button.click();
    return true;
  };
  const close = () => {
    if (pinned || !owned || inside || owned.contains(document.activeElement) || !supported(owned)) return;
    toggle(owned, true);
    owned = undefined;
  };
  const scheduleClose = () => { cancel(); if (!pinned && owned && !inside) timer = clock.setTimeout(() => { timer = undefined; close(); }, settings.collapseDelay); };
  const navFor = (event) => event.target?.closest?.('[data-slot="global-nav"]');
  const handlers = {
    pointerover(event) {
      const nav = navFor(event);
      if (event.pointerType !== 'mouse' || !supported(nav) || nav.contains(event.relatedTarget)) return;
      inside = true; cancel();
      if (nav.dataset.collapsed !== 'true') return;
      timer = clock.setTimeout(() => {
        timer = undefined;
        if (inside && settings.enabled && supported(nav) && nav.dataset.collapsed === 'true' && toggle(nav, false)) owned = nav;
      }, settings.expandDelay);
    },
    pointerout(event) {
      const nav = navFor(event);
      if (event.pointerType !== 'mouse' || !nav || nav.contains(event.relatedTarget)) return;
      inside = false; scheduleClose();
    },
    focusout(event) { if (owned && owned.contains(event.target)) scheduleClose(); },
    pointerdown(event) {
      const nav = navFor(event);
      if (nav && (event.target.closest?.('[data-slot="global-nav-badge"]') || event.target.closest?.('[data-slot="global-nav-resize-handle"]'))) {
        cancel(); owned = undefined; pinned = false; publish();
      }
    },
    keydown(event) {
      if (event.key === '[' || event.target.closest?.('[data-slot="global-nav-resize-handle"]')) {
        cancel(); owned = undefined; pinned = false; publish();
      }
    },
  };
  const detach = () => {
    cancel();
    if (attached) for (const [name, handler] of Object.entries(handlers)) document.removeEventListener(name, handler, true);
    attached = false; inside = false;
    pinned = false;
    if (owned) toggle(owned, true);
    owned = undefined;
  };
  const attach = () => {
    if (!document || attached || !settings.enabled || disposed) return;
    for (const [name, handler] of Object.entries(handlers)) document.addEventListener(name, handler, true);
    attached = true;
  };
  return {
    getSnapshot: () => settings,
    getError: () => error,
    isPinned: () => pinned,
    togglePin(nav) {
      if (disposed || !settings.enabled || !supported(nav) || nav.dataset.collapsed === 'true') return false;
      cancel(); pinned = !pinned;
      owned = nav;
      if (!pinned) scheduleClose();
      publish(); return true;
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    mount(target) { if (disposed || document) return; document = target; attach(); },
    set(value) {
      if (disposed) return false;
      try {
        const next = parseHoverSettings(value);
        ctx.storage.set(HOVER_SETTINGS_KEY, next);
        if (JSON.stringify(ctx.storage.get(HOVER_SETTINGS_KEY, null)) !== JSON.stringify(next)) throw new Error('Hover settings could not be saved. The current behavior is unchanged.');
        detach(); settings = next; error = ''; attach(); publish(); return true;
      } catch (failure) { error = failure.message; publish(); return false; }
    },
    dispose() { if (disposed) return; detach(); disposed = true; listeners.clear(); },
  };
}
