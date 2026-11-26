'use strict';

const root = document.getElementById('app');
const startupMarkup = root.innerHTML;
const dialog = document.getElementById('dialog');
const webview = window.chrome?.webview;
const bridgeRequests = new Map();
const local = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem('ff-' + key)) ?? fallback; }
    catch (_) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('ff-' + key, JSON.stringify(value)); return true; }
    catch (_) { return false; }
  }
};

const ui = {
  screen:'restoring', page:'home', settingsTab:'company', report:'income',
  login:{...local.get('connection', {})},
  pref:{theme:'system', accent:'green', glass:true, ...local.get('appearance', {})},
  workspace:null, wizard:null, snapshot:null, pendingKeys:new Map(),
  filters:{}, connection:{kind:'checking',detail:''}, refreshing:false, inflight:0
};

const GLYPHS = new Set(['home','ledger','reports','contacts','sales','purchases','inventory','production',
  'bank','projects','budgets','assets','payroll','review','settings','help','logout','book','plus','refresh',
  'theme','arrow','back','close','income','expense','profit','cash','layout','export','up','down','edit','link','copy']);
const ACTIVITY = {
  products:'Sell physical products', services:'Provide services or consultancy', stock:'Carry inventory',
  manufacture:'Assemble or manufacture goods', rentals:'Collect rental or subscription revenue',
  jobs:'Track costs by project or contract', staff:'Pay employees', taxable:'Collect or reclaim sales tax'
};

function uid() { return crypto.randomUUID().replaceAll('-', ''); }
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);
}
function glyph(name) { return GLYPHS.has(name) ? `<span class="glyph" style="--symbol:url(icons/${name}.png)" aria-hidden="true"></span>` : ''; }
function button(label, action, options = {}) {
  const classes = ('btn ' + (options.kind ?? '') + (options.small ? ' small' : ''));
  return `<button type="button" class="${classes}" data-action="${esc(action)}" ${options.value === undefined ? '' : 'data-value="' + esc(options.value) + '"'} ${options.disabled ? 'disabled' : ''} ${options.current ? 'aria-current="page"' : ''}>${options.icon ? glyph(options.icon) : ''}${esc(label)}</button>`;
}
function field(label, element, options = {}) {
  return `<label class="field ${options.className ?? ''}"><span>${esc(label)}</span>${element}${options.help ? '<span class="help">' + esc(options.help) + '</span>' : ''}</label>`;
}
function input(name, value = '', options = {}) {
  return `<input name="${esc(name)}" type="${options.type ?? 'text'}" value="${esc(value)}" ${options.id ? 'id="' + esc(options.id) + '"' : ''}
    ${options.required ? 'required' : ''} ${options.readonly ? 'readonly' : ''} ${options.autocomplete ? 'autocomplete="' + esc(options.autocomplete) + '"' : 'autocomplete="off"'}
    ${options.placeholder ? 'placeholder="' + esc(options.placeholder) + '"' : ''} ${options.max ? 'maxlength="' + esc(options.max) + '"' : ''}
    ${options.attributes ?? ''}>`;
}
function select(name, options, value, attributes = '') {
  return `<select name="${esc(name)}" ${attributes}>${options.map(option => {
    const [key, label] = Array.isArray(option) ? option : [option,option];
    return `<option value="${esc(key)}" ${key === value ? 'selected' : ''}>${esc(label)}</option>`;
  }).join('')}</select>`;
}
function checkbox(name, value, title, description, checked, disabled = false) {
  return `<label class="check"><input type="checkbox" name="${esc(name)}" value="${esc(value)}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}>
    <span><b>${esc(title)}</b>${description ? '<span class="help">' + esc(description) + '</span>' : ''}</span></label>`;
}
function currencyChoices() {
  const display = new Intl.DisplayNames(['en'], {type:'currency'});
  return Object.keys(FF_CURRENCIES).sort().map(code => [code, code + ' · ' + display.of(code)]);
}
function dateInput(name, value = today(), attributes = '') {
  return input(name,value,{type:'date',required:true,attributes});
}
function amountInput(name, value = '', attributes = '') {
  return input(name,value,{required:true,attributes:'inputmode="decimal" ' + attributes, max:22, placeholder:'0'});
}
function values(form) { return Object.fromEntries(new FormData(form).entries()); }
function getAll(form, fieldName) { return new FormData(form).getAll(fieldName); }
function today(date = new Date()) {
  const zone = ui.snapshot?.company.timeZone;
  if (zone) return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
  if (ui.snapshot?.businessDate) return ui.snapshot.businessDate;
  return new Date(date.valueOf() - date.getTimezoneOffset() * 60000).toISOString().slice(0,10);
}
function utcDays(day, delta) {
  const t = new Date(day + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + delta);
  return t.toISOString().slice(0,10);
}
function humanDate(day) { return day ? new Intl.DateTimeFormat('en',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(day.slice(0,10) + 'T00:00:00Z')) : '—'; }
function money(value, currency = ui.snapshot?.company.base ?? 'USD') {
  const digits = FF_CURRENCIES[currency] ?? 2;
  return new Intl.NumberFormat(undefined, {style:'currency',currency,currencyDisplay:'code',minimumFractionDigits:digits,maximumFractionDigits:digits})
    .format(value / 10 ** digits);
}
function decimal(value, currency = ui.snapshot.company.base) {
  const digits = FF_CURRENCIES[currency];
  return (value / 10 ** digits).toFixed(digits);
}
function tag(text, kind = '') { return `<span class="tag ${kind}">${esc(text)}</span>`; }
function alert(text, kind = '') { return text ? `<div role="${kind === 'error' ? 'alert' : 'status'}" class="alert ${kind}">${esc(text)}</div>` : ''; }
function section(title, text, action = '') {
  return `<header class="section-head"><div><h2>${esc(title)}</h2>${text ? '<p class="muted">' + esc(text) + '</p>' : ''}</div><div class="actions">${action}</div></header>`;
}
function empty(title, text, actions = '') {
  return `<div class="empty"><strong>${esc(title)}</strong><p>${esc(text)}</p>${actions}</div>`;
}
function table(headers, rows) {
  return `<div class="table-scroll"><table><thead><tr>${headers.map(x => '<th scope="col">' + esc(x) + '</th>').join('')}</tr></thead><tbody>${rows.map(row => '<tr>' + row.map(cell => '<td>' + cell + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`;
}
function cellMoney(amount, code) { return `<span class="mono ${amount < 0 ? 'negative' : ''}">${esc(money(amount,code))}</span>`; }
function sortDate(rows) { return [...rows].sort((a,b) => b.date.localeCompare(a.date) || (b.stamp ?? '').localeCompare(a.stamp ?? '')); }
function isAdmin() { return ui.snapshot?.user.role === 'admin'; }
function canEnter() { return !!ui.snapshot && ffUserAccess(ui.snapshot.user).postEntries; }
function feature(name) { return ui.snapshot?.features?.includes(name) === true; }
function enabled(key) { return ui.snapshot?.company.modules.includes(key); }

