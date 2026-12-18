import assert from 'node:assert/strict';
import { chromium } from './chromium.mjs';

const url = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url ?? '')) throw new Error('Provide the isolated fixture URL.');
const browser = await chromium();
try {
  await browser.navigate(url);
  await browser.evaluate(`new Promise((resolve,reject)=>{const deadline=Date.now()+10000;const ready=()=>{if(window.ready)resolve();else if(Date.now()>deadline)reject(new Error('Fixture did not initialize'));else setTimeout(ready,30);};ready();})`);
  assert.equal(await browser.evaluate('window.ready'), true);
  const spacingLabel = 'Extra vertical spacing between chat entries (px)';
  const applySpacing = async value => {
    await browser.evaluate(`(() => {const label=[...document.querySelectorAll('label')].find(el=>el.textContent===${JSON.stringify(spacingLabel)});label.scrollIntoView();const input=label.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await browser.evaluate('new Promise(resolve=>setTimeout(resolve,30))');
    await browser.evaluate(`[...document.querySelectorAll('button')].find(el=>el.getAttribute('aria-label')===${JSON.stringify('Apply '+spacingLabel)}).click()`);
    await browser.evaluate('new Promise(resolve=>setTimeout(resolve,100))');
  };
  await browser.evaluate(`(() => {document.documentElement.dataset.shell='portal';const css=document.createElement('link');css.rel='stylesheet';css.href='/host-sidebar.css';document.head.appendChild(css);const style=document.createElement('style');style.textContent='button{font:inherit}';document.head.appendChild(style);const container=document.createElement('div');container.id='windowed-test';document.body.appendChild(container);window.unmountWindowed=window.mountWindowedSidebar(container);})()`);
  await browser.evaluate('new Promise(resolve=>setTimeout(resolve,200))');
  const heights = () => browser.evaluate(`({height:document.querySelector('[data-slot="windowed-rows"] [data-index]').getBoundingClientRect().height,gap:getComputedStyle(document.querySelector('[data-slot="windowed-rows"]')).rowGap})`);
  const baseline = await heights();
  await applySpacing('12,5');
  assert.deepEqual(await heights(), { ...baseline, height: baseline.height + 12.5 });
  assert.equal(await browser.evaluate(`localStorage.getItem('hermes.plugin.hdes.chat-row-spacing.v1')`), '12.5');
  for (const invalid of ['-1', '49', 'Infinity', 'NaN', '1e1', '12px', ' ']) {
    await applySpacing(invalid);
    assert.deepEqual(await heights(), { ...baseline, height: baseline.height + 12.5 });
    assert.equal(await browser.evaluate(`localStorage.getItem('hermes.plugin.hdes.chat-row-spacing.v1')`), '12.5');
    assert.deepEqual(await browser.evaluate(`(() => {
      const input=[...document.querySelectorAll('label')].find(el=>el.textContent===${JSON.stringify(spacingLabel)}).querySelector('input');
      return {draft:input.value, invalid:input.getAttribute('aria-invalid'),
        described:input.getAttribute('aria-describedby').split(' ').includes('hdes-sidebar-rowSpacing-error'),
        error:document.getElementById('hdes-sidebar-rowSpacing-error').textContent,
        siblings:['padding','indent'].map(field=>Boolean(document.getElementById('hdes-sidebar-'+field+'-error')))};
    })()`), { draft: invalid, invalid: 'true', described: true,
      error: 'Enter a spacing between 0 and 48 px.', siblings: [false, false] });
  }
  await applySpacing('12,5');
  assert.equal(await browser.evaluate(`document.getElementById('hdes-sidebar-rowSpacing-error')`), null);
  await browser.evaluate(`(() => {const input=[...document.querySelectorAll('label')].find(el=>el.textContent===${JSON.stringify(spacingLabel)}).querySelector('input');input.focus();})()`);
  await browser.call('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13});
  await browser.call('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13});
  await browser.reload();
  await browser.evaluate(`new Promise((resolve,reject)=>{const deadline=Date.now()+10000;const ready=()=>{if(window.ready)resolve();else if(Date.now()>deadline)reject(new Error('Fixture did not initialize after reload'));else setTimeout(ready,30);};ready();})`);
  assert.equal(await browser.evaluate(`([...document.querySelectorAll('label')].find(el=>el.textContent===${JSON.stringify(spacingLabel)})).querySelector('input').value`), '12.5');
  await browser.evaluate(`(() => {document.documentElement.dataset.shell='portal';const css=document.createElement('link');css.rel='stylesheet';css.href='/host-sidebar.css';document.head.appendChild(css);const container=document.createElement('div');document.body.appendChild(container);window.unmountWindowed=window.mountWindowedSidebar(container);})()`);
  await browser.evaluate('new Promise(resolve=>setTimeout(resolve,200))');
  assert.equal((await heights()).height, baseline.height + 12.5);
  await applySpacing('48');
  assert.equal((await heights()).height, baseline.height + 48);
  await browser.evaluate(`document.getElementById('windowed-scroller').scrollTop=99999`);
  await browser.evaluate('new Promise(resolve=>setTimeout(resolve,300))');
  assert.equal(await browser.evaluate(`Boolean(document.querySelector('[data-index="199"]'))`), true);
  await browser.evaluate(`document.querySelector('[data-index="199"] button').click()`);
  assert.equal(await browser.evaluate('window.windowedClicked'), 199);
  await applySpacing('0');
  await browser.evaluate(`document.getElementById('windowed-scroller').scrollTop=99999`);
  await browser.evaluate('new Promise(resolve=>setTimeout(resolve,300))');
  assert.equal(await browser.evaluate(`Boolean(document.querySelector('[data-index="199"]'))`), true);
  await browser.evaluate(`window.unmountWindowed()`);
  for (const [label, key, value] of [
    ['Sidebar padding per side (px)', 'sidebar-padding.v1', '4,5'],
    ['Project chat indentation (px)', 'project-chat-indent.v1', '0'],
    ['Extra vertical spacing between chat entries (px)', 'chat-row-spacing.v1', '12,5'],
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
  console.log('Real React spacing controls and shipping artifact: decimal input, validation, independent resets, page reload and native 200-row virtualized scrolling passed.');
} finally { browser.close(); }
