import { parseTabFontSize, parseTabFontWeight } from './tab-typography.js';

export const PROJECT_FONT_SIZE_KEY = 'project-font-size.v1';
export const PROJECT_FONT_WEIGHT_KEY = 'project-font-weight.v1';
export const PROJECT_FONT_COLOR_KEY = 'project-font-color.v1';

export function parseProjectFontColor(value) {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value.trim())) {
    throw new Error('Choose a valid six-digit hex color.');
  }
  return value.trim().toLowerCase();
}

const FIELDS = {
  size: { key: PROJECT_FONT_SIZE_KEY, parse: parseTabFontSize, name: 'project name font size' },
  weight: { key: PROJECT_FONT_WEIGHT_KEY, parse: parseTabFontWeight, name: 'project name font weight' },
  color: { key: PROJECT_FONT_COLOR_KEY, parse: parseProjectFontColor, name: 'project name font color' },
};

function projectTypographyCSS({ size, weight, color }) {
  // The inherited row line height can clip a larger label inside its native overflow:hidden box.
  const rules = [size === null ? '' : `font-size: ${size}px; line-height: normal;`,
    weight === null ? '' : `font-weight: ${weight};`,
    color === null ? '' : `color: ${color};`].filter(Boolean).join(' ');
  // Style only native label text, including tooltip-wrapped labels; retain row and icon ownership.
  return rules ? `.portal-sidebar .portal-project-row .portal-project-name { ${rules} }` : '';
}

export function createProjectTypography(ctx) {
  const values = { size: null, weight: null, color: null };
  // Per field, so only the failing input is marked invalid; replaced on change for a stable snapshot.
  let errors = { size: '', weight: '', color: '' };
  let disposed = false;
  let style;
  let snapshot = { ...values };
  const listeners = new Set();
  const publish = () => { snapshot = { ...values }; for (const listener of listeners) listener(); };
  const apply = () => { if (style) style.textContent = projectTypographyCSS(values); };
  for (const [field, { key, parse, name }] of Object.entries(FIELDS)) {
    try {
      values[field] = parse(ctx.storage.get(key, null));
    } catch {
      errors = { ...errors, [field]: `Saved ${name} could not be read. Hermes default is active.` };
    }
  }
  snapshot = { ...values };
  return {
    getSnapshot: () => snapshot,
    getErrors: () => errors,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    mount(document) {
      if (disposed || style) return;
      style = document.createElement('style');
      style.setAttribute('data-hdes', 'project-typography');
      apply();
      document.head.appendChild(style);
    },
    set(field, value) {
      if (disposed) return false;
      const { key, parse, name } = FIELDS[field];
      try {
        const next = parse(value);
        ctx.storage.set(key, next);
        if (ctx.storage.get(key, undefined) !== next) {
          throw new Error(`The ${name} could not be saved. The project names are unchanged.`);
        }
        values[field] = next;
        errors = { ...errors, [field]: '' };
        apply();
        publish();
        return true;
      } catch (failure) {
        errors = { ...errors, [field]: failure.message };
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