let toastTimer;
function toast(message, fail = false) {
  const outlet = document.getElementById('toast');
  const item = document.createElement('div');
  item.textContent = message;
  if (fail) item.className = 'fail';
  outlet.replaceChildren(item);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => outlet.replaceChildren(), fail ? 8000 : 4200);
}

webview?.addEventListener('message', event => {
  const response = event.data;
  const task = bridgeRequests.get(response?.id);
  if (!task) return;
  bridgeRequests.delete(response.id);
  clearTimeout(task.timer);
  if (response.error) task.reject(new Error(response.error));
  else task.resolve(response.data);
});

function native(type, payload = null) {
  if (!webview) return Promise.reject(new Error('Open FAST Finance from the Windows Start menu to use this action.'));
  return new Promise((resolve, reject) => {
    const id = uid();
    const timer = setTimeout(() => {
      bridgeRequests.delete(id);
      reject(new Error('The desktop request timed out. Try again.'));
    }, ['export','print','reportPdf'].includes(type) ? 180000 : 70000);
    bridgeRequests.set(id, {resolve,reject,timer});
    webview.postMessage({id,type,payload});
  });
}

function endpointValue(inputValue) {
  const value = String(inputValue ?? '').trim().replace(/\/$/, '');
  if (!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/[A-Za-z0-9.-]+)\/s\/[A-Za-z0-9_-]{10,200}\/exec$/.test(value))
    throw new Error('Paste the Apps Script web app URL beginning with https://script.google.com and ending in /exec.');
  return value;
}

async function api(endpoint, action, data = {}, token = '', requestId = '') {
  const session = ui.workspace;
  const isWorkspace = () => session && ui.workspace === session && session.endpoint === endpoint;
  async function send(activeToken) {
    try {
      const reply = await native('gateway',{endpoint,request:{version:2,action,data,token:activeToken,requestId}});
      if (isWorkspace()) setConnection(reply?.ok === true || reply?.ok === false && !reply.retryable ? 'connected' : 'disconnected',reply?.error);
      return reply;
    } catch (error) {
      if (isWorkspace()) setConnection('disconnected',error.message);
      throw error;
    }
  }
  let response = await send(token);
  if (response?.signInRequired && token && session && ui.workspace === session && session.endpoint === endpoint) {
    if (session.token === token && session.remembered) await renewSignIn(session);
    if (ui.workspace === session && session.token !== token) response = await send(session.token);
    if (response?.signInRequired && ui.workspace === session) {
      clearSession('Your session expired or your access changed. Request a fresh code.');
      throw new Error('Sign in again to continue.');
    }
  }
  if (!response?.ok) {
    const error = new Error(response?.error ?? 'The gateway returned an unreadable response.');
    error.definite = response?.ok === false && !response.retryable;
    throw error;
  }
  return response.data;
}

const CONNECTION_LABELS = {checking:'Checking…',connected:'Connected',disconnected:'Disconnected'};
function setConnection(kind, detail = '') {
  ui.connection = {kind,detail:kind === 'disconnected' ? detail : ''};
  const badge = root.querySelector('[data-connection]');
  if (!badge) return;
  badge.dataset.connection = kind;
  badge.title = ui.connection.detail || 'Google Sheets connection';
  badge.textContent = CONNECTION_LABELS[kind];
}

async function checkConnection() {
  const session = ui.workspace;
  if (!session || session.checking || ui.refreshing || ui.inflight || document.hidden || !feature('sheetHealth')) return;
  session.checking = true;
  try {
    const result = await api(session.endpoint,'connection',{},session.token);
    if (ui.workspace === session && !result?.connected) setConnection('disconnected');
  } catch (error) {
    if (ui.workspace === session) setConnection('disconnected',error.message);
  } finally { session.checking = false; }
}

async function renewSignIn(session) {
  if (!session.renewal) {
    session.renewal = native('restoreSignIn',{endpoint:session.endpoint,userId:session.userId}).then(result => {
      if (result && ui.workspace === session) {
        session.token = result.token;
        acceptSnapshot(result.snapshot);
      }
    }).finally(() => { session.renewal = null; });
  }
  await session.renewal;
}

