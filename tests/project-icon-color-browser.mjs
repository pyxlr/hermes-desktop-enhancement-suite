import assert from 'node:assert/strict';
import { chromium } from './chromium.mjs';
const browser = await chromium();
try {
  await browser.call('Page.navigate', { url: 'http://127.0.0.1:8772' });
  await browser.evaluate('new Promise(resolve=>setTimeout(resolve,1000))');
  assert.equal(await browser.evaluate('window.ready'), true);
  await browser.evaluate(`(() => { const input=document.querySelector('[aria-label="Project folder icon color"]'); input.scrollIntoView(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'#ff8800'); input.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await browser.evaluate('new Promise(resolve=>setTimeout(resolve,30))');
  await browser.evaluate(`document.querySelector('[aria-label="Use custom project folder icon color"]').click()`);
  await browser.evaluate('new Promise(resolve=>setTimeout(resolve,30))');
  assert.deepEqual(await browser.evaluate(`JSON.parse(localStorage.getItem('hermes.plugin.hdes.project-icon-color.v1'))`), { enabled: true, color: '#ff8800' });
  await browser.evaluate(`document.querySelector('[aria-label="Use custom project folder icon color"]').click()`);
  await browser.evaluate('new Promise(resolve=>setTimeout(resolve,30))');
  assert.deepEqual(await browser.evaluate(`JSON.parse(localStorage.getItem('hermes.plugin.hdes.project-icon-color.v1'))`), { enabled: false, color: '#ff8800' });
  await browser.evaluate(`document.querySelector('[aria-label="Reset project folder icon color to Hermes default"]').click()`);
  await browser.evaluate('new Promise(resolve=>setTimeout(resolve,30))');
  assert.deepEqual(await browser.evaluate(`JSON.parse(localStorage.getItem('hermes.plugin.hdes.project-icon-color.v1'))`), { enabled: false, color: null });
  console.log('Rendered React color picker, switch, persistence and default reset passed.');
} finally { browser.close(); }
