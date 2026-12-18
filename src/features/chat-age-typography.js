import { parseTabFontWeight } from './tab-typography.js';

export const CHAT_AGE_FONT_WEIGHT_KEY = 'chat-age-font-weight.v1';

export function createChatAgeTypography(ctx) {
  let weight = null;
  let error = '';
  let style;
  let disposed = false;
  const listeners = new Set();
  const publish = () => { for (const listener of listeners) listener(); };
  const apply = () => {
    // Native time nodes contain the age only; agent names and live status are siblings.
    if (style) style.textContent = weight === null ? ''
      : `.portal-sidebar .portal-session-meta time { font-weight: ${weight}; }\n`;
  };
  try {
    weight = parseTabFontWeight(ctx.storage.get(CHAT_AGE_FONT_WEIGHT_KEY, null));
  } catch {
    error = 'Saved chat age font weight could not be read. Hermes default is active.';
  }
  return {
    getSnapshot: () => weight,
    getError: () => error,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    mount(document) {
      if (disposed || style) return;
      style = document.createElement('style');
      style.setAttribute('data-hdes', 'chat-age-typography');
      apply();
      document.head.appendChild(style);
    },
    set(value) {
      if (disposed) return false;
      try {
        const next = parseTabFontWeight(value);
        ctx.storage.set(CHAT_AGE_FONT_WEIGHT_KEY, next);
        if (ctx.storage.get(CHAT_AGE_FONT_WEIGHT_KEY, undefined) !== next) {
          throw new Error('Chat age font weight could not be saved. The sidebar is unchanged.');
        }
        weight = next;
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
