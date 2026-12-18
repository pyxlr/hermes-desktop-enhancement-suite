import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { chromium } from './chromium.mjs';

const host = process.env.HERMES_SOURCE_ROOT;
const source = (await Promise.all(['inbox-row-ui.js', 'inbox-runtime.js'].map(file => readFile(new URL('../src/features/inbox/' + file, import.meta.url), 'utf8')))).join('\n');

for (const height of [260, 520]) test(`Portal Inbox uses native section spacing at ${height}px`, { skip: !host }, async () => {
  const css = (await Promise.all(['app/redesign/tokens/type.css', 'app/redesign/tokens/sidebar.css', 'app/chat/sidebar/portal/portal-sidebar.css'].map(file => readFile(`${host}/apps/desktop/src/${file}`, 'utf8')))).join('\n');
  const browser = await chromium();
  try {
    await browser.call('Page.setDocumentContent', {
      frameId: (await browser.call('Page.getFrameTree')).frameTree.frame.id,
      html: `<!doctype html><html data-shell="portal"><style>button{font:inherit}.flex{display:flex}.flex-col{flex-direction:column}.flex-1{flex:1}.pb-1{padding-bottom:4px}${css}</style><aside class="portal-sidebar"><div class="portal-sidebar-sections" style="height:${height}px;flex:none"><section id="pins" class="portal-section" data-slot="pinned-section" data-open="true"><div class="portal-section-header"><button class="portal-section-title">Angepinnt</button></div><div class="portal-section-body"><div class="portal-session-row">Pinned chat</div></div></section><section id="agents" class="portal-section" data-slot="agent-section"><div class="portal-section-header">Agenten</div></section></div></aside></html>`,
    });
    await browser.evaluate(source);
    await browser.evaluate(`
      window.saved=new Map(); window.storage = {get:key=>saved.get(key),set:(key,value)=>saved.set(key,structuredClone(value))};
      document.documentElement.dataset.hdesDynamicSidebar='true';
      window.runtime = installCodexInboxRuntime({storage,host:{state:{}},window});
      runtime.setMode(true);
      runtime.update({scope:{connectionId:'local',profile:'default'},sessions:[{id:'task',source:'desktop',title:'Task',message_count:1,started_at:(Date.now()+60000)/1000}],liveSessions:[{session_id:'task',status:'working'}],liveStatusKnown:true});
    `);
    await browser.evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
    assert.equal(await browser.evaluate(`!!document.querySelector('[data-hdes-dynamic-inbox-row]')`), true, await browser.evaluate(`document.body.innerHTML`));
    for (const expanded of [true, false, true]) {
      if (await browser.evaluate(`document.querySelector('[data-hdes-dynamic-inbox-header]').getAttribute('aria-expanded')`) !== String(expanded)) {
        await browser.evaluate(`document.querySelector('[data-hdes-dynamic-inbox-header]').click()`);
        await browser.evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
      }
      const gaps = await browser.evaluate(`(() => {
        const island=document.querySelector('[data-hdes-dynamic-inbox-owned="island"]');
        const end=island.querySelector('[data-hdes-dynamic-inbox-row]');
        const content=island.querySelector('[data-slot="sidebar-group-content"]');
        const bottom=${expanded} ? Math.min(end.getBoundingClientRect().bottom,content.getBoundingClientRect().bottom) : island.getBoundingClientRect().bottom;
        return {inbox:document.getElementById('pins').getBoundingClientRect().top-bottom,native:document.getElementById('agents').getBoundingClientRect().top-document.getElementById('pins').getBoundingClientRect().bottom, island:island.getBoundingClientRect().height,row:end.getBoundingClientRect().height,header:island.firstElementChild.getBoundingClientRect().height};
      })()`);
      assert.ok(Math.abs(gaps.inbox - gaps.native) < 1, JSON.stringify(gaps));
    }
    await browser.evaluate(`runtime.dispose()`);
    assert.equal(await browser.evaluate(`!!document.querySelector('[data-hdes-dynamic-inbox-owned]')`), false);
  } finally { browser.close(); }
});
