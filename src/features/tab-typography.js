export const TAB_FONT_SIZE_KEY = 'tab-font-size.v1';
export const TAB_FONT_WEIGHT_KEY = 'tab-font-weight.v1';

function parseNumber(value, pattern, message) {
  if (value === null || value === '') return null;
  const text = String(value).trim().replace(',', '.');
  if (!pattern.test(text)) throw new Error(message);
  return Number(text);
}

export function parseTabFontSize(value) {
  const message = 'Enter a font size between 8 and 20 px.';
  const size = parseNumber(value, /^\d+(?:\.\d+)?$/, message);
  if (size !== null && (size < 8 || size > 20)) throw new Error(message);
  return size;
}

export function parseTabFontWeight(value) {
  const message = 'Enter a font weight from 100 to 900 in steps of 100.';
  const weight = parseNumber(value, /^\d+$/, message);
  if (weight !== null && (weight < 100 || weight > 900 || weight % 100)) throw new Error(message);
  return weight;
}

const FIELDS = {
  size: { key: TAB_FONT_SIZE_KEY, parse: parseTabFontSize, name: 'tab font size' },
  weight: { key: TAB_FONT_WEIGHT_KEY, parse: parseTabFontWeight, name: 'tab font weight' },
};

// Only tab title text: PaneTab labels and the single-tab band pill title.
// Lead icons, agent avatars and close buttons sit outside both; !important beats the label's font-medium utility.
export function tabTypographyCSS({ size, weight }) {
  const rules = [size === null ? '' : `font-size: ${size}px !important;`,
    weight === null ? '' : `font-weight: ${weight} !important;`].filter(Boolean).join(' ');
  if (!rules) return '';
  const label = "[data-slot='pane-tab'] [data-slot='pane-tab-label']";
  return `${label}, ${label} *, [data-slot='portal-session-tab'] .portal-session-tab-title { ${rules} }\n`;
}

export function createTabTypography(ctx) {
  const values = { size: null, weight: null };
  // Per field, so only the failing input is marked invalid; replaced on change for a stable snapshot.
  let errors = { size: '', weight: '' };
  let disposed = false;
  let style;
  let snapshot = { ...values };
  const listeners = new Set();
  const publish = () => { snapshot = { ...values }; for (const listener of listeners) listener(); };
  const apply = () => { if (style) style.textContent = tabTypographyCSS(values); };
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
      style.setAttribute('data-hdes', 'tab-typography');
      style.textContent = tabTypographyCSS(values);
      document.head.appendChild(style);
    },
    set(field, value) {
      if (disposed) return false;
      const { key, parse, name } = FIELDS[field];
      try {
        const next = parse(value);
        ctx.storage.set(key, next);
        if (ctx.storage.get(key, undefined) !== next) {
          throw new Error(`The ${name} could not be saved. The tabs are unchanged.`);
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
