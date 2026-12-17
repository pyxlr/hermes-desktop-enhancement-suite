import assert from 'node:assert/strict';
import { chromium } from './chromium.mjs';

const url = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url ?? '')) throw new Error('Provide the isolated fixture URL.');
const browser = await chromium();
try {
  await browser.call('Page.navigate', { url });
  await browser.evaluate('new Promise(resolve => setTimeout(resolve, 1000))');
  assert.equal(await browser.evaluate('window.ready'), true);
  for (const [label, key, value] of [
    ['Sidebar padding per side (px)', 'sidebar-padding.v1', '4,5'],
    ['Project chat indentation (px)', 'project-chat-indent.v1', '0'],
  ]) {
    const submit = async input => browser.evaluate(`(() => {
      const label=[...document.querySelectorAll('label')].find(el=>el.textContent===${JSON.stringify(label)});
      label.scrollIntoView(); const field=label.querySelector('input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,${JSON.stringify(input)});
      field.dispatchEvent(new Event('input',{bubbles:true}));
    })()`);
    await submit(value);
    await browser.evaluate(`new Promise(resolve=>setTimeout(resolve,30))`);
    await browser.evaluate(`[...document.querySelectorAll('button')].find(el=>el.getAttribute('aria-label')===${JSON.stringify('Apply '+label)}).click()`);
    await browser.evaluate(`new Promise(resolve=>setTimeout(resolve,30))`);
    assert.equal(await browser.evaluate(`localStorage.getItem(${JSON.stringify('hermes.plugin.hdes.'+key)})`), String(Number(value.replace(',', '.'))));
    await submit('bad');
    await browser.evaluate(`new Promise(resolve=>setTimeout(resolve,30))`);
    await browser.evaluate(`[...document.querySelectorAll('button')].find(el=>el.getAttribute('aria-label')===${JSON.stringify('Apply '+label)}).click()`);
    await browser.evaluate(`new Promise(resolve=>setTimeout(resolve,30))`);
    assert.equal(await browser.evaluate(`([...document.querySelectorAll('label')].find(el=>el.textContent===${JSON.stringify(label)})).querySelector('input').getAttribute('aria-invalid')`), 'true');
    await browser.evaluate(`[...document.querySelectorAll('button')].find(el=>el.getAttribute('aria-label')===${JSON.stringify('Reset '+label+' to Hermes default')}).click()`);
    await browser.evaluate(`new Promise(resolve=>setTimeout(resolve,30))`);
    assert.equal(await browser.evaluate(`localStorage.getItem(${JSON.stringify('hermes.plugin.hdes.'+key)})`), 'null');
  }
  console.log('Real React spacing controls: apply, decimal input, validation and independent resets passed.');
} finally { browser.close(); }
