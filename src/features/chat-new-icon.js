export const NEW_CHAT_ICON_KEY = 'chat-new-icon.v1';

export function createChatNewIcon(ctx) {
  let enabled = ctx.storage.get(NEW_CHAT_ICON_KEY, false) === true;
  let error = '';
  let document;
  let observer;
  let style;
  let disposed = false;
  const buttons = new Set();
  const listeners = new Set();
  const publish = () => listeners.forEach((fn) => fn());
  const clear = () => {
    observer?.disconnect(); observer = undefined;
    for (const button of buttons) button.remove();
    buttons.clear(); style?.remove(); style = undefined;
  };
  const sync = () => {
    for (const button of buttons) {
      if (!button.isConnected || !button._hdesSource?.isConnected) {
        button.remove(); buttons.delete(button);
      }
    }
    if (document.documentElement.dataset.shell !== 'portal') {
      for (const button of buttons) button.remove();
      buttons.clear(); return;
    }
    for (const sidebar of document.querySelectorAll('.portal-sidebar')) {
      const source = sidebar.querySelector('.portal-new-session-main');
      const actions = sidebar.querySelector('[data-slot="portal-sidebar-head-actions"]');
      const search = [...(actions?.querySelectorAll('button') ?? [])]
        .filter((button) => button.dataset.hdes !== 'new-chat-icon').at(-1);
      if (!source || !search) continue;
      let button = [...buttons].find((item) => item._hdesSource === source);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button'; button.dataset.hdes = 'new-chat-icon';
        button.className = search.className;
        button.style.setProperty('-webkit-app-region', 'no-drag');
        button.style.flexShrink = '0';
        // Keep native session routing and draft creation on the host button.
        button._hdesSource = source;
        button.addEventListener('click', () => { if (!source.disabled) source.click(); });
        const icon = source.querySelector('svg')?.cloneNode(true);
        if (icon) { icon.setAttribute('aria-hidden', 'true'); button.appendChild(icon); }
        else button.textContent = '+';
        buttons.add(button);
      }
      const label = source.getAttribute('aria-label') || 'New chat';
      if (button.getAttribute('aria-label') !== label) {
        button.setAttribute('aria-label', label); button.title = label;
      }
      if (button.disabled !== source.disabled) button.disabled = source.disabled;
      if (actions.firstElementChild !== button) {
        actions.insertBefore(button, actions.firstChild);
      }
    }
  };
  const apply = () => {
    clear();
    if (!document || !enabled || disposed) return;
    style = document.createElement('style'); style.dataset.hdes = 'new-chat-icon';
    style.textContent = `html[data-shell="portal"] .portal-sidebar:has([data-hdes="new-chat-icon"]) .portal-new-session-main { display: none !important; }
html[data-shell="portal"] .portal-sidebar:has([data-hdes="new-chat-icon"]) [data-slot="new-session-split"]:not(:has(.portal-new-session-picker)) { display: none !important; }`;
    document.head.appendChild(style);
    sync();
    observer = new document.defaultView.MutationObserver(sync);
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-shell', 'aria-label', 'disabled'] });
  };
  return {
    getSnapshot: () => enabled,
    getError: () => error,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    set(value) {
      if (disposed) return false;
      if (typeof value !== 'boolean') { error = 'Choose whether the new chat icon is enabled.'; publish(); return false; }
      try {
        ctx.storage.set(NEW_CHAT_ICON_KEY, value);
        if (ctx.storage.get(NEW_CHAT_ICON_KEY, null) !== value) throw Error('Preference was not saved');
        enabled = value; error = ''; apply(); publish(); return true;
      } catch { error = 'New chat icon settings could not be saved.'; publish(); return false; }
    },
    mount(value) { document = value; apply(); },
    dispose() { if (disposed) return; disposed = true; clear(); listeners.clear(); },
  };
}
