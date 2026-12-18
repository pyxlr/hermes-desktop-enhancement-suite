import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium } from './chromium.mjs';

const url = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url ?? '')) throw Error('Provide an isolated fixture URL');
const browser = await chromium();
const evaluate = browser.evaluate;
const wait = () => evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
const click = async selector => {
  const point = await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing click target');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await browser.call('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
  await browser.call('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
  await wait();
};
try {
  await browser.navigate(url);
  await wait();
  await evaluate(`(async()=>{
    if(!window.ready)throw Error('Fixture not ready');
    const link=document.createElement('link');link.rel='stylesheet';link.href='host-sidebar.css';
    await new Promise((ok,fail)=>{link.onload=ok;link.onerror=fail;document.head.append(link);});
    document.documentElement.dataset.shell='portal';
    const preflight=document.createElement('style');preflight.textContent='button{font:inherit}*{box-sizing:border-box}';document.head.append(preflight);
    const fixture=document.createElement('div');fixture.id='age-fixture';
    const row=id=>'<div class="portal-session-item" data-session-key="'+id+'"><div class="portal-session-row"><button class="portal-session-open"><span class="portal-session-title">A very long title that must truncate without wrapping or hiding the age</span><span class="portal-session-meta" data-slot="session-meta"><span class="portal-session-meta-agent">default</span><span>·</span><time dateTime="2026-12-18T10:00:00Z">2h</time></span></button></div><button class="portal-row-action">...</button></div>';
    fixture.innerHTML='<aside class="portal-sidebar" style="width:280px">'+row('pinned')+'<div class="portal-agent-sessions">'+row('agent')+'<div class="portal-project-chats">'+row('project')+'</div></div><span class="portal-machine-status">Connected</span></aside><div id="outside"><time>2h</time></div>';
    document.body.prepend(fixture);
    window.ageModel=window.pages[0].render().props.chatAgeTypography;
    window.ageMeasure=()=>[...fixture.querySelectorAll('.portal-session-title,.portal-session-meta-agent,.portal-row-action,.portal-machine-status,#outside time')].map(e=>{const s=getComputedStyle(e);return [s.fontWeight,s.fontSize,s.lineHeight];});
    window.ageGeometry=()=>[...fixture.querySelectorAll('.portal-session-row')].map(e=>e.getBoundingClientRect().height);
    window.ageBaseline={others:ageMeasure(),geometry:ageGeometry(),weight:getComputedStyle(fixture.querySelector('time')).fontWeight};
    if(document.querySelector('[data-hdes="chat-age-typography"]').textContent!=='')throw Error('Default changes native weight');
    return ageBaseline;
  })()`);
  for (const width of [280, 380]) {
    await evaluate(`document.querySelector('#age-fixture aside').style.width='${width}px'`);
    await click('[aria-labelledby="hdes-chat-age-label"]');
    await click('[role="option"][data-state="unchecked"]:last-child');
    const result = await evaluate(`(()=>{
      const times=[...document.querySelectorAll('#age-fixture .portal-session-meta time')];
      if(times.some(e=>getComputedStyle(e).fontWeight!=='900'))throw Error('Age weight not applied');
      if(JSON.stringify(ageMeasure())!==JSON.stringify(ageBaseline.others))throw Error('Unrelated typography changed');
      if(JSON.stringify(ageGeometry())!==JSON.stringify(ageBaseline.geometry))throw Error('Row height changed');
      for(const title of document.querySelectorAll('#age-fixture .portal-session-title')){
        const s=getComputedStyle(title),r=title.getBoundingClientRect(),time=title.parentElement.querySelector('time').getBoundingClientRect();
        if(s.whiteSpace!=='nowrap'||s.textOverflow!=='ellipsis'||title.scrollWidth<=title.clientWidth||r.right>time.left||time.right>title.closest('aside').getBoundingClientRect().right)throw Error('Long title overlaps or does not truncate');
      }
      if(localStorage.getItem('hermes.plugin.hdes.chat-age-font-weight.v1')!=='900')throw Error('Persistence failed');
      return {width:${width},age:'900',native:ageBaseline.weight,others:'unchanged',rows:ageGeometry()};
    })()`);
    console.log(result);
    await evaluate('if(ageModel.set(550)!==false||ageModel.getSnapshot()!==900)throw Error("Invalid input changed weight")');
    await click('[aria-labelledby="hdes-chat-age-label"]');
    await click('[role="option"]:first-child');
    assert.equal(await evaluate('ageModel.getSnapshot()'), null);
    assert.equal(await evaluate('getComputedStyle(document.querySelector("#age-fixture time")).fontWeight'), await evaluate('ageBaseline.weight'));
  }
  await evaluate('ageModel.set(700)');
  await browser.reload();
  await wait();
  assert.equal(await evaluate('window.pages[0].render().props.chatAgeTypography.getSnapshot()'), 700);
  await evaluate('localStorage.setItem("hermes.plugin.hdes.chat-age-font-weight.v1",JSON.stringify("invalid"))');
  await browser.reload();
  await wait();
  assert.equal(await evaluate('window.pages[0].render().props.chatAgeTypography.getSnapshot()'), null);
  assert.equal(await evaluate('document.querySelector("[data-hdes=chat-age-typography]").textContent'), '');
  await evaluate('document.querySelector("[aria-labelledby=hdes-chat-age-label]").scrollIntoView({block:"center"})');
  if (process.argv[3]) {
    const { data } = await browser.call('Page.captureScreenshot', { format: 'png' });
    await writeFile(process.argv[3], Buffer.from(data, 'base64'));
  }
  await evaluate('const m=window.pages[0].render().props.chatAgeTypography;m.dispose();m.dispose();if(document.querySelector("[data-hdes=chat-age-typography]"))throw Error("Cleanup failed")');
  console.log('PASS: native CSS, real Radix selection, long titles, isolated weight, reset, reload, corrupt storage and cleanup');
} finally { browser.close(); }
