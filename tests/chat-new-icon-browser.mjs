import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const url = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url ?? '')) throw Error('Provide an isolated fixture URL');
function run(...args) {
  const result = spawnSync('agent-browser', ['--session', 'hdes-new-chat-icon-tests', ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout); return result.stdout;
}
try {
  run('open', url); run('wait', '--fn', 'window.ready === true');
  console.log(run('eval', `(async()=>{
    const model=window.pages[0].render().props.newChatIcon;
    model.set(false);
    const sidebar=document.createElement('aside');sidebar.className='portal-sidebar';
    sidebar.innerHTML='<div class="portal-sidebar-head"><span>Chats</span><div data-slot="portal-sidebar-head-actions"><button>Filter</button><button aria-label="Search">Search</button></div></div><div data-slot="new-session-split"><button class="portal-new-session-main" aria-label="Neuer Chat"><svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16"/></svg><span>Neuer Chat</span></button></div>';
    document.body.append(sidebar);
    let calls=0;let source=sidebar.querySelector('.portal-new-session-main');source.addEventListener('click',()=>calls++);
    const wait=()=>new Promise(r=>setTimeout(r,40));
    if(sidebar.querySelector('[data-hdes]'))throw Error('Default changed');
    model.set(true);await wait();
    let icon=sidebar.querySelector('[data-hdes="new-chat-icon"]');
    const actions=sidebar.querySelector('[data-slot="portal-sidebar-head-actions"]');
    if(!icon||actions.firstElementChild!==icon)throw Error('New chat must be the first header icon');
    const read=document.createElement('button');read.textContent='Read';actions.insertBefore(read,icon);await wait();
    if(actions.firstElementChild!==icon)throw Error('New chat must stay first when Read appears');
    if(icon.getAttribute('aria-label')!=='Neuer Chat'||!icon.querySelector('svg'))throw Error('Accessible icon missing');
    const input=document.querySelector('input[aria-label="New chat icon background color"]');
    if(!input||input.type!=='color')throw Error('Color picker missing');
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    setter.call(input,'#112233');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));await wait();
    setter.call(input,'#ffffff');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));await wait();
    if(model.getColor()!=='#ffffff'||getComputedStyle(icon).backgroundColor!=='rgb(255, 255, 255)'||getComputedStyle(icon).color!=='rgb(0, 0, 0)')throw Error('Picker did not apply light background');
    model.setColor('#000000');await wait();
    if(getComputedStyle(icon).color!=='rgb(255, 255, 255)')throw Error('Dark background contrast failed');
    model.setColor(null);await wait();if(icon.style.backgroundColor||icon.style.color)throw Error('Color reset failed');
    if(getComputedStyle(source).display!=='none')throw Error('Text action not hidden');
    if(getComputedStyle(source.parentElement).display!=='none')throw Error('Empty row not hidden');
    icon.click();if(calls!==1)throw Error('Native action not called exactly once');
    const picker=document.createElement('button');picker.className='portal-new-session-picker';source.parentElement.append(picker);await wait();
    if(getComputedStyle(picker.parentElement).display==='none')throw Error('Agent picker hidden');
    const replacement=source.cloneNode(true);replacement.setAttribute('aria-label','New chat');replacement.addEventListener('click',()=>calls+=10);source.replaceWith(replacement);source=replacement;await wait();
    icon=sidebar.querySelector('[data-hdes="new-chat-icon"]');icon.click();if(calls!==11)throw Error('Stale native target');
    if(sidebar.querySelectorAll('[data-hdes="new-chat-icon"]').length!==1)throw Error('Duplicate icon');
    source.disabled=true;await wait();if(!icon.disabled)throw Error('Disabled state lost');
    model.set(false);await wait();if(sidebar.querySelector('[data-hdes="new-chat-icon"]')||getComputedStyle(source).display==='none')throw Error('Disable cleanup failed');
    model.set(true);await wait();model.dispose();if(sidebar.querySelector('[data-hdes="new-chat-icon"]'))throw Error('Dispose cleanup failed');
    sidebar.remove();return 'PASS: placement, accessible icon, native action, picker, remount, disabled state and cleanup';
  })()`));
} finally { run('close'); }
