export const SESSION_PROJECT_DROP_KEY = 'session-project-drop.v1';

const DRAG_THRESHOLD_PX = 4;
const MENU_TIMEOUT_MS = 1500;
const MARKER = 'data-hdes-session-drop';
const PENDING = 'data-hdes-session-move';
const ROW = '.portal-session-row';
const ITEM = '.portal-session-item[data-session-key]';
const PROJECT = '[data-slot="portal-project-item"]';
const AGENT = '[data-slot="agent-group"]';
const PROJECT_GROUP = '[data-slot="portal-project-group"]';
const MENU = '[role="menu"]';
const MESSAGES = Object.freeze({
  busy: 'A chat move is already in progress.',
  agent: 'Chats can only move into project folders of their own agent.',
  ambiguous: 'Another project folder of this agent has the same name. Use the chat context menu instead.',
  gone: 'The dragged chat or project folder is no longer in the sidebar.',
  menuOpen: 'Close the open menu before dropping a chat on a project folder.',
  disabled: 'The native Move to project action is unavailable for this chat.',
  missing: 'The native Move to project menu does not offer this project folder.',
  timeout: 'The native Move to project action is unavailable. Use the chat context menu.',
});

// The host keys each portal row by JSON [connection_id, profile, session id]
// (simplified-session-identity.ts sessionRowKey). Anything else is not a stored chat.
export function parseSessionKey(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  let parsed;
  try { parsed = JSON.parse(value); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.length !== 3 || !parsed.every((part) => typeof part === 'string')) return null;
  const [connectionId, profile, id] = parsed;
  if (!profile.trim() || !id.trim()) return null;
  return { connectionId, profile, id };
}

const projectName = (item) => (item.querySelector('.portal-project-name')?.textContent ?? '').trim();
const disabled = (element) => element.getAttribute('aria-disabled') === 'true' || element.hasAttribute('data-disabled');

