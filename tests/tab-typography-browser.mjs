import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const url = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url ?? '')) throw Error('Provide an isolated fixture URL');
const session = ['--session', 'hdes-tab-typography-tests'];
function run(...args) {
  const result = spawnSync('agent-browser', [...session, ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout); return result.stdout;
}
const evaluate = (body) => run('eval', `(async()=>{const t=window.tt;${body}})()`);
const fill = (label, value) => run('find', 'label', label, 'fill', value);
const click = (name) => run('find', 'role', 'button', 'click', '--name', name, '--exact');
const SIZE = 'Tab font size (px)';
const WEIGHT = 'Tab font weight';

try {
  run('open', url); run('wait', '--fn', 'window.ready === true');
  // Host CSS (tokens, zone tab strips, single-tab pill) comes from portal-shell.css via host-tabs.css.
  // Markup mirrors pane-tab.tsx, tree-group.tsx and portal-session-tab.tsx; the few Tailwind utilities
  // those components use are not compiled in the fixture, so .tw restates them (font-medium, truncate, max-w-48).
  console.log(evaluate(`
    localStorage.removeItem('hermes.plugin.hdes.tab-font-size.v1');
    localStorage.removeItem('hermes.plugin.hdes.tab-font-weight.v1');
    const link=document.createElement('link');link.rel='stylesheet';link.href='host-tabs.css';
    await new Promise((ok,fail)=>{link.onload=ok;link.onerror=()=>fail(Error('host-tabs.css missing'));document.head.append(link);});
    const tw=document.createElement('style');
    tw.textContent=".tw-tab{display:flex;flex-shrink:0;align-items:center;min-width:0;max-width:12rem;height:100%;font-size:.6875rem;font-weight:500}"+
      ".tw-content{display:flex;flex:1;min-width:0;max-width:100%;height:100%;align-items:center}"+
      ".tw-label{display:flex;height:100%;min-width:0;max-width:100%;align-items:center;overflow:hidden}"+
      ".tw-text{display:block;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:500;letter-spacing:.025em;text-transform:uppercase}";
    document.head.append(tw);
    const tab=(id,tree,text,attrs='')=>'<div role="tab" data-slot="pane-tab" class="tw-tab" data-tree-tab="'+tree+'" '+attrs+'>'+
      '<div class="pane-tab-content tw-content">'+(id==='active'?'<span class="chat-agent-tab-avatar" id="avatar">AV</span>':'')+
      '<span data-slot="pane-tab-label" class="tw-label"><span class="tw-text" id="'+id+'">'+text+'</span></span>'+
      (attrs.includes('data-closeable')?'<button id="close-'+id+'"><i class="codicon">x</i></button>':'')+'</div></div>';
    const fixture=document.createElement('div');fixture.id='tab-fixture';
    fixture.innerHTML='<div data-tree-group><div data-panel-header><div data-zone-tabstrip="z" id="strip" style="width:260px">'+
      '<div role="tablist" id="tablist" style="display:flex;overflow-x:auto;height:2rem">'+
      tab('active','session-tile:a','A very long active chat title that must truncate','data-active="true" aria-selected="true" data-closeable=""')+
      tab('idle','preview-tile:b','Browser','aria-selected="false"')+
      '</div></div></div></div>'+
      '<div data-zone-tabstrip="v"><div role="tablist">'+tab('vertical','workspace','Workspace','data-vertical=""')+'</div></div>'+
      '<div class="portal-session-tab" data-slot="portal-session-tab" style="width:320px"><span class="portal-session-tab-title" id="pill">Single chat</span>'+
      '<button data-slot="button" id="plus">+</button></div>'+
      '<aside id="sidebar"><span id="row">Sidebar chat</span></aside><article id="chat"><p id="msg">Chat message</p></article>';
    document.body.prepend(fixture);
    const font=id=>{const s=getComputedStyle(document.getElementById(id));return s.fontSize+'/'+s.fontWeight;};
    const box=id=>document.getElementById(id).getBoundingClientRect();
    const titles=['active','idle','vertical'];
    const others=()=>['plus','row','msg','avatar','close-active'].map(font).join();
    // Content-sized tabs may widen with the text; height, the 12rem cap and band heights must hold.
    const geometry=()=>[...fixture.querySelectorAll('[role=tab]')].map(e=>{const r=e.getBoundingClientRect();return (r.width<=192)+'x'+r.height.toFixed(1);}).join()+'|pill '+box('pill').height+'|strip '+box('strip').height;
    const tab0=document.querySelector('[data-tree-tab="session-tile:a"]');
    // The pill follows --portal-row-chrome (30px, or the 44px touch target under headless coarse pointers).
    const pillHeight=box('pill').height;
    if(getComputedStyle(tab0).blockSize!=='32px'||getComputedStyle(document.getElementById('pill')).lineHeight!==pillHeight+'px'||pillHeight<30)throw Error('Host tab CSS not loaded');
    const before={titles:titles.map(font),pill:font('pill'),others:others(),geometry:geometry()};
    if(before.titles.some(f=>f!==before.titles[0])||!/\\/500$/.test(before.titles[0]))throw Error('Native baseline '+JSON.stringify(before));
    const style=()=>document.querySelector('[data-hdes="tab-typography"]');
    if(!style()||style().textContent!=='')throw Error('Default must keep native typography');
    window.tt={font,box,titles,others,geometry,before,style,fixture,link,tw,pillHeight,
      input:label=>[...document.querySelectorAll('#settings label')].find(l=>l.firstChild.textContent===label).querySelector('input'),
      wait:()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))};
    return 'baseline '+JSON.stringify(before);`));

  fill(SIZE, '20'); click(`Apply ${SIZE}`);
  console.log(evaluate(`await t.wait();
    const native=t.before.titles[0].split('/')[1];
    if(t.titles.some(id=>t.font(id)!=='20px/'+native)||t.font('pill')!=='20px/'+t.before.pill.split('/')[1])throw Error('Size only failed '+t.titles.map(t.font));
    if(t.geometry()!==t.before.geometry)throw Error('Tab geometry changed: '+t.geometry()+' vs '+t.before.geometry);
    const text=document.getElementById('active'),label=text.parentElement,tab=label.closest('[role=tab]');
    if(text.scrollWidth<=text.clientWidth)throw Error('Long label at maximum size must truncate');
    if(label.scrollHeight>label.clientHeight||t.box('active').bottom>tab.getBoundingClientRect().bottom)throw Error('Maximum size overflows tab height');
    if(t.box('pill').height!==t.pillHeight||document.getElementById('pill').scrollHeight>t.pillHeight)throw Error('Pill overflows vertically');
    text.dataset.truncated='true';await t.wait();
    if(getComputedStyle(text).maskImage==='none'||t.font('active')!=='20px/'+native)throw Error('Truncated wrapper lost host fade or override');
    document.getElementById('strip').style.width='120px';await t.wait();
    const narrow=t.box('active');
    if(narrow.width<=0||document.getElementById('tablist').scrollWidth<=120||t.box('strip').height!==32)throw Error('Narrow strip geometry');
    document.getElementById('strip').style.width='260px';
    if(t.others()!==t.before.others)throw Error('Leaked into icons, sidebar or chat');
    if(localStorage.getItem('hermes.plugin.hdes.tab-font-size.v1')!=='20')throw Error('Size not persisted');
    return 'size 20px applied without geometry change';`));

  fill(WEIGHT, '700'); click(`Apply ${WEIGHT}`);
  console.log(evaluate(`await t.wait();
    if(t.titles.some(id=>t.font(id)!=='20px/700')||t.font('pill')!=='20px/700')throw Error('Weight failed');
    if(localStorage.getItem('hermes.plugin.hdes.tab-font-weight.v1')!=='700')throw Error('Weight not persisted');
    return 'weight 700 applied';`));

  fill(WEIGHT, '550'); click(`Apply ${WEIGHT}`);
  console.log(evaluate(`await t.wait();
    const size=t.input('${SIZE}'),weight=t.input('${WEIGHT}');
    if(weight.getAttribute('aria-invalid')!=='true'||size.getAttribute('aria-invalid')!=='false')throw Error('Only weight must be invalid');
    const ids=weight.getAttribute('aria-describedby').split(' ');
    const alert=document.getElementById(ids[1]);
    if(ids[0]!=='hdes-tab-typography-help'||alert?.getAttribute('role')!=='alert'||!/steps of 100/.test(alert.textContent))throw Error('Weight error not associated');
    if(size.getAttribute('aria-describedby')!=='hdes-tab-typography-help')throw Error('Size described by weight error');
    if(t.font('active')!=='20px/700')throw Error('Invalid weight changed tabs');
    return 'invalid weight targets only its input';`));

  fill(SIZE, 'huge'); click(`Apply ${SIZE}`); fill(WEIGHT, '600'); click(`Apply ${WEIGHT}`);
  console.log(evaluate(`await t.wait();
    const size=t.input('${SIZE}'),weight=t.input('${WEIGHT}');
    if(size.getAttribute('aria-invalid')!=='true'||weight.getAttribute('aria-invalid')!=='false')throw Error('Only size must stay invalid');
    const alert=document.getElementById(size.getAttribute('aria-describedby').split(' ')[1]);
    if(!/8 and 20 px/.test(alert?.textContent)||document.querySelectorAll('#settings [id^=hdes-tab-][role=alert]').length!==1)throw Error('Size error association');
    if(t.font('active')!=='20px/600')throw Error('Valid weight beside invalid size');
    return 'invalid size targets only its input; valid weight applied';`));

  click(`Reset ${SIZE} to Hermes default`);
  console.log(evaluate(`await t.wait();
    if(t.titles.some(id=>t.font(id)!==t.before.titles[0].split('/')[0]+'/600'))throw Error('Size reset changed weight');
    if(t.input('${SIZE}').value!==''||t.input('${SIZE}').getAttribute('aria-invalid')!=='false')throw Error('Size reset UI');
    if(localStorage.getItem('hermes.plugin.hdes.tab-font-size.v1')!=='null')throw Error('Size reset not persisted');
    return 'size reset keeps weight';`));

  click(`Reset ${WEIGHT} to Hermes default`);
  console.log(evaluate(`await t.wait();
    if(t.titles.map(t.font).join()!==t.before.titles.join()||t.font('pill')!==t.before.pill)throw Error('Weight reset');
    if(t.geometry()!==t.before.geometry)throw Error('Reset geometry');
    return 'both reset to native';`));

  fill(SIZE, '18'); click(`Apply ${SIZE}`);
  run('reload'); run('wait', '--fn', 'window.ready === true');
  console.log(run('eval', `(async()=>{
    const s=document.querySelector('[data-hdes="tab-typography"]');
    if(!s||!/font-size: 18px/.test(s.textContent)||/font-weight/.test(s.textContent))throw Error('Reload did not restore saved size only');
    const model=window.pages[0].render().props.tabTypography;model.dispose();model.dispose();
    if(document.querySelector('[data-hdes="tab-typography"]'))throw Error('Dispose cleanup failed');
    localStorage.removeItem('hermes.plugin.hdes.tab-font-size.v1');localStorage.removeItem('hermes.plugin.hdes.tab-font-weight.v1');
    return 'reload restores, dispose removes override';})()`));
  console.log('PASS: tab typography');
} finally {
  spawnSync('agent-browser', [...session, 'close'], { stdio: 'ignore' });
}