async function refresh({quiet = false} = {}) {
  if (!ui.workspace || ui.refreshing || ui.inflight) return false;
  ui.refreshing = true;
  const session = ui.workspace;
  if (!quiet) setConnection('checking');
  try {
    const known = quiet ? {revision:ui.snapshot?.revision,businessDate:ui.snapshot?.businessDate} : {};
    ui.refreshPromise = api(session.endpoint,'snapshot',{compact:true,...known},session.token);
    const snapshot = await ui.refreshPromise;
    if (ui.workspace !== session) return false;
    if (!snapshot.unchanged) {
      if (!quiet) session.viewCache?.clear();
      acceptSnapshot(snapshot);
    }
    if (!snapshot.unchanged || ui.workspaceView?.error) await loadWorkspaceView();
    return true;
  } catch (error) {
    if (ui.workspace !== session) return false;
    setConnection('disconnected',error.message);
    if (!quiet) toast(error.message, true);
    return false;
  } finally {
    ui.refreshing = false;
    ui.refreshPromise = null;
  }
}

async function write(action, data) {
  const session = ui.workspace;
  const key = action + '/' + JSON.stringify(data);
  const scope = 'pending/' + session.endpoint + '/' + session.userId;
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  const fingerprint = Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
  const remembered = local.get(scope,{})[fingerprint];
  const id = ui.pendingKeys.get(key) ?? remembered ?? uid();
  const remember = value => {
    const pending = local.get(scope,{});
    if (value) pending[fingerprint]=value;
    else delete pending[fingerprint];
    return local.set(scope,pending);
  };
  if (!remember(id)) throw new Error('FAST Finance could not save the retry receipt on this PC. Free some space and try again.');
  ui.pendingKeys.set(key, id);
  ui.inflight++;
  let submitted = false;
  try {
    const receipt = remembered && await api(session.endpoint,'operation.status',{id},session.token);
    if (!receipt?.committed) {
      if (action === 'currency.exchange' && data.transactionRate !== undefined) {
        const status = await api(session.endpoint,'status');
        if (ui.workspace !== session) throw new Error('The active workspace changed. Open the exchange again.');
        if (!gatewayAllowsTransactionRates(status)) {
          throw new Error('The active Apps Script deployment supports dated rates only. Select Check deployment for its URL and update steps.');
        }
      }
      submitted = true;
      await api(session.endpoint,action,data,session.token,id);
    }
  }
  catch (error) {
    if ((!submitted || error.definite) && !remembered) { ui.pendingKeys.delete(key); remember(null); }
    throw error;
  }
  finally { ui.inflight--; }
  ui.pendingKeys.delete(key);
  remember(null);
  if (ui.refreshing) {
    // A refresh that began before the write may contain the previous revision.
    await ui.refreshPromise?.catch(() => {});
  }
  await refresh({quiet:true});
  return id;
}

function resetLogin(message = '') {
  const {endpoint,email} = ui.login;
  ui.login = {endpoint,email,message};
}

function clearSession(message = '') {
  ui.workspace = null;
  ui.snapshot = null;
  ui.pendingKeys.clear();
  ui.editProfile = null;
  ui.report = 'income';
  ui.filters = {};
  ui.workspaceView = null;
  ui.page = 'home';
  ui.screen = 'login';
  resetLogin(message);
  closeDialog(true);
  render(true);
}
function acceptSnapshot(data) {
  const old = ui.snapshot;
  ui.snapshot = data;
  if (old && old.seeFinancials !== data.seeFinancials) closeDialog(true);
  if (!allowedPages().includes(ui.page)) ui.page = 'home';
}
function applyTheme() {
  const html = document.documentElement;
  const dark = ui.pref.theme === 'dark' || (ui.pref.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  html.dataset.theme = dark ? 'dark' : 'light';
  html.dataset.accent = ui.pref.accent;
  html.dataset.glass = ui.pref.glass ? 'local' : 'off';
  native('theme', {dark,glass:ui.pref.glass}).then(result => {
    if (result?.glass && ui.pref.glass && html.dataset.theme === (dark ? 'dark' : 'light')) html.dataset.glass = 'system';
  }).catch(() => {});
}
function brand() { return '<div class="brand"><span class="brand-mark" aria-hidden="true"></span>FAST Finance</div>'; }

function formHandler(form, handler, onError) {
  if (!form) return;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (form.dataset.running || form.dataset.readingLogo) return;
    const submit = form.querySelector('button[type=submit]');
    form.dataset.running = 'true';
    if (submit) submit.disabled = true;
    const message = form.querySelector('[data-form-error]');
    message?.replaceChildren();
    try { await handler(form); }
    catch (error) {
      if (form.isConnected && message) message.innerHTML = alert(error.message, 'error');
      else if (onError) onError(error);
    } finally {
      delete form.dataset.running;
      if (submit) submit.disabled = false;
    }
  });
}

const dialogState = {cleanup:null};
function closeDialog(force = false) {
  if (!dialog.open) return;
  if (!force && dialog.querySelector('form[data-running]')) return;
  dialog.close();
}
dialog.addEventListener('cancel', event => {
  if (dialog.querySelector('form[data-running]')) event.preventDefault();
});
dialog.addEventListener('close', () => {
  dialogState.cleanup?.();
  dialogState.cleanup = null;
  dialog.replaceChildren();
  if (ui.snapshot) render();
});

