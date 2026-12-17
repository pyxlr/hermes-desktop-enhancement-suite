import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const url = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url ?? '')) throw Error('Provide an isolated fixture URL');
function run(...args) {
  const result = spawnSync('agent-browser', ['--session', 'hdes-project-drop-tests', ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout); return result.stdout;
}
// Shared page helpers: a native-like sidebar, pointer gestures and observation of the outcome.
const helpers = `
  const wait=(ms=60)=>new Promise(r=>setTimeout(r,ms));
  const A='["conn-a","research","s-1"]', B='["conn-a","research","s-2"]', OTHER='["conn-b","default","s-9"]';
  const initial={pinned:[],agents:[
    {profile:'research',label:'Research',gateway:'conn-a',projects:[{id:'p-alpha',name:'Alpha'},{id:'p-beta',name:'Beta'}],
      sessions:[{key:A,title:'Loose chat'},{key:B,title:'Alpha chat',project:'p-alpha'},
        {key:'["conn-a","research","draft"]',title:'Draft',provisional:true},{key:'not-json',title:'Broken key'}]},
    {profile:'default',label:'Hermes',gateway:'conn-b',projects:[{id:'p-other',name:'Other'}],sessions:[{key:OTHER,title:'Other agent chat'}]}]};
  const moves=[];window.notices=[];window.nativeRowPresses=0;
  const container=document.createElement('div');container.style.width='320px';document.body.prepend(container);
  const sidebar=window.mountNativeProjectSidebar(container,initial,(move)=>moves.push(move));
  await wait();
  const row=(key)=>[...container.querySelectorAll('.portal-session-item')].find(n=>n.getAttribute('data-session-key')===key)?.querySelector('.portal-session-row');
  const project=(name,agent='Research · conn-a')=>[...([...container.querySelectorAll('[data-slot="agent-group"]')].find(g=>g.getAttribute('aria-label')===agent)
    ?.querySelectorAll('[data-slot="portal-project-item"]') ?? [])].find(n=>n.textContent===name);
  const center=(el)=>{const r=el.getBoundingClientRect();return {clientX:r.left+r.width/2,clientY:r.top+r.height/2};};
  const fire=(target,type,point,extra={})=>{const event=new PointerEvent(type,{bubbles:true,cancelable:true,button:0,buttons:type==='pointerup'?0:1,pointerId:1,pointerType:'mouse',...point,...extra});target.dispatchEvent(event);return event;};
  const press=(source,extra={})=>fire(source,'pointerdown',center(source),extra);
  const hover=(source,target)=>{const from=center(source);fire(source,'pointermove',{clientX:from.clientX+8,clientY:from.clientY+8});fire(source,'pointermove',target?center(target):{clientX:900,clientY:900});};
  const drop=async(source,target,extra={})=>{const down=press(source,extra);hover(source,target);fire(source,'pointerup',target?center(target):{clientX:900,clientY:900});await wait(250);return down;};
  const markers=()=>[...document.querySelectorAll('[data-hdes-session-drop]')].map(n=>n.getAttribute('data-hdes-session-drop'));
  const menus=()=>document.querySelectorAll('[role="menu"]').length;
`;
try {
  run('open', url); run('wait', '--fn', 'window.ready === true');
  console.log(run('eval', `(async()=>{
    localStorage.clear();
    ${helpers}
    const model=window.pages[0].render().props.sessionProjectDrop;
    const input=document.querySelector('input[aria-label="Drag chats into project folders"]');
    if(!input||input.checked||model.getSnapshot()!==false)throw Error('Option must default off');
    const down=await drop(row(A),project('Beta'));
    if(down.defaultPrevented||window.nativeRowPresses!==1)throw Error('Disabled feature changed the native press');
    if(moves.length||markers().length||menus()||document.querySelector('style[data-hdes="session-project-drop"]'))throw Error('Disabled feature acted');

    input.click();await wait();
    if(!model.getSnapshot()||localStorage.getItem('hermes.plugin.hdes.session-project-drop.v1')!=='true')throw Error('Settings switch failed');

    press(row(A));hover(row(A),project('Beta'));
    if(markers().join()!=='valid'||project('Beta').getAttribute('data-hdes-session-drop')!=='valid')throw Error('Valid feedback missing: '+markers());
    if(getComputedStyle(project('Beta')).outlineStyle==='none')throw Error('Valid feedback not painted');
    hover(row(A),project('Other','Hermes · conn-b'));if(markers().join()!=='invalid')throw Error('Cross-agent feedback missing');
    hover(row(A),null);if(markers().length)throw Error('Feedback not cleared off target');
    fire(row(A),'pointerup',{clientX:900,clientY:900});await wait(200);
    if(moves.length||menus())throw Error('External drop moved a chat');

    press(row(B));hover(row(B),project('Alpha'));if(markers().join()!=='same')throw Error('Same-project feedback missing');
    fire(row(B),'pointerup',center(project('Alpha')));await wait(200);
    if(moves.length||menus())throw Error('Same-project drop was not a no-op');

    const seen=[];const watch=new MutationObserver(()=>{for(const menu of document.querySelectorAll('[role="menu"]'))seen.push(getComputedStyle(menu).opacity);});
    watch.observe(document.body,{childList:true,subtree:true});
    const nativeDown=await drop(row(A),project('Beta'));watch.disconnect();
    if(!seen.length||seen.some(opacity=>opacity!=='0'))throw Error('Forwarded native menu was visible: '+seen);
    if(nativeDown.defaultPrevented)throw Error('Enabled feature prevented the native press');
    if(JSON.stringify(moves)!==JSON.stringify([{sessionKey:A,projectId:'p-beta'}]))throw Error('Move mismatch: '+JSON.stringify(moves));
    if(menus()||document.documentElement.hasAttribute('data-hdes-session-move')||markers().length)throw Error('Move left menu or markers');
    if(!row(A)||!row(A).closest('[data-slot="portal-project-group"]').contains(project('Beta')))throw Error('Native rerender not reflected');
    if(model.getError()||window.notices.length)throw Error('Successful move reported an error');

    await drop(row(A),project('Beta'));if(moves.length!==1)throw Error('Re-drop into the new project moved again');
    press(row(A));hover(row(A),project('Alpha'));fire(row(A),'pointerup',center(project('Alpha')));
    press(row(B));hover(row(B),project('Beta'));fire(row(B),'pointerup',center(project('Beta')));await wait(300);
    if(moves.length!==2||moves[1].sessionKey!==A||moves[1].projectId!=='p-alpha')throw Error('Concurrent drop was not rejected: '+JSON.stringify(moves));
    if(!/already in progress/.test(window.notices.at(-1)?.message))throw Error('Concurrent rejection not surfaced');
    window.notices=[];

    await drop(row(OTHER),project('Alpha'));
    if(moves.length!==2||!/own agent/.test(window.notices.at(-1)?.message))throw Error('Cross-agent drop must be refused visibly');
    for(const key of ['["conn-a","research","draft"]','not-json']){
      press(row(key));hover(row(key),project('Beta'));if(markers().length)throw Error('Invalid payload produced feedback');
      fire(row(key),'pointerup',center(project('Beta')));await wait(150);
    }
    const tab=document.createElement('div');tab.dataset.slot='pane-tab';tab.dataset.treeTab='session-tile:x';tab.textContent='Tab';document.body.append(tab);
    await drop(tab,project('Beta'));tab.remove();
    const file=new DataTransfer();file.items.add(new File(['x'],'note.txt',{type:'text/plain'}));
    for(const type of ['dragenter','dragover','drop']){const e=new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:file});project('Beta').dispatchEvent(e);if(e.defaultPrevented)throw Error('File drag intercepted: '+type);}
    if(moves.length!==2||markers().length||menus())throw Error('Invalid, tab or file drags changed state');

    const field=document.createElement('input');document.body.append(field);field.focus();
    press(row(B));hover(row(B),project('Beta'));field.blur();
    if(markers().join()!=='valid')throw Error('Element blur cancelled the drag');
    window.dispatchEvent(new FocusEvent('blur'));if(markers().length)throw Error('Window blur did not cancel the drag');
    fire(row(B),'pointerup',center(project('Beta')));await wait(200);field.remove();
    if(moves.length!==2)throw Error('Drag cancelled by window blur moved');
    const escListener=(e)=>{if(e.key==='Escape')e.stopPropagation();};
    press(row(B));window.addEventListener('keydown',escListener,true);hover(row(B),project('Beta'));
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    if(markers().length)throw Error('Escape did not clear feedback');
    fire(row(B),'pointerup',center(project('Beta')));await wait(200);window.removeEventListener('keydown',escListener,true);
    if(moves.length!==2)throw Error('Cancelled drag moved');

    window.notices=[];
    const twin=structuredClone(initial);twin.agents[0].projects.push({id:'p-beta-2',name:'Beta'});sidebar.update(twin);await wait();
    press(row(A));hover(row(A),project('Beta'));if(markers().join()!=='invalid')throw Error('Ambiguous target accepted');
    fire(row(A),'pointerup',center(project('Beta')));await wait(200);
    if(moves.length!==2||!/same name/.test(window.notices.at(-1)?.message))throw Error('Ambiguous drop not refused');

    const fresh=()=>structuredClone(initial);
    let next=fresh();next.moveDisabled=true;sidebar.update(next);await wait();
    await drop(row(A),project('Beta'));
    if(moves.length!==2||menus()||!/unavailable/.test(model.getError()))throw Error('Disabled native action not surfaced: '+model.getError());
    next=fresh();next.agents[0].projects[1].hiddenFromMenu=true;sidebar.update(next);await wait();
    await drop(row(A),project('Beta'));
    if(moves.length!==2||menus()||!/does not offer/.test(model.getError()))throw Error('Missing native target not surfaced: '+model.getError());
    sidebar.update(fresh());await wait();
    const blocker=(e)=>e.stopImmediatePropagation();row(A).addEventListener('contextmenu',blocker,true);
    await drop(row(A),project('Beta'));await wait(1700);
    if(moves.length!==2||!/unavailable/.test(model.getError())||document.documentElement.hasAttribute('data-hdes-session-move'))throw Error('Timeout not surfaced');
    row(A).removeEventListener('contextmenu',blocker,true);
    const existing=document.createElement('div');existing.setAttribute('role','menu');document.body.append(existing);
    await drop(row(A),project('Beta'));existing.remove();
    if(moves.length!==2||!/Close the open menu/.test(model.getError()))throw Error('Open menu guard failed');

    press(row(A));hover(row(A),project('Beta'));input.click();await wait();
    if(model.getSnapshot()||markers().length||document.querySelector('style[data-hdes="session-project-drop"]'))throw Error('Disable did not clean up');
    fire(row(A),'pointerup',center(project('Beta')));await wait(200);if(moves.length!==2)throw Error('Disabled feature moved');
    model.set(true);sidebar.unmount();container.remove();
    return 'PASS: default off, native press untouched, valid/invalid/same feedback, exact move IDs, native rerender, duplicate and concurrent guards, cross-agent, invalid payload, tab and file drags, Escape, ambiguous target, disabled/missing/timeout/open-menu errors, disable cleanup';
  })()`));
  run('reload'); run('wait', '--fn', 'window.ready === true');
  console.log(run('eval', `(async()=>{
    ${helpers}
    const model=window.pages[0].render().props.sessionProjectDrop;
    if(!model.getSnapshot()||!document.querySelector('style[data-hdes="session-project-drop"]'))throw Error('Preference not restored after reload');
    await drop(row(A),project('Beta'));
    if(JSON.stringify(moves)!==JSON.stringify([{sessionKey:A,projectId:'p-beta'}]))throw Error('Move after reload failed');
    press(row(B));hover(row(B),project('Beta'));
    for(const cleanup of [...window.cleanups].reverse())cleanup();
    if(markers().length||document.querySelector('style[data-hdes="session-project-drop"]')||document.documentElement.hasAttribute('data-hdes-session-move'))throw Error('Plugin disposal left markers');
    fire(row(B),'pointerup',center(project('Beta')));await wait(200);
    if(moves.length!==1)throw Error('Disposed feature moved');
    model.dispose();sidebar.unmount();container.remove();localStorage.clear();
    return 'PASS: persisted activation after reload, move, plugin disposal mid-drag, no residual listeners or markers';
  })()`));
} finally { run('close'); }
