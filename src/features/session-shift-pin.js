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
  const click = (event) => {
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
    if (enabled && !attached && !disposed) { document.addEventListener('click', click, true); attached = true; }
    if ((!enabled || disposed) && attached) { document.removeEventListener('click', click, true); attached = false; }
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