function showDialog(title, body, options = {}) {
  if (dialog.open) throw new Error('Close the active window first.');
  dialog.className = options.wide ? 'wide' : '';
  dialog.innerHTML = `<header class="dialog-head"><div><h2 id="dialog-title">${esc(title)}</h2>
    ${options.subtitle ? '<p class="muted">' + esc(options.subtitle) + '</p>' : ''}</div>
    ${button('Close','dialog.close',{kind:'quiet',small:true})}</header>
    <form><div class="dialog-body flow">${body}<div data-form-error></div></div>
    <footer class="dialog-foot">${button(options.submit ? 'Cancel' : 'Done', 'dialog.close')}
      ${options.extra ?? ''}${options.submit ? '<button class="btn ' + (options.danger ? 'destructive' : 'primary') + '" type="submit">' + esc(options.submit) + '</button>' : ''}</footer></form>`;
  const form = dialog.querySelector('form');
  formHandler(form, async current => {
    if (!options.onSubmit) return;
    await options.onSubmit(current);
    closeDialog(true);
  });
  dialog.showModal();
  return form;
}

function renderStart() {
  const header = `<header class="start-top">${brand()}<div class="actions">${button('Theme','appearance',{kind:'quiet',icon:'theme'})}${button('Setup guide','guide',{kind:'quiet',icon:'help'})}</div></header>`;
  if (ui.screen === 'restoring') {
    root.innerHTML = ui.launchError ? `<section class="startup-screen"><div class="startup-card">
      <span class="brand-mark" aria-hidden="true"></span><h1>Workspace unavailable</h1>${alert(ui.launchError,'error')}
      <div class="actions">${button('Try again','start.retry',{kind:'primary'})}
      ${button('Use another account','start.login',{kind:'quiet'})}</div></div></section>` : startupMarkup;
    return;
  }
  if (ui.screen === 'setup') {
    root.innerHTML = `<div class="start">${header}<div class="start-inner wizard">${renderWizard()}</div></div>`;
    attachWizard();
    return;
  }
  const signIn = ui.screen === 'login';
  const title = signIn ? 'Sign in' : 'Welcome';
  const choice = (heading, caption, icon, destination) => `<button type="button" class="choice" data-action="${destination}">${glyph(icon)}
    <span><strong>${heading}</strong><span class="muted">${caption}</span></span>${glyph('arrow')}</button>`;
  const body = signIn ? signInForm() : '<h2>Welcome</h2><p class="muted">Choose how to open FAST Finance.</p>' +
    choice('Sign in','Open your company’s existing finance workspace.','arrow','start.login') +
    choice('Set up a company','Connect a private Google Sheet and add your team.','plus','start.setup');
  root.innerHTML = `<div class="start auth-start">${header}<div class="start-inner">
    <section class="start-card" aria-label="${title}"><div class="cover"><div>
      <span class="brand-mark" aria-hidden="true"></span><h1>Your finance workspace</h1>
      <p>Record transactions, manage incoming and outgoing payments, and review your books.</p>
    </div><div class="cover-art" aria-hidden="true"><div><i style="--h:26%"></i><i style="--h:42%"></i><i style="--h:34%"></i><i style="--h:53%"></i><i style="--h:50%"></i><i style="--h:70%"></i><i style="--h:61%"></i><i style="--h:83%"></i><i style="--h:94%"></i></div></div>
    <p>Company data stays in your private Google Sheet.</p></div>
    <div class="start-main">${body}</div></section></div></div>`;
  if (signIn) {
    formHandler(root.querySelector('form'), signInSubmit);
    updateResendCountdown();
  }
}

function signInForm() {
  const login = ui.login;
  const canVerify = login.challenge && !login.sending;
  return `<h2>Sign in</h2><p class="muted">${login.codePage ? 'Enter the most recent sign-in code from your email.' : 'Use the workspace URL and email address your administrator assigned.'}</p>
    ${login.codePage ? loginCodeStatus(login) : alert(login.message)}
    <form class="flow"><div data-form-error></div>
    ${login.codePage
      ? field('Sign-in code',input('code',login.code,{id:'otp',required:true,max:20,autocomplete:'one-time-code',
        placeholder:'XXXX-XXXX-XXXX',attributes:canVerify ? '' : 'disabled'}))
      : field('Workspace URL',input('endpoint',login.endpoint,{required:true,max:300,placeholder:'https://script.google.com/macros/s/…/exec'})) +
        field('Your email',input('email',login.email,{type:'email',required:true,max:160,autocomplete:'email'}))}
    ${login.codePage ? checkbox('remember','yes','Remember me on this computer',
      'Skip email codes on this Windows account for up to 30 days. Use this on a personal or trusted PC.',login.remember,!canVerify) : ''}
    <div class="actions sign-in-actions"><button class="btn primary" type="submit" ${login.codePage && !canVerify ? 'disabled' : ''}>Sign in</button>
    ${login.codePage ? `<div class="resend-group">${button('Send again','start.resend',{disabled:true})}
      <span class="sub resend-timer" data-resend-time></span></div>
      <button class="btn quiet change-email" type="button" data-action="start.recode">Change email</button>` :
      button('Back','start.welcome',{kind:'quiet',icon:'back'})}</div></form>`;
}

function loginCodeStatus(login) {
  switch (login.delivery) {
    case 'requested': return alert('Sent to ' + login.email + ' if the account is active. Check your spam folder.');
    case 'cooldown': return alert('A code was requested recently. Try again when the timer ends.','error');
    case 'tooMany': return alert('Too many code requests. Try again when the timer ends.','error');
    case 'unavailable': return alert('Google’s email service could not send a code. You can retry when the timer ends.','error');
    default: return alert(login.deliveryError,'error');
  }
}

function updateResendCountdown() {
  const resend = root.querySelector('[data-action="start.resend"]');
  if (!resend) return;
  const {retryAt,sending} = ui.login;
  const seconds = Math.max(0,Math.ceil(((retryAt ?? 0) - Date.now()) / 1000));
  resend.disabled = sending || seconds > 0;
  const timer = root.querySelector('[data-resend-time]');
  const text = sending ? 'Sending…' : retryAt ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0') : '';
  if (timer.textContent !== text) timer.textContent = text;
}

