export const NEW_CHAT_ICON_KEY = 'chat-new-icon.v1';
export const NEW_CHAT_COLOR_KEY = 'chat-new-icon-color.v1';
const validColor = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const foreground = (color) => {
  const channels = [1, 3, 5].map((offset) => parseInt(color.slice(offset, offset + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  return luminance > 0.179 ? '#000000' : '#ffffff';
};

export function createChatNewIcon(ctx) {
  let enabled = ctx.storage.get(NEW_CHAT_ICON_KEY, false) === true;
  const savedColor = ctx.storage.get(NEW_CHAT_COLOR_KEY, null);
  let color = validColor(savedColor) ? savedColor.toLowerCase() : null;
  let error = '';
  let document;
  let observer;
  let style;
  let disposed = false;
  const buttons = new Set();
  const pickers = new Map();
  const listeners = new Set();
  const restorePicker = (picker, entry) => {
    entry.resize.disconnect();
    entry.anchor.remove();
    entry.icon.removeAttribute('data-hdes-chat-split');
    picker.removeAttribute('data-hdes-agent-trigger');
    picker.parentElement?.removeAttribute('data-hdes-agent-row');
    for (const key of ['left', 'top', 'width', 'height', 'background', 'foreground']) picker.style.removeProperty(`--hdes-agent-${key}`);
    pickers.delete(picker);
  };
  const publish = () => listeners.forEach((fn) => fn());
  const clear = () => {
    observer?.disconnect(); observer = undefined;
    for (const [picker, entry] of pickers) restorePicker(picker, entry);
    document?.defaultView?.removeEventListener('resize', sync);
    document?.removeEventListener?.('scroll', sync, true);
    for (const button of buttons) button.remove();
    buttons.clear(); style?.remove(); style = undefined;
  };
  const sync = () => {
    for (const [picker, entry] of pickers) {
      if (!picker.isConnected || !entry.icon.isConnected || document.documentElement.dataset.shell !== 'portal') restorePicker(picker, entry);
    }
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
        .filter((button) => !button.dataset.hdes).at(-1);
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
      if (color) {
        button.style.setProperty('background-color', color, 'important');
        button.style.setProperty('color', foreground(color), 'important');
      } else {
        button.style.removeProperty('background-color'); button.style.removeProperty('color');
      }
      if (actions.firstElementChild !== button) {
        actions.insertBefore(button, actions.firstChild);
      }
      const picker = source.parentElement.querySelector('.portal-new-session-picker');
      if (!picker) continue;
      let entry = pickers.get(picker);
      if (entry && entry.icon !== button) { restorePicker(picker, entry); entry = undefined; }
      if (!entry) {
        const anchor = document.createElement('span');
        anchor.dataset.hdes = 'new-chat-agent-anchor';
        anchor.setAttribute('aria-hidden', 'true');
        anchor.style.cssText = 'display:block;flex:0 0 auto;width:30px;height:30px;';
        const position = () => {
          const rect = anchor.getBoundingClientRect();
          for (const key of ['left', 'top', 'width', 'height']) {
            const value = `${rect[key]}px`;
            if (picker.style.getPropertyValue(`--hdes-agent-${key}`) !== value) picker.style.setProperty(`--hdes-agent-${key}`, value);
          }
        };
        const resize = new document.defaultView.ResizeObserver(position);
        entry = { anchor, icon: button, resize, position };
        pickers.set(picker, entry);
        resize.observe(actions);
        resize.observe(sidebar);
        picker.dataset.hdesAgentTrigger = '';
        picker.parentElement.dataset.hdesAgentRow = '';
        button.dataset.hdesChatSplit = '';
      }
      if (actions.firstElementChild !== button || button.nextElementSibling !== entry.anchor) {
        actions.insertBefore(button, actions.firstChild);
        actions.insertBefore(entry.anchor, button.nextSibling);
      }
      const gap = document.defaultView.getComputedStyle(actions).columnGap;
      const margin = `-${parseFloat(gap) || 0}px`;
      if (entry.anchor.style.marginLeft !== margin) entry.anchor.style.marginLeft = margin;
      picker.style.setProperty('--hdes-agent-background', color || 'var(--chrome-action-hover, var(--ui-bg-secondary))');
      picker.style.setProperty('--hdes-agent-foreground', color ? foreground(color) : 'var(--ui-text-secondary)');
      entry.position();
    }
  };
  const apply = () => {
    clear();
    if (!document || !enabled || disposed) return;
    style = document.createElement('style'); style.dataset.hdes = 'new-chat-icon';
    style.textContent = `html[data-shell="portal"] .portal-sidebar:has([data-hdes="new-chat-icon"]) .portal-new-session-main { display: none !important; }
html[data-shell="portal"] .portal-sidebar:has([data-hdes="new-chat-icon"]) [data-slot="new-session-split"] { display: none !important; }
html[data-shell="portal"] .portal-sidebar:has([data-hdes="new-chat-icon"]) [data-hdes-agent-row] { display: contents !important; }
html[data-shell="portal"] .portal-sidebar [data-hdes-agent-trigger] { position: fixed !important; left: var(--hdes-agent-left) !important; top: var(--hdes-agent-top) !important; width: var(--hdes-agent-width) !important; height: var(--hdes-agent-height) !important; padding: 0 !important; margin: 0 !important; border: 0 !important; border-radius: 4px !important; z-index: 20; -webkit-app-region: no-drag; }
html[data-shell="portal"] .portal-sidebar [data-hdes-agent-trigger] .portal-section-chevron { display: none; }`;
    style.textContent += `
html[data-shell="portal"] .portal-sidebar [data-hdes-agent-trigger], html[data-shell="portal"] .portal-sidebar [data-hdes-chat-split] { box-sizing: border-box !important; border: 1px solid var(--ui-stroke-secondary, var(--border)) !important; background-color: var(--chrome-action-hover, var(--ui-bg-secondary)) !important; }
html[data-shell="portal"] .portal-sidebar [data-hdes-agent-trigger] { border-radius: 0 4px 4px 0 !important; border-left: 0 !important; background-color: var(--hdes-agent-background) !important; color: var(--hdes-agent-foreground) !important; }
html[data-shell="portal"] .portal-sidebar [data-hdes-chat-split] { border-radius: 4px 0 0 4px !important; }
html[data-shell="portal"] .portal-sidebar [data-hdes-agent-trigger]:hover, html[data-shell="portal"] .portal-sidebar [data-hdes-chat-split]:hover { filter: brightness(1.12); }`;
    document.head.appendChild(style);
    sync();
    document.defaultView.addEventListener('resize', sync);
    document.addEventListener('scroll', sync, true);
    observer = new document.defaultView.MutationObserver(sync);
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-shell', 'aria-label', 'disabled'] });
  };
  return {
    getSnapshot: () => enabled,
    getColor: () => color,
    setColor(value) {
      if (disposed) return false;
      if (value !== null && !validColor(value)) {
        error = 'Choose a color in #RRGGBB format.'; publish(); return false;
      }
      const next = value === null ? null : value.toLowerCase();
      try {
        ctx.storage.set(NEW_CHAT_COLOR_KEY, next);
        if (ctx.storage.get(NEW_CHAT_COLOR_KEY, undefined) !== next) throw Error('Preference was not saved');
        color = next; error = ''; if (document && enabled) sync(); publish(); return true;
      } catch { error = 'New chat icon color could not be saved.'; publish(); return false; }
    },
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
