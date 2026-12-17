import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const url = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url ?? '')) throw Error('Provide an isolated fixture URL');
function run(...args) {
  const result = spawnSync('agent-browser', ['--session', 'hdes-pinned-details-tests', ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout); return result.stdout;
}
try {
  run('open', url); run('wait', '--fn', 'window.ready === true');
  console.log(run('eval', `(async()=>{
    const model=window.pages[0].render().props.pinnedDetails;
    const sidebar=document.createElement('aside');sidebar.className='portal-sidebar';
    sidebar.innerHTML='<section data-slot="pinned-section"><div class="portal-session-row"><button>Example chat</button><span data-slot="session-meta"><span class="portal-session-meta-agent">default · workstation</span><span class="portal-session-meta-sep">·</span><time>2h</time></span></div></section><section data-slot="agent-section"><span class="portal-session-meta-agent">Other agent</span></section>';
    document.body.append(sidebar);
    const source=sidebar.querySelector('[data-slot="pinned-section"] .portal-session-meta-agent');
    const sep=source.nextSibling; const time=sidebar.querySelector('time');
    const wait=()=>new Promise(r=>setTimeout(r,40));
    const visible=()=>[...sidebar.querySelectorAll('[data-slot="session-meta"] .portal-session-meta-agent')].filter(n=>getComputedStyle(n).display!=='none').map(n=>n.textContent).join('');
    if(visible()!=='default · workstation')throw Error('Native default changed');
    for(const [agent,machine,text] of [[true,false,'default'],[false,true,'workstation'],[false,false,''],[true,true,'default · workstation']]){
      model.setAgent(agent);model.setMachine(machine);await wait();
      if(visible()!==text)throw Error('Incorrect projection: '+visible());
      if((getComputedStyle(sep).display==='none')!==(!agent&&!machine))throw Error('Separator mismatch');
      if(time.textContent!=='2h'||getComputedStyle(time).display==='none')throw Error('Timestamp changed');
    }
    const agentInput=document.querySelector('input[aria-label="Show agent on pinned chats"]');
    const machineInput=document.querySelector('input[aria-label="Show machine on pinned chats"]');
    if(!agentInput||!machineInput)throw Error('Settings controls missing');
    agentInput.click();await wait();if(model.getAgent()!==false||visible()!=='workstation')throw Error('Agent switch failed');
    machineInput.click();await wait();if(model.getMachine()!==false||visible()!=='')throw Error('Machine switch failed');
    model.setAgent(true);await wait();source.firstChild.data='research · remote';await wait();
    if(visible()!=='research'||source.textContent!=='research · remote')throw Error('Host text update failed');
    const replacement=source.cloneNode(true);replacement.removeAttribute('data-hdes-pinned-details');source.replaceWith(replacement);await wait();
    if(visible()!=='research'||sidebar.querySelectorAll('[data-hdes="pinned-chat-details"]').length!==1)throw Error('Replacement failed');
    if(sidebar.querySelector('[data-slot="agent-section"] [data-hdes]'))throw Error('Unpinned row changed');
    document.documentElement.dataset.shell='classic';await wait();if(sidebar.querySelector('[data-hdes="pinned-chat-details"]'))throw Error('Classic fallback failed');
    document.documentElement.dataset.shell='portal';await wait();if(visible()!=='research')throw Error('Portal restoration failed');
    const group=document.createElement('div');group.dataset.slot='agent-group';group.setAttribute('aria-label','Research Assistant · remote');
    const roster={agents:[{profile:'research',connectionId:'remote-id',connectionLabel:'remote',profileMetadata:{title:'Research Assistant'}}]};
    window.testAgentRoster=roster;
    group.innerHTML='<div data-slot="agent-heading"><span data-slot="agent-orb" class="portal-agent-orb" data-avatar-index="71" style="--agent-orb-mask:blue"><span class="portal-agent-orb-art"></span></span></div>';
    sidebar.append(group);
    const logoInput=document.querySelector('input[aria-label="Show agent logo instead of name"]');
    if(!logoInput||logoInput.checked)throw Error('Logo option must default off');
    logoInput.click();await wait();
    const projected=()=>sidebar.querySelector('[data-hdes="pinned-chat-details"]');
    if(!model.getLogo()||!projected().querySelector('[data-avatar-index="71"]')||projected().textContent!=='')throw Error('Logo did not replace agent name');
    if(projected().getAttribute('aria-label')!=='research'||projected().querySelector('[data-slot="agent-orb"]').style.width!=='16px')throw Error('Logo accessibility or size failed');
    model.setMachine(true);await wait();if(projected().textContent!==' · remote')throw Error('Logo with machine failed');
    group.querySelector('[data-slot="agent-orb"]').dataset.avatarIndex='200';await wait();
    if(!projected().querySelector('[data-avatar-index="200"]'))throw Error('Artwork update failed');
    const nativeOrb=group.querySelector('[data-slot="agent-orb"]');
    nativeOrb.innerHTML='<img class="portal-agent-orb-photo" alt="" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22%3E%3Crect width=%2216%22 height=%2216%22 fill=%22red%22/%3E%3C/svg%3E">';await wait();
    const photo=projected().querySelector('img');
    if(!photo||photo.getBoundingClientRect().width!==16||photo.getBoundingClientRect().height!==16)throw Error('Native photo must be visibly rendered at 16px');
    const namesake=group.cloneNode(true);namesake.setAttribute('aria-label','Research Assistant · other-machine');sidebar.append(namesake);await wait();
    if(!projected().querySelector('img'))throw Error('Namesake on another machine must not suppress matching logo');
    namesake.remove();
    const duplicate=group.cloneNode(true);sidebar.append(duplicate);await wait();if(projected().querySelector('[data-slot="agent-orb"]')||visible()!=='research · remote')throw Error('Ambiguous logo must fall back to name');
    duplicate.remove();await wait();if(!projected().querySelector('[data-slot="agent-orb"]'))throw Error('Logo did not recover');
    model.setAgent(false);await wait();if(!projected().querySelector('[data-slot="agent-orb"]')||visible()!==' · remote')throw Error('Logo must work with agent name hidden');
    model.setMachine(false);await wait();if(!projected().querySelector('img')||projected().textContent!==''||getComputedStyle(sep).display==='none')throw Error('Logo-only mode failed');
    model.setMachine(true);
    model.setAgent(true);group.remove();await wait();if(visible()!=='research · remote')throw Error('Missing logo fallback failed');
    model.setLogo(false);await wait();if(sidebar.querySelector('[data-hdes="pinned-chat-details"]'))throw Error('Native label not restored');
    document.getElementById('hdes-chats-sidebar').scrollIntoView();
    model.dispose();model.dispose();if(visible()!=='research · remote'||sidebar.querySelector('[data-hdes]'))throw Error('Cleanup failed');
    sidebar.remove();return 'PASS: visibility matrix, logo option, artwork updates, ambiguous/missing logo fallback, settings switches, native updates, replacements, timestamp, shell fallback and cleanup';
  })()`));
} finally { run('close'); }