// Forward drops to the native "Move to project" row action. That action owns
// owner routing, backend membership writes, optimistic state, success toasts and undo.
export function createSessionProjectDrop(ctx, host = {}) {
  let enabled = ctx.storage.get(SESSION_PROJECT_DROP_KEY, false) === true;
  let error = '';
  let document;
  let view;
  let style;
  let attached = false;
  let disposed = false;
  let drag;
  let job;
  let reveal;
  const listeners = new Set();
  const publish = () => listeners.forEach((fn) => fn());
  const fail = (message) => {
    error = message; publish();
    try { if (typeof host?.notify === 'function') host.notify({ kind: 'error', title: 'HDES', message }); } catch {}
  };

  const portal = () => document.documentElement.dataset.shell === 'portal';
  const setMarker = (target, state) => {
    if (drag.marked && drag.marked !== target) drag.marked.removeAttribute(MARKER);
    drag.marked = target ?? undefined;
    if (target && target.getAttribute(MARKER) !== state) target.setAttribute(MARKER, state);
  };
  const endDrag = () => {
    drag?.marked?.removeAttribute(MARKER);
    drag = undefined;
  };

  // Validate a project folder against the dragged row: same agent, unique name, not its current folder.
  const resolveTarget = (source, target) => {
    const agent = source.closest(AGENT);
    const name = projectName(target);
    if (!agent || target.closest(AGENT) !== agent || !name) return { state: 'invalid', reason: 'agent' };
    if (target.dataset.dragging === 'true' || target.querySelector('.portal-project-row.is-renaming')) return { state: 'invalid', reason: 'gone' };
    const namesakes = [...agent.querySelectorAll(PROJECT)].filter((item) => projectName(item) === name);
    if (namesakes.length !== 1) return { state: 'invalid', reason: 'ambiguous' };
    if (source.closest(PROJECT_GROUP) && source.closest(PROJECT_GROUP) === target.closest(PROJECT_GROUP)) return { state: 'same' };
    return { state: 'valid', name, agentLabel: agent.getAttribute('aria-label') ?? '' };
  };
  const projectAt = (x, y) => {
    for (const item of document.querySelectorAll(`.portal-sidebar ${PROJECT}`)) {
      const rect = item.getBoundingClientRect();
      if (rect.width && rect.height && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return item;
    }
    return null;
  };

  // Keep the forwarded native menu hidden through its closing animation, then reveal menus again.
  const stopReveal = () => {
    if (!reveal) return;
    reveal.observer.disconnect(); view.clearTimeout(reveal.timer); reveal = undefined;
    document.documentElement.removeAttribute(PENDING);
  };
  const revealWhenClosed = () => {
    stopReveal();
    if (!document.querySelector(MENU)) { document.documentElement.removeAttribute(PENDING); return; }
    const observer = new view.MutationObserver(() => { if (!document.querySelector(MENU)) stopReveal(); });
    reveal = { observer, timer: view.setTimeout(stopReveal, MENU_TIMEOUT_MS) };
    observer.observe(document.body, { childList: true, subtree: true });
  };
  const finishJob = (message, close = false, select) => {
    if (!job) return;
    const current = job;
    job = undefined;
    current.observer?.disconnect();
    view.clearTimeout(current.timer);
    if (close) {
      const menu = document.querySelector(MENU);
      menu?.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    }
    select?.click();
    if (current.opened) revealWhenClosed();
    if (message) fail(message);
    else if (error) { error = ''; publish(); }
  };
  // Drive the open native menu one step at a time; mutations re-enter until the item is selected.
  const advance = () => {
    if (!job || !job.opened) return;
    if (!job.trigger) {
      const triggers = [...document.querySelectorAll(`${MENU} [data-slot="context-menu-sub-trigger"]`)]
        .filter((trigger) => trigger.querySelector('.codicon-folder'));
      if (!triggers.length) return;
      if (triggers.length !== 1 || disabled(triggers[0])) { finishJob(MESSAGES.disabled, true); return; }
      job.trigger = triggers[0];
      job.trigger.click();
    }
    const contentId = job.trigger.getAttribute('aria-controls');
    const content = contentId ? document.getElementById(contentId) : null;
    if (!content || !content.querySelector('[role="menuitem"]')) return;
    const items = [...content.querySelectorAll('[role="menuitem"]')]
      .filter((item) => (item.querySelector('.truncate')?.textContent ?? '').trim() === job.name);
    if (items.length !== 1) { finishJob(items.length ? MESSAGES.ambiguous : MESSAGES.missing, true); return; }
    const [item] = items;
    if (item.querySelector('.codicon-check')) { finishJob('', true); return; }
    if (disabled(item)) { finishJob(MESSAGES.disabled, true); return; }
    finishJob('', false, item);
  };
  const startJob = () => {
    if (!job || job.opened) return;
    if (!enabled || disposed || !portal()) { finishJob(''); return; }
    if (document.querySelector(MENU)) { finishJob(MESSAGES.menuOpen); return; }
    // Re-resolve both ends by their native identity: the drop may have re-rendered either row.
    const sources = [...document.querySelectorAll(ITEM)].filter((item) =>
      item.getAttribute('data-session-key') === job.key && item.closest(AGENT)?.getAttribute('aria-label') === job.agentLabel);
    const row = sources.length === 1 ? sources[0].querySelector(ROW) : null;
    const targets = row ? [...row.closest(AGENT).querySelectorAll(PROJECT)].filter((item) => projectName(item) === job.name) : [];
    if (!row || targets.length !== 1) { finishJob(targets.length > 1 ? MESSAGES.ambiguous : MESSAGES.gone); return; }
    const resolved = resolveTarget(row, targets[0]);
    if (resolved.state === 'same') { finishJob(''); return; }
    if (resolved.state !== 'valid') { finishJob(MESSAGES[resolved.reason]); return; }
    job.opened = true;
    stopReveal();
    document.documentElement.setAttribute(PENDING, '');
    job.observer = new view.MutationObserver(advance);
    job.observer.observe(document.body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-state', 'aria-controls', 'aria-disabled', 'data-disabled'] });
    job.timer = view.setTimeout(() => finishJob(MESSAGES.timeout, true), MENU_TIMEOUT_MS);
    const rect = row.getBoundingClientRect();
    row.dispatchEvent(new view.MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, view,
      clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }));
    advance();
  };

  const handlers = {
    pointerdown(event) {
      endDrag();
      if (event.button !== 0 || event.pointerType === 'touch' || event.ctrlKey || event.metaKey || event.altKey || !portal()) return;
      const target = event.target;
      const row = target?.closest?.(ROW);
      const item = row?.closest(ITEM);
      if (!item || !row.contains(target) || !item.closest('.portal-sidebar')) return;
      if (target.closest('.portal-row-action, input, textarea, select, [contenteditable="true"]')) return;
      if (row.dataset.provisional === 'true' || !item.hasAttribute('data-actions')) return;
      const key = item.getAttribute('data-session-key');
      if (!parseSessionKey(key)) return;
      drag = { item, key, x: event.clientX, y: event.clientY, engaged: false, pointerId: event.pointerId };
    },
    pointermove(event) {
      if (!drag || (drag.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
      if (!drag.engaged) {
        if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_THRESHOLD_PX) return;
        drag.engaged = true;
      }
      if (!drag.item.isConnected) { endDrag(); return; }
      const target = projectAt(event.clientX, event.clientY);
      drag.target = target ? resolveTarget(drag.item, target) : undefined;
      setMarker(target, drag.target?.state);
    },
    pointerup(event) {
      if (!drag || (drag.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
      handlers.pointermove(event);
      const current = drag;
      endDrag();
      if (!current?.engaged || !current.target || current.target.state === 'same') return;
      if (current.target.state !== 'valid') { fail(MESSAGES[current.target.reason]); return; }
      if (job) { fail(MESSAGES.busy); return; }
      // Let the native pointer and list drags finish their own release first.
      job = { key: current.key, name: current.target.name, agentLabel: current.target.agentLabel };
      job.timer = view.setTimeout(startJob, 0);
    },
    pointercancel: () => endDrag(),
    // Element blurs also reach a window capture listener; only window focus loss ends a drag.
    blur(event) { if (event.target === view) endDrag(); },
    keydown(event) { if (event.key === 'Escape') endDrag(); },
  };

  const detach = () => {
    endDrag();
    if (job) finishJob('', job.opened);
    stopReveal();
    // The pending marker only exists while attached; a never-enabled controller leaves the DOM untouched.
    if (attached) document.documentElement.removeAttribute(PENDING);
    if (attached) for (const [name, handler] of Object.entries(handlers)) view.removeEventListener(name, handler, true);
    attached = false;
    style?.remove(); style = undefined;
  };
  const attach = () => {
    if (!document || attached || !enabled || disposed) return;
    // Window capture runs before the native drag session's own window listeners.
    for (const [name, handler] of Object.entries(handlers)) view.addEventListener(name, handler, true);
    attached = true;
    style = document.createElement('style');
    style.dataset.hdes = 'session-project-drop';
    style.textContent = `.portal-sidebar [${MARKER}] { border-radius: var(--portal-radius-control, 6px); outline-offset: -2px; }
.portal-sidebar [${MARKER}="valid"] { outline: 2px solid var(--portal-focus-ring-color, var(--ui-accent, Highlight)); }
.portal-sidebar [${MARKER}="invalid"] { outline: 2px dashed var(--ui-stroke-secondary, GrayText); opacity: .6; }
.portal-sidebar [${MARKER}="same"] { outline: 1px dashed var(--ui-text-tertiary, GrayText); }
html[${PENDING}] :is([data-slot="context-menu-content"], [data-slot="context-menu-sub-content"]) { opacity: 0 !important; }`;
    document.head.appendChild(style);
  };

  return {
    getSnapshot: () => enabled,
    getError: () => error,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    mount(target) {
      if (disposed || document) return;
      document = target; view = target.defaultView; attach();
    },
    set(value) {
      if (disposed) return false;
      try {
        if (typeof value !== 'boolean') throw new Error('Choose whether chats can be dragged into project folders.');
        ctx.storage.set(SESSION_PROJECT_DROP_KEY, value);
        if (ctx.storage.get(SESSION_PROJECT_DROP_KEY, null) !== value) throw new Error('Drag into project settings could not be saved.');
        enabled = value; error = '';
        if (document) { detach(); attach(); }
        publish(); return true;
      } catch (failure) { error = failure.message; publish(); return false; }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (document) detach();
      listeners.clear();
    },
  };
}
