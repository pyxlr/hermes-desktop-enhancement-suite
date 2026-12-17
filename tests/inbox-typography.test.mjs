import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { chromium } from './chromium.mjs';

const source = await readFile(new URL('../src/features/inbox/inbox-row-ui.js', import.meta.url), 'utf8');
const host = process.env.HERMES_SOURCE_ROOT;

test('Portal Inbox titles follow native sidebar typography and token changes', { skip: !host }, async () => {
  const css = (await Promise.all([
    'app/redesign/tokens/type.css', 'app/redesign/tokens/sidebar.css',
    'app/chat/sidebar/portal/portal-sidebar.css',
  ].map(file => readFile(`${host}/apps/desktop/src/${file}`, 'utf8')))).join('\n');
  const browser = await chromium();
  try {
    await browser.call('Page.setDocumentContent', {
      frameId: (await browser.call('Page.getFrameTree')).frameTree.frame.id,
      // Tailwind preflight in the host makes native buttons inherit typography.
      html: `<!doctype html><html data-shell="portal"><style>button{font:inherit}${css}</style><aside class="portal-sidebar"><div class="portal-sidebar-sections"><div class="portal-session-row"><button class="portal-session-open"><span class="portal-session-title">Native title</span></button></div><div id="inbox"></div></div></aside></html>`,
    });
    await browser.evaluate(source + `\n(() => {
      const style = document.createElement('style'); style.textContent = CODEX_INBOX_ROW_UI_CSS; document.head.append(style);
      const ui = createCodexInboxRowUI({ document, onOpen() {}, onMenu() {}, onSnooze() {} });
      document.getElementById('inbox').append(ui.row);
    })()`);
    for (const size of [null, '1rem', '.75rem']) {
      if (size) await browser.evaluate(`document.documentElement.style.setProperty('--portal-type-ui-size', ${JSON.stringify(size)})`);
      const sizes = await browser.evaluate(`({
        native: ['fontSize', 'fontWeight', 'lineHeight', 'fontFamily'].map(key => getComputedStyle(document.querySelector('.portal-session-title'))[key]),
        inbox: ['fontSize', 'fontWeight', 'lineHeight', 'fontFamily'].map(key => getComputedStyle(document.querySelector('[data-hdes-dynamic-inbox-label]'))[key]),
      })`);
      assert.deepEqual(sizes.inbox, sizes.native);
    }
  } finally { browser.close(); }
});