async function requestLoginCode(login, form) {
  login.code = form.elements.code?.value ?? '';
  login.remember = form.elements.remember?.checked ?? true;
  login.codePage = true;
  login.sending = true;
  login.delivery = '';
  login.deliveryError = '';
  login.retryAt = 0;
  render();
  try {
    const result = await api(login.endpoint,'login.request',{email:login.email});
    const outcome = result?.outcome ?? 'requested';
    if (outcome === 'requested') {
      if (!/^[a-f0-9]{64}$/.test(result?.challenge ?? '')) throw new Error('The gateway returned an unreadable sign-in response.');
      login.challenge = result.challenge;
      login.code = '';
    }
    login.delivery = outcome;
    const seconds = result.retryAfterSeconds ?? 60;
    login.retryAt = Date.now() + seconds * 1000;
  } catch (error) {
    login.deliveryError = error.message;
  } finally {
    login.sending = false;
    if (ui.login === login) {
      render();
      if (login.delivery === 'requested') root.querySelector('#otp')?.focus();
    }
  }
}

async function signInSubmit(form) {
  const data = values(form);
  const login = ui.login;
  if (!login.codePage) {
    login.endpoint = endpointValue(data.endpoint);
    login.email = ffEmail(data.email);
    const remembered = await native('restoreSignIn',{endpoint:login.endpoint,email:login.email});
    if (ui.login !== login) return;
    if (remembered) {
      openWorkspace(login.endpoint,remembered);
      return;
    }
    await requestLoginCode(login,form);
    return;
  }
  if (!login.challenge || login.sending) return;
  const result = await api(login.endpoint,'login.verify',{
    email:login.email,code:data.code,challenge:login.challenge,remember:data.remember === 'yes',compact:true
  });
  if (ui.login !== login) return;
  openWorkspace(login.endpoint,result);
  if (result.rememberWarning) toast(result.rememberWarning,true);
}

function openWorkspace(endpoint, result) {
  const user = result.snapshot.user;
  ui.workspace = {endpoint,token:result.token,userId:user.id,remembered:result.remembered === true};
  ui.login = {endpoint,email:user.email};
  ui.editProfile = null;
  setConnection('connected');
  local.set('connection',{endpoint,email:user.email});
  ui.screen = 'workspace';
  acceptSnapshot(result.snapshot);
  ui.workspaceView = null;
  render(true);
}

async function restoreOnLaunch() {
  ui.launchError = '';
  render();
  try {
    const result = await native('restoreSignIn');
    if (ui.screen !== 'restoring') return;
    if (result) openWorkspace(result.endpoint,result);
    else { ui.screen = 'welcome'; render(); }
  } catch (error) {
    if (ui.screen === 'restoring') { ui.launchError = error.message; render(); }
  }
}

function defaultProfile() {
  return {name:'',legalName:'',country:'',sector:'',booksStart:today().slice(0,4) + '-01-01',fiscalMonth:1,
    base:'',currencies:[],activities:[],modules:[],cashCustody:false,contactsEnabled:true,
    timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC',
    registration:'',taxId:'',contact:'',phone:'',address:'',businessDetail:''};
}

function companyDraft() {
  return ui.editProfile ?? (ui.editProfile = structuredClone(ui.snapshot.company));
}

function profileFields(company, setup = false) {
  const countries = new Intl.DisplayNames(['en'],{type:'region'});
  const locations = FF_COUNTRIES.map(code => [code,countries.of(code)]).sort((a,b) => a[1].localeCompare(b[1]));
  const months = Array.from({length:12},(_,i) => [String(i+1),new Intl.DateTimeFormat('en',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2020,i,1)))]);
  return `<div class="form-grid">
    ${field('Company name',input('name',company.name,{required:true,max:120}))}
    ${field('Registered legal name',input('legalName',company.legalName,{max:140,placeholder:'Optional'}))}
    ${field('Country or territory',select('country',[['','Select country'],...locations],company.country,'required'))}
    ${field('Business type',select('sector',[['','Select business type'],...Object.entries(FF_SECTORS)],company.sector,'required'))}
    ${field('Business details',input('businessDetail',company.businessDetail,{max:160,placeholder:'Optional, e.g. design and construction'}),{className:'full'})}
    ${field('Registration number',input('registration',company.registration,{max:60,placeholder:'Optional'}))}
    ${field('Tax identification number',input('taxId',company.taxId,{max:60,placeholder:'Optional'}))}
    ${field('Company email',input('contact',company.contact,{type:'email',max:160,placeholder:'Optional'}))}
    ${field('Company phone',input('phone',company.phone,{type:'tel',max:45,placeholder:'Optional'}))}
    ${field('Company address',input('address',company.address,{max:250,placeholder:'Optional'}),{className:'full'})}
    ${field('Fiscal year starts in',select('fiscalMonth',months,String(company.fiscalMonth)))}
    ${field('Company time zone',input('timeZone',company.timeZone ?? (company.country === 'AF' ? 'Asia/Kabul' : 'UTC'),{required:true,max:80}),{help:'Use a time zone such as Asia/Kabul or UTC.'})}
    ${field('Start of the books',dateInput('booksStart',company.booksStart,setup ? 'max="' + today() + '"' : 'readonly'),{help:setup ? 'Earliest posting date. Opening balances post on this date.' : ''})}
    ${(setup ? ui.wizard.features?.includes('companyLogo') : feature('companyLogo')) ? logoField(company.logo ?? ui.snapshot?.logo ?? '') : ''}
    </div>`;
}

