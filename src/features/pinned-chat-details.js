export const PINNED_AGENT_KEY = 'pinned-chat-agent.v1';
export const PINNED_MACHINE_KEY = 'pinned-chat-machine.v1';
export const PINNED_LOGO_KEY = 'pinned-chat-logo.v1';

// Match the host's complete owner label, never a namesake on another machine.
export function findPinnedAgentLogo(source, agents = []) {
  const label = (source.textContent || '').trim();
  const parts = label.split(' · ');
  const profileLabel = parts[0];
  const machine = parts.slice(1).join(' · ');
  const displayName = (profile) => profile === 'default' ? 'Hermes' : profile;
  const owners = agents.filter((agent) =>
    displayName(agent.targetProfile || agent.profile) === profileLabel &&
    (!machine || agent.connectionLabel === machine));
  const names = new Set([profileLabel]);
  if (owners.length === 1) {
    const owner = owners[0];
    for (const name of [owner.profileMetadata?.title, owner.profileMetadata?.display_name,
      displayName(owner.profile)]) if (name) names.add(name.trim());
  }
  const groups = [...(source.closest('.portal-sidebar')?.querySelectorAll('[data-slot="agent-group"]') || [])];
  const matches = groups.filter((group) => {
    const owner = group.getAttribute('aria-label') || '';
    const split = owner.lastIndexOf(' · ');
    const name = split < 0 ? owner : owner.slice(0, split);
    const gateway = split < 0 ? '' : owner.slice(split + 3);
    return names.has(name) && (!machine || gateway === machine);
  });
  return matches.length === 1 ? matches[0].querySelector('[data-slot="agent-heading"] [data-slot="agent-orb"]') : null;
}

// The host renders the pinned agent and machine in one label.
// Keep that React-owned label intact and display an owned projection beside it.
export function projectPinnedLabel(label, showAgent, showMachine) {
  const split = label.indexOf(' · ');
  const agent = split < 0 ? label : label.slice(0, split);
  const machine = split < 0 ? '' : label.slice(split + 3);
  return [showAgent ? agent : '', showMachine ? machine : ''].filter(Boolean).join(' · ');
}

