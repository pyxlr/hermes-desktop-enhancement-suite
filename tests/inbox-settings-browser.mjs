import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium } from './chromium.mjs';

const url = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url ?? '')) throw new Error('Provide the isolated fixture URL.');
const browser = await chromium();
try {
  await browser.call('Page.navigate', { url });
  await browser.evaluate('new Promise(resolve => setTimeout(resolve, 1000))');
  assert.equal(await browser.evaluate('window.ready'), true);
  const state = await browser.evaluate(`(() => {
    const input = document.querySelector('[aria-label="Enable Dynamic Inbox"]');
    input.scrollIntoView();
    return { count: document.querySelectorAll('[aria-label="Enable Dynamic Inbox"]').length,
      checked: input.checked, group: input.closest('section[aria-labelledby]').getAttribute('aria-labelledby') };
  })()`);
  assert.deepEqual(state, { count: 1, checked: false, group: 'hdes-chats-sidebar' });
  await browser.evaluate(`document.querySelector('[aria-label="Enable Dynamic Inbox"]').click()`);
  await browser.evaluate('new Promise(resolve => setTimeout(resolve, 50))');
  assert.equal(await browser.evaluate(`localStorage.getItem('hermes.plugin.hdes.inbox')`), '"on"');
  assert.equal(await browser.evaluate(`document.querySelector('[aria-label="Enable Dynamic Inbox"]').checked`), true);
  await browser.evaluate(`document.querySelector('[aria-label="Enable Dynamic Inbox"]').click()`);
  await browser.evaluate('new Promise(resolve => setTimeout(resolve, 50))');
  assert.equal(await browser.evaluate(`localStorage.getItem('hermes.plugin.hdes.inbox')`), '"off"');
  const screenshot = await browser.call('Page.captureScreenshot', { format: 'png' });
  await writeFile(`${process.env.TMPDIR}/hdes-inbox-settings.png`, Buffer.from(screenshot.data, 'base64'));
  console.log('Real React settings: single switch in Chats Sidebar, off by default, on/off persistence passed.');
} finally { browser.close(); }