function moduleFields(company, setup = false) {
  const base = company.base;
  return `<div class="flow">
    <div class="form-grid">
      ${field('Base currency',setup ? select('base',[['','Select base currency'],...currencyChoices()],base,'required') : input('base',base,{readonly:true}),
        {help:'Reports use this currency. It is fixed after setup.'})}
      <div class="inline-fields">${field('Additional currency',select('currencyAdd',[['','Select currency'],...currencyChoices().filter(([code])=>!company.currencies.includes(code) && code !== base)],''))}
        ${button('Add','currency.add')}</div>
      <div class="chips full">${company.currencies.filter(code => code !== base).map(code =>
        `<button type="button" title="Remove ${esc(code)}" data-action="currency.remove" data-value="${esc(code)}">${esc(code)} ×</button>`).join('') || '<span class="sub">Base currency only</span>'}</div>
    </div>
    <div class="flow"><div><h3>Company activities</h3><p class="sub">Select your activities, then apply recommendations.</p></div>
      <div class="check-list three">${Object.entries(ACTIVITY).map(([key,name]) => checkbox('activity',key,name,'',company.activities.includes(key))).join('')}</div>
    </div>
    <div class="flow"><div class="section-head"><div><h3>Finance modules</h3><p class="sub">The ledger, cash records and core reports are available in every workspace.</p></div>
      ${button('Apply recommendations','module.recommend',{small:true})}</div>
      <div class="check-list">${Object.entries(FF_MODULES).map(([key,[label,caption]]) => checkbox('module',key,label,caption,company.modules.includes(key))).join('')}</div>
      ${(setup ? ui.wizard.features?.includes('cashCustody') : feature('cashCustody')) ?
        checkbox('cashCustody','yes','Staff cash custody','Give each team member a cash balance and record handoffs. Administrators fund staff balances and set posting permissions.',company.cashCustody) : ''}
      ${(setup ? ui.wizard.features?.includes('contactDirectory') : feature('contactDirectory')) ?
        checkbox('contactsEnabled','yes','Contact directory','Save customers and suppliers for reuse. Turn off to enter a name on each invoice or bill.',company.contactsEnabled !== false) : ''}
    </div></div>`;
}

function addProfileCurrency(profile, code) {
  if (!code || profile.currencies.includes(code)) return;
  if (profile.currencies.length >= 20) throw new Error('A workspace supports up to 20 currencies.');
  profile.currencies.push(code);
}

function readProfile(form, original, includePendingCurrency = false) {
  const row = values(form);
  for (const key of ['name','legalName','businessDetail','country','sector','booksStart','fiscalMonth','timeZone','registration','taxId','contact','phone','address']) {
    if (row[key] !== undefined) original[key] = row[key];
  }
  if (form.querySelector('[name=base]')) {
    original.base = row.base;
    original.currencies = Array.from(new Set([row.base,...original.currencies])).filter(Boolean);
    original.activities = getAll(form,'activity');
    original.modules = getAll(form,'module');
    if (form.elements.cashCustody) original.cashCustody = row.cashCustody === 'yes';
    if (form.elements.contactsEnabled) original.contactsEnabled = row.contactsEnabled === 'yes';
    if (includePendingCurrency) addProfileCurrency(original,row.currencyAdd);
  }
  return original;
}
function renderWizard() {
  const w = ui.wizard;
  const titles = ['Google Sheets','Company details','Currencies & modules','Owner & team'];
  const captions = [
    'Create a private Sheet in the company’s Google account. This one-time connection lets staff use FAST Finance with their own sign-in codes.',
    'Set the business profile and opening date for your books.',
    'Choose your currencies and the workflows your team needs. Administrators can adjust modules in Settings.',
    'Create the owner’s account. You can add teammates now or from Settings after setup.'
  ];
  let body;
  if (w.step === 0) {
    body = `<div class="flow">
      <ol class="setup-list"><li>Open a blank Google Sheet. In the Sheet, select Extensions → Apps Script.</li>
      <li>Confirm <strong>Enable Chrome V8 runtime</strong> in Apps Script Project Settings. Paste the gateway script into Code.gs, add the <strong>Google Sheets API</strong> under Services, and save.</li>
      <li>Run <strong>prepareFastFinance</strong>, approve the Google permissions, then copy the setup key from the execution log.</li>
      <li>Deploy as a <strong>Web app</strong>, execute as <strong>Me</strong>, and set access to <strong>Anyone</strong>. Copy the web app URL.</li></ol>
      <div class="actions">${button('Open blank Sheet','newSheet',{icon:'link'})}${button('Copy gateway script','copyScript',{icon:'book'})}${button('Detailed steps','guide',{kind:'quiet'})}</div>
      ${field('Web app URL',input('endpoint',w.endpoint,{required:true,max:300,placeholder:'https://script.google.com/macros/s/…/exec'}))}
      ${field('One-time setup key',input('setupKey',w.setupKey,{required:true,type:'password',max:64}),{help:'From the Apps Script execution log. Keep it private.'})}</div>`;
  } else if (w.step === 1) {
    body = profileFields(w.company,true);
  } else if (w.step === 2) {
    body = moduleFields(w.company,true);
  } else {
    body = `<div class="flow"><div class="form-grid">
      ${field('Owner’s full name',input('ownerName',w.owner.name,{required:true,max:100}))}
      ${field('Owner’s sign-in email',input('ownerEmail',w.owner.email,{required:true,type:'email',max:160}))}</div>
      <div class="section-head"><div><h3>Team accounts</h3><p class="sub">Up to two active administrators, two supervisors and two finance managers. Each person signs in with their own email code.</p></div>
        ${button('Add teammate','team.add',{icon:'plus',small:true,disabled:w.team.length >= 5})}</div>
      ${w.team.map((row,i) => `<div class="team-row form-grid" data-team-row>
        ${field('Full name',input('memberName',row.name,{required:true,max:100}))}
        ${field('Email',input('memberEmail',row.email,{type:'email',required:true,max:160}))}
        ${field('Role',select('memberRole',Object.entries(FF_ROLE_NAMES),row.role))}
        <div class="actions end">${button('Remove','team.remove',{value:i,small:true,kind:'quiet'})}</div>
        <div class="full">${checkbox('memberProfit','yes','Allow this supervisor to view financial results','Includes transaction amounts and financial reports.',row.seeProfit)}</div>
        </div>`).join('')}</div>`;
  }
  return `<div class="wizard-layout"><aside class="wizard-nav"><h3>Company setup</h3>
    ${titles.map((title,i) => `<div class="step ${i === w.step ? 'current' : i < w.step ? 'done' : ''}" ${i === w.step ? 'aria-current="step"' : ''}><i>${i < w.step ? '✓' : i + 1}</i><span>${title}</span></div>`).join('')}</aside>
    <section class="panel wizard-panel"><h2>${titles[w.step]}</h2><p class="muted">${captions[w.step]}</p>
    <form id="wizard-form">${body}<div data-form-error></div><div class="form-foot">
      ${button(w.step ? 'Back' : 'Cancel','wizard.back',{icon:'back'})}
      <button class="btn primary" type="submit">${w.step === 3 ? 'Create company workspace' : w.step === 0 ? 'Check connection & continue' : 'Continue'}</button></div></form></section></div>`;
}