export function createPinnedChatDetails(ctx, host = {}) {
  let showAgent = ctx.storage.get(PINNED_AGENT_KEY, true) !== false;
  let showMachine = ctx.storage.get(PINNED_MACHINE_KEY, true) !== false;
  let showLogo = ctx.storage.get(PINNED_LOGO_KEY, false) === true;
  let error = '';
  let document;
  let observer;
  let style;
  let disposed = false;
  let agents = [];
  let rosterGeneration = 0;
  const refreshAgents = () => {
    const generation = ++rosterGeneration;
    if (!showLogo || disposed || typeof host?.agents !== 'function') return;
    Promise.resolve().then(() => host.agents()).then((roster) => {
      if (disposed || generation !== rosterGeneration) return;
      agents = Array.isArray(roster?.agents) ? roster.agents : [];
      if (document && showLogo) sync();
    }).catch(() => {});
  };
  const projections = new Map();
  const listeners = new Set();
  const clearProjection = (source, projection) => {
    source.removeAttribute('data-hdes-pinned-details');
    projection.remove();
    projections.delete(source);
  };
  const sync = () => {
    const supported = document.documentElement.dataset.shell === 'portal';
    const sources = new Set(supported ? document.querySelectorAll('.portal-sidebar [data-slot="pinned-section"] .portal-session-meta-agent:not([data-hdes="pinned-chat-details"])') : []);
    for (const [source, projection] of projections) {
      if (!sources.has(source)) clearProjection(source, projection);
    }
    for (const source of sources) {
      let projection = projections.get(source);
      if (!projection) {
        projection = document.createElement('span');
        projection.dataset.hdes = 'pinned-chat-details';
        projection.className = source.className;
        projections.set(source, projection);
      }
      const logo = showLogo ? findPinnedAgentLogo(source, agents) : null;
      const text = projectPinnedLabel(source.textContent || '', (showAgent || showLogo) && !logo, showMachine);
      const signature = JSON.stringify([text, logo?.outerHTML || '']);
      if (projection._hdesSignature !== signature) {
        projection.replaceChildren();
        if (logo) {
          const clone = logo.cloneNode(true);
          clone.removeAttribute('id');
          clone.style.width = '16px'; clone.style.height = '16px';
          clone.style.flexShrink = '0';
          projection.append(clone);
          projection.title = (source.textContent || '').split(' · ')[0];
          projection.setAttribute('aria-label', projection.title);
        } else {
          projection.removeAttribute('title'); projection.removeAttribute('aria-label');
        }
        if (text) projection.append(document.createTextNode(logo ? ` · ${text}` : text));
        projection._hdesSignature = signature;
      }
      projection.style.display = 'inline-flex'; projection.style.alignItems = 'center';
      projection.style.gap = '4px';
      if (source.nextSibling !== projection) source.after(projection);
      if (source.getAttribute('data-hdes-pinned-details') !== (text || logo ? 'partial' : 'hidden')) {
        source.setAttribute('data-hdes-pinned-details', text || logo ? 'partial' : 'hidden');
      }
    }
  };
  const clear = () => {
    observer?.disconnect(); observer = undefined;
    for (const [source, projection] of projections) clearProjection(source, projection);
    style?.remove(); style = undefined;
  };
  const apply = () => {
    clear();
    if (!document || disposed || (showAgent && showMachine && !showLogo)) return;
    style = document.createElement('style');
    style.dataset.hdes = 'pinned-chat-details';
    style.textContent = `.portal-sidebar [data-hdes-pinned-details] { display: none !important; }
.portal-sidebar [data-hdes-pinned-details="hidden"] + [data-hdes="pinned-chat-details"],
.portal-sidebar [data-hdes-pinned-details="hidden"] + [data-hdes="pinned-chat-details"] + .portal-session-meta-sep { display: none !important; }`;
    document.head.appendChild(style);
    sync();
    observer = new document.defaultView.MutationObserver((records) => {
      if (records.some((record) => {
        const target = record.target.nodeType === 3 ? record.target.parentElement : record.target;
        if (target?.closest?.('[data-hdes="pinned-chat-details"]')) return false;
        return target === document.documentElement || target?.closest?.('.portal-sidebar') ||
          [...record.addedNodes, ...record.removedNodes].some((node) =>
            node.matches?.('.portal-sidebar') || node.querySelector?.('.portal-sidebar'));
      })) sync();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['class', 'aria-label', 'src', 'style', 'data-avatar-index', 'data-inverted', 'data-mask'] });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-shell'] });
  };
  const set = (key, value) => {
    if (disposed) return false;
    if (typeof value !== 'boolean') { error = 'Choose whether pinned chat details are visible.'; listeners.forEach((fn) => fn()); return false; }
    try {
      ctx.storage.set(key, value);
      if (ctx.storage.get(key, null) !== value) throw Error('Preference was not saved');
      if (key === PINNED_AGENT_KEY) showAgent = value;
      else if (key === PINNED_MACHINE_KEY) showMachine = value;
      else showLogo = value;
      error = ''; apply(); refreshAgents(); listeners.forEach((fn) => fn()); return true;
    } catch {
      error = 'Pinned chat details could not be saved.';
      listeners.forEach((fn) => fn()); return false;
    }
  };
  return {
    getAgent: () => showAgent,
    getMachine: () => showMachine,
    getLogo: () => showLogo,
    getError: () => error,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setAgent: (value) => set(PINNED_AGENT_KEY, value),
    setMachine: (value) => set(PINNED_MACHINE_KEY, value),
    setLogo: (value) => set(PINNED_LOGO_KEY, value),
    mount(value) { document = value; apply(); refreshAgents(); },
    dispose() { if (disposed) return; disposed = true; rosterGeneration++; clear(); listeners.clear(); },
  };
}
