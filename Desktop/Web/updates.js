'use strict';

let releaseUpdate = {state:'idle', connected:false};
const UPDATE_BUSY = new Set(['checking','downloading','restarting']);

function updateCommand(sidebar = false) {
  const state = releaseUpdate.state;
  const name = {available:'Update',downloading:'Downloading',ready:'Restart app',restarting:'Restarting…'}[state];
  if (!name) return '';
  const action = state === 'available' ? 'updates.download' : 'updates.restart';
  const percent = releaseUpdate.percent ?? 0;
  const ring = state === 'downloading' ? `<span class="update-ring" style="--update-progress:${percent}%" aria-hidden="true"></span>` : glyph('refresh');
  const disabled = state === 'downloading' || state === 'restarting';
  return `<button type="button" class="${sidebar ? 'nav-link' : 'btn primary'} update-command" data-action="${action}" ${disabled ? 'disabled' : ''}>
    ${ring}${name}${state === 'downloading' ? ` <span>${percent}%</span>` : ''}</button>`;
}

function updateSettings() {
  const {state,connected,version,repository,error} = releaseUpdate;
  const messages = {
    idle:'', checking:'Checking for updates…', current:'FAST Finance is up to date.',
    connect:connected ? 'Check that your GitHub token can read releases in either repository.' : 'Connect GitHub to check the private release repositories.',
    unavailable:'The release repositories are temporarily unavailable.',
    noInstaller:'The latest release has no verified Windows installer.'
  };
  const currentRelease = version && repository ? `Version ${version} · ${repository}` : '';
  const canCheck = !UPDATE_BUSY.has(state);
  return `<div class="update-settings flow"><h3>App updates</h3>
    ${currentRelease ? `<span class="sub">${esc(currentRelease)}</span>` : ''}
    ${messages[state] ? `<span class="sub" role="status">${esc(messages[state])}</span>` : ''}
    ${alert(error,'error')}
    <div class="actions">${updateCommand()}
      ${button('Check for updates','updates.check',{small:true,disabled:!canCheck})}
      ${button(connected ? 'Change GitHub token' : 'Connect GitHub','updates.connect',{small:true,disabled:!canCheck})}
      ${connected ? button('Disconnect','updates.disconnect',{small:true,kind:'quiet',disabled:!canCheck}) : ''}
    </div></div>`;
}

function setUpdateState(next) {
  releaseUpdate = next;
  for (const outlet of document.querySelectorAll('[data-update-sidebar]')) outlet.innerHTML = updateCommand(true);
  const settings = dialog.querySelector('[data-update-settings]');
  if (settings) settings.innerHTML = updateSettings();
}

async function checkAppUpdates() {
  if (!webview || UPDATE_BUSY.has(releaseUpdate.state)) return;
  const previous = releaseUpdate;
  setUpdateState({state:'checking',connected:previous.connected});
  try { setUpdateState(await native('updates.check')); }
  catch (error) { setUpdateState({...previous,error:error.message}); }
}

function githubUpdateAccess() {
  switchDialog(() => showDialog('Connect GitHub updates',
    `<p>Use a fine-grained token for Shahi-Rep with <strong>Contents · Read-only</strong> access to <strong>fastfinance</strong>, <strong>4AI</strong>, or both.</p>
    ${field('GitHub access token',input('token','',{type:'password',max:260,required:true,autocomplete:'off'}))}
    <p class="help">Windows protects this token for your Windows account.</p>`,{
    submit:'Connect', extra:button('Create a GitHub token','updates.tokenPage',{kind:'quiet',icon:'link'}),
    onSubmit:async form=>{
      const token = form.elements.token.value.trim();
      form.elements.token.value = '';
      await native('updates.connect',token);
      setUpdateState({state:'idle',connected:true});
      dialog.addEventListener('close',()=>{ openAppearance(); void checkAppUpdates(); },{once:true});
    }
  }));
}

async function appUpdateAction(action) {
  if (action === 'updates.check') { await checkAppUpdates(); return; }
  if (action === 'updates.tokenPage') { await native(action); return; }
  if (UPDATE_BUSY.has(releaseUpdate.state)) return;
  if (action === 'updates.connect') { githubUpdateAccess(); return; }
  if (action === 'updates.disconnect') {
    await native('updates.connect','');
    setUpdateState({state:'idle',connected:false});
    await checkAppUpdates();
    return;
  }
  const previous = releaseUpdate;
  if (action === 'updates.download' && previous.state === 'available') {
    setUpdateState({...previous,state:'downloading',percent:0,error:''});
    try { setUpdateState(await native(action)); }
    catch (error) { setUpdateState({...previous,error:error.message}); toast(error.message,true); }
  }
  if (action === 'updates.restart' && previous.state === 'ready') {
    if (ui.inflight || ui.refreshing || ui.workspace?.signingOut) throw new Error('Wait for the current workspace action to finish, then restart.');
    setUpdateState({...previous,state:'restarting',error:''});
    try { await native(action); }
    catch (error) {
      setUpdateState({...previous,state:'available',error:error.message});
      toast(error.message,true);
    }
  }
}

webview?.addEventListener('message', event => {
  const message = event.data;
  if (message?.type === 'updateProgress' && releaseUpdate.state === 'downloading') {
    const percent = Math.min(100,Math.max(0,Math.floor(Number(message.percent) || 0)));
    setUpdateState({...releaseUpdate,percent});
  }
});

function startAppUpdates() {
  if (!webview) return;
  void checkAppUpdates();
  native('updates.installFailure').then(failed=>{
    if (failed) toast('The update could not be installed. Close other FAST Finance windows and try again.',true);
  }).catch(()=>{});
  setInterval(()=>{ if (!document.hidden && releaseUpdate.connected) void checkAppUpdates(); },4 * 60 * 60 * 1000);
}
