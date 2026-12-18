export const PROJECT_ICON_COLOR_KEY = 'project-icon-color.v1';

const validColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
export function parseProjectIconColor(value) {
  if (!value || typeof value.enabled !== 'boolean' || !(value.color === null || validColor(value.color))) {
    throw new Error('Choose a valid six-digit hex color.');
  }
  return { enabled: value.enabled, color: value.color?.toLowerCase() ?? null };
}

export function createProjectIconColor(ctx) {
  let snapshot = { enabled: false, color: null };
  let error = '';
  let style;
  let disposed = false;
  const listeners = new Set();
  try {
    snapshot = parseProjectIconColor(ctx.storage.get(PROJECT_ICON_COLOR_KEY, snapshot));
  } catch {
    error = 'Saved project icon color could not be read. Hermes default is active.';
  }
  const apply = () => {
    // Native per-project inline colors take precedence over this optional fallback.
    if (style) style.textContent = snapshot.enabled && snapshot.color
      ? `.portal-sidebar .portal-project-row .portal-project-icon { color: ${snapshot.color}; }` : '';
  };
  return {
    getSnapshot: () => snapshot,
    getError: () => error,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    mount(document) {
      if (disposed || style) return;
      style = document.createElement('style');
      style.setAttribute('data-hdes', 'project-icon-color');
      apply();
      document.head.appendChild(style);
    },
    set(patch) {
      if (disposed) return false;
      try {
        const next = parseProjectIconColor({ ...snapshot, ...patch });
        ctx.storage.set(PROJECT_ICON_COLOR_KEY, next);
        const saved = ctx.storage.get(PROJECT_ICON_COLOR_KEY, undefined);
        if (saved?.enabled !== next.enabled || saved?.color !== next.color) {
          throw new Error('Project icon color could not be saved. The sidebar is unchanged.');
        }
        snapshot = next;
        error = '';
        apply();
      } catch (failure) {
        error = failure.message;
        listeners.forEach(listener => listener());
        return false;
      }
      listeners.forEach(listener => listener());
      return true;
    },
    dispose() { disposed = true; style?.remove(); style = undefined; listeners.clear(); },
  };
}
