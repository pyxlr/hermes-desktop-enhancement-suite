export const SHIFT_PIN_KEY = 'session-shift-pin.v1';

// Forward the gesture to the native row, bypassing child controls that swallow it.
// The native handler owns pin identity, remote routing and persistence.
export function createSessionShiftPin(ctx) {
  let enabled = ctx.storage.get(SHIFT_PIN_KEY, false) === true;
  let error = '';
  let document;
  let disposed = false;
  let attached = false;
  const forwarded = new WeakSet();
  const listeners = new Set();
  const publish = () => listeners.forEach((fn) => fn());
  let pendingMenu;
  const chatTab = (event) => {
    if (event.button !== 0 || !event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return null;
    const target = event.target;
    const tab = target?.closest?.('[data-slot="pane-tab"][data-tree-tab]');
    const id = tab?.getAttribute('data-tree-tab');
    if (!tab || !(id === 'workspace' || id?.startsWith('session-tile:'))) return null;
    if (target.closest('button, input, textarea, select, a, [contenteditable="true"], [role="menuitem"]')) return null;
    return tab;
  };
  const press = (event) => {
    if (!chatTab(event)) return;
    // Claim the press before the native tab selection/drag handler runs.
    event.preventDefault(); event.stopImmediatePropagation();
  };
  const pinTab = (tab, event) => {
    if (pendingMenu || document.querySelector('[role="menu"]')) return;
    const view = document.defaultView;
    let timer;
    const close = () => (document.querySelector('[role="menu"]') ?? tab)
      .dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const cancel = (dismiss = false) => {
      observer.disconnect(); view.clearTimeout(timer); pendingMenu = undefined;
      if (dismiss) close();
    };
    const select = () => {
      if (!tab.isConnected || !enabled || disposed) { cancel(true); return; }
      const items = [...document.querySelectorAll('[role="menu"] [role="menuitem"]')]
        .filter((item) => item.querySelector('.codicon-pin'));
      if (items.length !== 1) return;
      const item = items[0];
      cancel();
      if (item.getAttribute('aria-disabled') !== 'true') { error = ''; publish(); item.click(); }
      else close();
    };
    const observer = new view.MutationObserver(select);
    pendingMenu = () => cancel(true);
    observer.observe(document.body, { childList: true, subtree: true });
    timer = view.setTimeout(() => {
      error = 'The native chat tab pin action is unavailable. Use the tab context menu.';
      cancel(true); publish();
    }, 1000);
    // Native menu owns owner-qualified identity, pin state and persistence.
    tab.dispatchEvent(new view.MouseEvent('contextmenu', {
      bubbles: true, cancelable: true, button: 2, view,
      clientX: event.clientX, clientY: event.clientY,
    }));
    select();
  };
  const click = (event) => {
    const tab = chatTab(event);
    if (tab) {
      event.preventDefault(); event.stopImmediatePropagation();
      pinTab(tab, event); return;
    }
    if (forwarded.has(event) || event.button !== 0 || !event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    const row = target?.closest?.('.portal-session-row');
    if (!row || target.closest('input, textarea, select, [contenteditable="true"], a, [role="menuitem"]')) return;
    const control = target.closest('button');
    if (control && !control.classList.contains('portal-session-open')) return;
    if (!row.querySelector('.portal-session-open')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const nativeClick = new document.defaultView.MouseEvent('click', {
      bubbles: true, cancelable: true, button: 0, shiftKey: true,
      clientX: event.clientX, clientY: event.clientY, view: document.defaultView,
    });
    forwarded.add(nativeClick);
    row.dispatchEvent(nativeClick);
  };
  const sync = () => {
    if (!document) return;
    if (enabled && !attached && !disposed) {
      document.addEventListener('click', click, true);
      document.addEventListener('pointerdown', press, true);
      attached = true;
    }
    if ((!enabled || disposed) && attached) {
      document.removeEventListener('click', click, true);
      document.removeEventListener('pointerdown', press, true);
      pendingMenu?.(); attached = false;
    }
  };
  return {
    getSnapshot: () => enabled,
    getError: () => error,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    mount(target) { if (!disposed && !document) { document = target; sync(); } },
    set(value) {
      if (disposed) return false;
      try {
        if (typeof value !== 'boolean') throw new Error('Choose whether Shift-click pinning is enabled.');
        ctx.storage.set(SHIFT_PIN_KEY, value);
        if (ctx.storage.get(SHIFT_PIN_KEY, null) !== value) throw new Error('Shift-click settings could not be saved.');
        enabled = value; error = ''; sync(); publish(); return true;
      } catch (failure) { error = failure.message; publish(); return false; }
    },
    dispose() { disposed = true; sync(); listeners.clear(); },
  };
}
