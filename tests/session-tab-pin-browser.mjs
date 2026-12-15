import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const url = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url ?? '')) throw Error('Provide an isolated fixture URL');
function run(...args) {
  const result = spawnSync('agent-browser', ['--session', 'hdes-tab-pin-tests', ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout); return result.stdout;
}
try {
  run('open', url); run('wait', '--fn', 'window.ready === true');
  console.log(run('eval', `(async()=>{
    const model=window.pages[0].render().props.shiftPin;
    model.set(true);
    const tab=document.createElement('div');tab.dataset.slot='pane-tab';tab.dataset.treeTab='session-tile:test';
    const label=document.createElement('span');label.dataset.slot='pane-tab-label';label.textContent='Chat';tab.append(label);document.body.append(tab);
    let pinned=false,toggles=0,presses=0,activations=0;
    tab.addEventListener('pointerdown',()=>presses++);
    tab.addEventListener('click',()=>activations++);
    tab.addEventListener('contextmenu',e=>{
      e.preventDefault();
      const menu=document.createElement('div');menu.setAttribute('role','menu');
      const item=document.createElement('div');item.setAttribute('role','menuitem');
      item.innerHTML='<i class="codicon codicon-pin"></i>'+(pinned?'Unpin':'Pin');
      item.addEventListener('click',()=>{toggles++;pinned=!pinned;menu.remove();});menu.append(item);document.body.append(menu);
    });
    const click=async(target,extra={})=>{
      target.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,button:0,shiftKey:true,...extra}));
      target.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,button:0,shiftKey:true,...extra}));
      await new Promise(r=>setTimeout(r,30));
    };
    await click(label);if(toggles!==1||!pinned)throw Error('Tab pin failed');
    await click(label);if(toggles!==2||pinned)throw Error('Tab unpin failed');
    if(presses||activations)throw Error('Pin selected or activated tab');
    await click(label,{shiftKey:false});if(toggles!==2||presses!==1||activations!==1)throw Error('Plain click changed');
    await click(label,{ctrlKey:true});await click(label,{altKey:true});await click(label,{metaKey:true});
    if(toggles!==2)throw Error('Modifier combination intercepted');
    const close=document.createElement('button');tab.append(close);await click(close);
    if(toggles!==2)throw Error('Close intercepted');
    tab.dataset.treeTab='files';await click(label);if(toggles!==2)throw Error('Non-chat tab intercepted');
    tab.dataset.treeTab='workspace';await click(label);if(toggles!==3||!pinned)throw Error('Workspace pin failed');
    const existing=document.createElement('div');existing.setAttribute('role','menu');document.body.append(existing);
    await click(label);if(toggles!==3)throw Error('Existing menu changed');existing.remove();
    // An unavailable native action must never become a custom pin write.
    tab.dataset.treeTab='session-tile:no-action';
    tab.addEventListener('contextmenu',e=>e.stopImmediatePropagation(),true);
    await click(label);
    model.set(false);
    await new Promise(r=>setTimeout(r,1100));
    if(model.getError()||toggles!==3)throw Error('Pending menu leaked after disable');
    model.set(false);await click(label);if(toggles!==3)throw Error('Disabled handler active');
    model.set(true);model.dispose();await click(label);if(toggles!==3)throw Error('Cleanup failed');
    tab.remove();return 'PASS: tab pin/unpin, no selection or activation, workspace, controls, modifiers, disable, cleanup';
  })()`));
  run('reload'); run('wait', '--fn', 'window.ready === true');
  console.log(run('eval', `(async()=>{
    const model=window.pages[0].render().props.shiftPin;model.set(true);
    const container=document.createElement('div');document.body.append(container);
    let toggles=0;
    const unmount=window.mountNativeTab(container,()=>toggles++);
    await new Promise(r=>setTimeout(r,50));
    const tab=container.querySelector('[data-slot="pane-tab-label"]');
    for(let i=0;i<2;i++){
      tab.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,button:0,shiftKey:true}));
      tab.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,button:0,shiftKey:true}));
      await new Promise(r=>setTimeout(r,100));
      if(toggles!==i+1)throw Error('Radix native pin did not toggle exactly once');
      if(document.querySelector('[role="menu"]'))throw Error('Radix menu remained open');
    }
    unmount();container.remove();return 'PASS: actual host Radix context-menu selection and dismissal';
  })()`));
} finally { run('close'); }