function attachWizard() {
  const wizardForm = root.querySelector('#wizard-form');
  attachLogoPicker(wizardForm,logo => { ui.wizard.company.logo = logo; });
  for (const row of wizardForm.querySelectorAll('[data-team-row]')) {
    const role = row.querySelector('[name=memberRole]');
    const permission = row.querySelector('[name=memberProfit]').closest('.full');
    const sync = () => permission.classList.toggle('hidden',role.value !== 'supervisor');
    sync();
    role.addEventListener('change',sync);
  }
  formHandler(wizardForm, async form => {
    const w = ui.wizard;
    storeWizard(form,true);
    if (w.step === 0) {
      w.endpoint = endpointValue(w.endpoint);
      if (!/^[a-fA-F0-9]{64}$/.test(w.setupKey)) throw new Error('Enter the one-time setup key from the Apps Script execution log.');
      const result = await api(w.endpoint,'status',{setupKey:w.setupKey});
      if (result.ready) throw new Error('This Sheet already has a company workspace. Choose Sign in.');
      if (result.storage !== 'google-sheets') throw new Error('This URL does not identify a FAST Finance Sheets workspace.');
      w.features = result.features ?? [];
    } else if (w.step === 1) {
      if (!w.company.activities.length && !w.company.modules.length) {
        const defaultActivities = {
          retail:['products','stock'], ecommerce:['products','stock'], manufacturing:['products','stock','manufacture'],
          consulting:['services','jobs'], construction:['services','jobs'], technology:['services'], property:['rentals'],
          education:['services'], health:['services'], hospitality:['services'], agriculture:['products','stock']
        };
        w.company.activities = defaultActivities[w.company.sector] ?? [];
        w.company.modules = ffRecommend(w.company.sector,w.company.activities);
      }
    } else if (w.step === 2) {
      if (!w.company.base) throw new Error('Choose a base currency.');
      if (w.company.currencies.length > 20) throw new Error('Choose up to 20 currencies including the base currency.');
      if (w.company.modules.includes('production') && !w.company.modules.includes('inventory')) throw new Error('Enable Inventory to use Assembly.');
    } else {
      await api(w.endpoint,'initialize',{company:w.company,owner:w.owner,team:w.team,setupKey:w.setupKey});
      ui.login = {endpoint:w.endpoint,email:w.owner.email,message:'Your workspace is ready. Request a sign-in code to open it.'};
      local.set('connection',{endpoint:w.endpoint,email:w.owner.email});
      ui.wizard = null;
      ui.screen = 'login';
      render(true);
      return;
    }
    w.step++;
    render(true);
  });
}

function storeWizard(form, includePendingCurrency = false) {
  if (!form) return;
  const w = ui.wizard;
  const data = values(form);
  if (w.step === 0) {
    w.endpoint = data.endpoint;
    w.setupKey = data.setupKey.trim();
  } else if (w.step === 1 || w.step === 2) {
    readProfile(form,w.company,includePendingCurrency);
  } else {
    w.owner = {name:data.ownerName,email:data.ownerEmail};
    w.team = Array.from(form.querySelectorAll('[data-team-row]')).map(row => ({
      name:row.querySelector('[name=memberName]').value,
      email:row.querySelector('[name=memberEmail]').value,
      role:row.querySelector('[name=memberRole]').value,
      seeProfit:row.querySelector('[name=memberProfit]').checked
    }));
  }
}

function openAppearance() {
  const form = showDialog('Appearance', `<div class="form-grid">
    ${field('Theme',select('theme',[['system','Match Windows'],['light','Light'],['dark','Dark']],ui.pref.theme))}
    ${field('Accent color',select('accent',[['green','Evergreen'],['blue','Harbor blue'],['violet','Iris']],ui.pref.accent))}
    <div class="full">${checkbox('glass','yes','Translucency and blur','Uses the Windows backdrop where supported.',ui.pref.glass)}</div></div>`, {
    submit:'Save appearance',onSubmit:async current => {
      const data = values(current);
      ui.pref = {theme:data.theme,accent:data.accent,glass:data.glass === 'yes'};
      local.set('appearance',ui.pref);
      applyTheme();
    }
  });
  return form;
}

