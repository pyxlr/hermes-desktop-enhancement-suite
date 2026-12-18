import { host, queryClient, useValue } from '@hermes/plugin-sdk';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { jsx } from 'react/jsx-runtime';

// The build appends the original Inbox modules in their shared lexical scope.
const ID = 'hdes';
let pluginStorage = null;

function createInboxStorage(storage, win = globalThis.window) {
  const reads = new Map();
  const read = (key) => {
    const local = win?.localStorage;
    if (!local) return storage.get(key);
    const raw = local.getItem(`hermes.plugin.${ID}.${key}`);
    return raw === null ? undefined : JSON.parse(raw);
  };
  return {
    get(key, fallback) {
      const value = read(key);
      reads.set(key, JSON.stringify(value));
      return value === undefined ? fallback : value;
    },
    set(key, value) {
      if (reads.has(key) && JSON.stringify(read(key)) !== reads.get(key)) {
        throw new Error('Inbox storage changed in another window. Retry the action.');
      }
      storage.set(key, value);
    },
  };
}

export function createDynamicInbox(ctx) {
  if (pluginStorage) throw new Error('HDES Inbox is already registered.');
  const storage = createInboxStorage(ctx.storage);
  pluginStorage = storage;
  let doc, inbox, disposed = false, error = '';
  let enabled = readCodexInboxMode() === 'on';
  const cleanups = [];
  const listeners = new Set();
  const publish = () => listeners.forEach(fn => fn());
  const stop = () => {
    const errors = [];
    for (const cleanup of cleanups.splice(0).reverse()) {
      try { cleanup(); } catch (failure) { errors.push(failure); }
    }
    inbox = null;
    doc?.documentElement?.removeAttribute('data-hdes-dynamic-sidebar');
    doc?.documentElement?.removeAttribute('data-hdes-dynamic-floating-sidebar');
    if (errors.length) throw new AggregateError(errors, 'HDES Inbox cleanup failed.');
  };
  const start = () => {
    if (disposed || inbox || !doc?.body || readCodexInboxMode() !== 'on') return;
    try {
      doc.documentElement.setAttribute('data-hdes-dynamic-sidebar', 'true');
      doc.documentElement.setAttribute('data-hdes-dynamic-floating-sidebar', 'on');
      inbox = installCodexInboxRuntime({ storage, host, document: doc, window: doc.defaultView });
      cleanups.push(() => inbox.dispose());
      const lifetime = { onDispose: fn => cleanups.push(fn) };
      startCodexInboxObserver(lifetime, inbox);
      startCodexInboxMenuOpenObserver(lifetime, inbox);
      cleanups.push(connectCodexInboxEvents(inbox));
      publish();
    } catch (failure) {
      stop();
      throw failure;
    }
  };
  const controller = {
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    getSnapshot: () => enabled,
    getError: () => error,
    set(value) {
      if (disposed) return false;
      try {
        if (typeof value !== 'boolean') throw new Error('Choose On or Off.');
        storage.get('inbox');
        storage.set('inbox', value ? 'on' : 'off');
        if (storage.get('inbox') !== (value ? 'on' : 'off')) throw new Error('Inbox setting was not saved.');
        if (value) start(); else stop();
        enabled = value;
        error = '';
        publish();
        return true;
      } catch (failure) {
        error = failure.message;
        publish();
        return false;
      }
    },
    mount(document) {
      doc = document;
      doc?.addEventListener?.('DOMContentLoaded', start, { once: true });
      start();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      try { stop(); } finally {
        doc?.removeEventListener?.('DOMContentLoaded', start);
        if (pluginStorage === storage) pluginStorage = null;
        listeners.clear();
      }
    },
  };
  // Contributions stay registered with HDES; disabled Inbox slots render nothing.
  function NativeSlot({ sessionId, component }) {
    useSyncExternalStore(controller.subscribe, () => inbox);
    return inbox ? jsx(component, { sessionId, inbox }) : null;
  }
  try {
    ctx.register({ id: 'inbox-settled-badge', area: 'sessionRow.trailing',
      data: { render: ({ sessionId }) => jsx(NativeSlot, { sessionId, component: CodexSettledBadge }) } });
    ctx.register({ id: 'inbox-open-intent', area: 'sessionRow.leading',
      data: { render: ({ sessionId }) => jsx(NativeSlot, { sessionId, component: CodexInboxNativeOpenIntent }) } });
  } catch (failure) { controller.dispose(); throw failure; }
  return controller;
}
