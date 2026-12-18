export const SIDEBAR_PADDING_KEY = 'sidebar-padding.v1';
export const PROJECT_INDENT_KEY = 'project-chat-indent.v1';
export const CHAT_ROW_SPACING_KEY = 'chat-row-spacing.v1';

export function parseSidebarSpacing(value) {
  if (value === null || value === '') return null;
  const text = String(value).trim().replace(',', '.');
  const number = Number(text);
  if (!/^\d+(?:\.\d+)?$/.test(text) || number < 0 || number > 48) {
    throw new Error('Enter a spacing between 0 and 48 px.');
  }
  return number;
}

const FIELDS = {
  padding: { key: SIDEBAR_PADDING_KEY, parse: parseSidebarSpacing, name: 'sidebar padding' },
  indent: { key: PROJECT_INDENT_KEY, parse: parseSidebarSpacing, name: 'project chat indentation' },
  rowSpacing: { key: CHAT_ROW_SPACING_KEY, parse: parseSidebarSpacing, name: 'chat entry spacing' },
};

// Override the native gutter, not the separate label and card padding.
export function sidebarSpacingCSS({ padding, indent, rowSpacing }) {
  return [
    padding === null ? '' : `.portal-sidebar { --portal-sidebar-gutter: ${padding}px; }`,
    indent === null ? '' : `.portal-sidebar .portal-project-chats { padding-inline-start: ${indent}px; }`,
    // Measured item padding also updates windowed rows; their virtualizer caches the list gap.
    rowSpacing == null ? '' : `.portal-sidebar .portal-session-item { padding-block: ${rowSpacing / 2}px; }`,
  ].filter(Boolean).join('\n');
}

export function createSidebarSpacing(ctx) {
  const values = { padding: null, indent: null, rowSpacing: null };
  // Per field, so only the failing input is marked invalid; replaced on change for a stable snapshot.
  let errors = { padding: '', indent: '', rowSpacing: '' };
  let disposed = false;
  let style;
  let snapshot = { ...values };
  const listeners = new Set();
  const publish = () => { snapshot = { ...values }; for (const listener of listeners) listener(); };
  const apply = () => { if (style) style.textContent = sidebarSpacingCSS(values); };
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
      style.setAttribute('data-hdes', 'sidebar-spacing');
      style.textContent = sidebarSpacingCSS(values);
      document.head.appendChild(style);
    },
    set(field, value) {
      if (disposed) return false;
      const { key, parse, name } = FIELDS[field];
      try {
        const next = parse(value);
        ctx.storage.set(key, next);
        if (ctx.storage.get(key, undefined) !== next) {
          throw new Error(`The ${name} could not be saved. The sidebar is unchanged.`);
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