function render(resetScroll = false) {
  const focused = document.activeElement;
  const previous = focused?.dataset?.action;
  const previousValue = focused?.dataset?.value;
  if (ui.snapshot) renderWorkspace();
  else renderStart();
  if (resetScroll) window.scrollTo(0,0);
  if (previous && !dialog.open) {
    [...root.querySelectorAll('[data-action]')].find(node => node.dataset.action === previous &&
      node.dataset.value === previousValue)?.focus({preventScroll:true});
  }
}

async function signOut(keepRemembered) {
  const session = ui.workspace;
  if (!session || session.signingOut) return;
  session.signingOut = true;
  try {
    const {revoked,remembered} = await native('signOut',{
      endpoint:session.endpoint,token:session.token,userId:session.userId,keepRemembered
    });
    if (ui.workspace !== session) return;
    const notice = !revoked ? 'Signed out on this PC. The gateway could not confirm remote sign-out.' :
      remembered ? 'This PC remembers your account. Select Sign in to return.' : '';
    clearSession(notice);
  } finally {
    session.signingOut = false;
  }
}

async function clickAction(action, value, target) {
  if (action === 'dialog.close') closeDialog();
  else if (action === 'appearance') openAppearance();
  else if (action === 'guide' || action === 'newSheet') await native(action);
  else if (action === 'copyScript') {
    const response = await fetch('Gateway.gs?v='+encodeURIComponent(FF_APP_VERSION),{cache:'no-store'});
    if (!response.ok) throw new Error('Could not open the packaged gateway script.');
    await native('copy',await response.text());
    toast('Gateway script copied.');
  } else if (action === 'start.retry') {
    await restoreOnLaunch();
  } else if (action === 'start.login' || action === 'start.welcome') {
    ui.screen = action.split('.')[1];
    resetLogin();
    render(true);
  } else if (action === 'start.recode') {
    resetLogin();
    render();
    root.querySelector('[name=email]')?.focus();
  } else if (action === 'start.resend') {
    if (ui.login.sending || Date.now() < ui.login.retryAt) return;
    await requestLoginCode(ui.login,target.form);
  } else if (action === 'start.setup') {
    ui.wizard = {step:0,endpoint:'',setupKey:'',company:defaultProfile(),owner:{name:'',email:''},team:[]};
    ui.screen = 'setup';
    render(true);
  } else if (action === 'wizard.back' || action.startsWith('team.')) {
    storeWizard(root.querySelector('#wizard-form'));
    if (action === 'wizard.back') {
      if (ui.wizard.step === 0) {
        ui.wizard = null;
        ui.screen = 'welcome';
      } else ui.wizard.step--;
    } else if (action === 'team.add' && ui.wizard.team.length < 5) {
      ui.wizard.team.push({name:'',email:'',role:'finance',seeProfit:false});
    } else if (action === 'team.remove') ui.wizard.team.splice(Number(value),1);
    render();
  } else if (action.startsWith('currency.') || action === 'module.recommend') {
    const form = target.closest('form');
    const profile = form.id === 'wizard-form' ? ui.wizard.company : companyDraft();
    readProfile(form,profile);
    if (action === 'currency.add') {
      addProfileCurrency(profile,form.elements.currencyAdd.value);
    } else if (action === 'currency.remove') {
      profile.currencies = profile.currencies.filter(code => code !== value);
    } else profile.modules = ffRecommend(profile.sector,profile.activities);
    render();
  } else if (action === 'logout') {
    if (ui.workspace?.remembered && feature('rememberAfterSignOut')) {
      showDialog('Sign out',
        '<p>Your session will close. This trusted PC can remember your sign-in for next time.</p>',
        {submit:'Sign out',onSubmit:async()=>signOut(true),
          extra:button('Sign out and forget this PC','logout.forget',{kind:'danger'})});
    } else {
      await signOut(false);
    }
  } else if (action === 'logout.forget') {
    try { await signOut(false); }
    catch (error) { toast(error.message,true); }
  } else if (action === 'refresh') {
    if (await refresh()) toast('Workspace refreshed.');
  } else if (action === 'copyWorkspace') {
    await native('copy',ui.workspace.endpoint);
    toast('Workspace URL copied.');
  } else if (action === 'nav') {
    if (!allowedPages().includes(value)) return;
    ui.page = value;
    if (value !== 'settings') ui.editProfile = null;
    await loadWorkspaceView(true);
  } else if (action === 'settings.tab') {
    ui.settingsTab = value;
    ui.editProfile = null;
    await loadWorkspaceView();
  } else if (action === 'reports.tab') {
    ui.report = value;
    await loadWorkspaceView();
  } else await workflow(action,value,target);
}

document.addEventListener('click', event => {
  const target = event.target.closest('button[data-action]');
  if (!target || target.disabled) return;
  const form = target.closest('form');
  if (form?.dataset.running || form?.dataset.readingLogo) return;
  const {action,value} = target.dataset;
  clickAction(action,value,target).catch(error => toast(error.message,true));
});
addEventListener('load',() => {
  applyTheme();
  restoreOnLaunch();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);
  setInterval(updateResendCountdown,1000);
  setInterval(checkConnection,30000);
  addEventListener('online',checkConnection);
  addEventListener('offline',() => { if (ui.workspace) setConnection('disconnected','This computer is offline.'); });
  setInterval(() => {
    if (ui.workspace && !dialog.open && !document.hidden && !document.querySelector('form[data-running],form[data-reading-logo]') &&
      !root.querySelector('form:focus-within')) refresh({quiet:true});
  },90000);
});
