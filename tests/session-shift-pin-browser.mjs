import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const url = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url ?? '')) throw Error('Provide an isolated fixture URL');
function run(...args) {
  const result = spawnSync('agent-browser', ['--session', 'hdes-shift-pin-tests', ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout); return result.stdout;
}
run('open', url); run('wait', '--fn', 'window.ready === true');
console.log(run('eval', `(()=>{
  const model=window.pages[0].render().props.shiftPin;
  model.set(false);
  const row=document.createElement('div'); row.className='portal-session-row';
  const title=document.createElement('button'); title.className='portal-session-open'; title.textContent='Chat';
  row.appendChild(title); document.body.appendChild(row);
  let toggles=0,pinned=false;
  row.addEventListener('click',e=>{if(e.shiftKey){toggles++;pinned=!pinned;e.preventDefault();e.stopPropagation();}});
  title.addEventListener('click',e=>e.stopPropagation());
  const click=(target,extra={})=>target.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,shiftKey:true,button:0,...extra}));
  click(title); if(toggles!==0)throw Error('Baseline not reproduced');
  model.set(true); click(title); if(toggles!==1||!pinned)throw Error('Pin failed');
  click(title); if(toggles!==2||pinned)throw Error('Unpin failed');
  click(row); if(toggles!==3||!pinned)throw Error('Native handler doubled');
  click(title,{ctrlKey:true}); click(title,{altKey:true}); click(title,{metaKey:true});
  if(toggles!==3)throw Error('Other shortcuts intercepted');
  const control=document.createElement('button');row.appendChild(control);control.addEventListener('click',e=>e.stopPropagation());
  click(control);if(toggles!==3)throw Error('Embedded control intercepted');
  model.dispose();click(title);if(toggles!==3)throw Error('Cleanup failed');
  row.remove();return 'PASS: reproduced child interception, pin, unpin, no double toggle, modifiers, controls, cleanup';
})()`));
run('close');
