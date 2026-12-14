export const NAVIGATION_SPACING_KEY = 'navigation-icon-spacing.v1';

export function parseNavigationSpacing(value) {
  if (value === null || value === '') return null;
  const text = String(value).trim().replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(text)) throw new Error('Enter a spacing between 0 and 24 px.');
  const spacing = Number(text);
  if (!Number.isFinite(spacing) || spacing < 0 || spacing > 24) {
    throw new Error('Enter a spacing between 0 and 24 px.');
  }
  return spacing;
}

export function navigationSpacingCSS(spacing) {
  if (spacing === null) return '';
  const root = ":root[data-shell='portal']:has([data-slot='global-nav'][data-collapsed='true']:not([data-dragging='true']))";
  const nav = `${root} [data-slot='global-nav'][data-collapsed='true']:not([data-dragging='true'])`;
  return `
${root} { --portal-rail-width: max(calc(2.5rem + ${spacing * 2}px), var(--window-native-start, 0px)) !important; }
${nav}.portal-rail { width: var(--portal-rail-width) !important; padding-inline: ${spacing}px !important; }
${nav} .portal-nav-row { margin-inline: 0 !important; padding-inline: .625rem !important; justify-content: center; }
${nav} :is(.portal-nav-row-label, .portal-nav-row-count, .portal-nav-brand, .portal-nav-search-btn) { display: none; }
${nav} .portal-rail-plugins .portal-nav-row { inline-size: calc(var(--portal-rail-width) - ${spacing * 2}px) !important; }
${nav} .portal-nav-header { padding-inline-start: 0 !important; justify-content: center; }
`;
}

export function createNavigationSpacing(ctx) {
  let spacing = null;
  let error = '';
  let disposed = false;
  let style;
  const listeners = new Set();
  const publish = () => { for (const listener of listeners) listener(); };
  const apply = () => { if (style) style.textContent = navigationSpacingCSS(spacing); };
  try {
    const saved = ctx.storage.get(NAVIGATION_SPACING_KEY, null);
    spacing = parseNavigationSpacing(saved);
  } catch {
    error = 'Saved navigation spacing could not be read. Hermes default is active.';
  }
  return {
    getSnapshot: () => spacing,
    getError: () => error,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    mount(document) {
      if (disposed || style) return;
      style = document.createElement('style');
      style.setAttribute('data-hdep', 'navigation-spacing');
      style.textContent = navigationSpacingCSS(spacing);
      document.head.appendChild(style);
    },
    set(value) {
      if (disposed) return false;
      try {
        const next = parseNavigationSpacing(value);
        ctx.storage.set(NAVIGATION_SPACING_KEY, next);
        if (ctx.storage.get(NAVIGATION_SPACING_KEY, undefined) !== next) {
          throw new Error('Navigation spacing could not be saved. The current layout is unchanged.');
        }
        spacing = next;
        error = '';
        apply();
        publish();
        return true;
      } catch (failure) {
        error = failure.message;
        publish();
        return false;
      }
    },
    dispose() {
      disposed = true;
      style?.remove();
      style = undefined;
      listeners.clear();
    },
  };
}
