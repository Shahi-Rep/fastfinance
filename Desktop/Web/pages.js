'use strict';

const MODULE_PAGES = ['sales','purchases','inventory','production','bank','projects','budgets','assets','payroll'];
const PAGE_LABELS = {
  home:'Dashboard', ledger:'General ledger', reports:'Reports', custody:'Cash in hand', exchange:'Exchange', contacts:'Contacts', review:'Review queue', settings:'Settings',
  sales:'Sales invoices', purchases:'Supplier bills', inventory:'Inventory', production:'Assembly', bank:'Reconciliation',
  projects:'Projects', budgets:'Budgets', assets:'Fixed assets', payroll:'Payroll journals'
};

function allowedPages() {
  const s = ui.snapshot;
  if (!s) return [];
  const pages = ['home'];
  if (feature('currencyExchange')) pages.push('exchange');
  if (s.seeFinancials) {
    pages.push('ledger','reports',...MODULE_PAGES.filter(enabled));
    if (s.company.contactsEnabled !== false) pages.push('contacts');
  } else {
    if (canEnter() || s.journals?.length) {
      pages.push('ledger',...['sales','purchases','payroll'].filter(enabled));
      if (canEnter() && s.company.contactsEnabled !== false && (enabled('sales') || enabled('purchases'))) pages.push('contacts');
    }
    if (s.projectResults) pages.push('projects');
    if (s.custody || canEnter() || s.recentJournals?.length || s.journals?.length) pages.push('reports');
  }
  if (s.custody) pages.push('custody');
  if (ffUserAccess(s.user).reviewEntries) pages.push('review');
  if (s.user.role === 'admin') pages.push('settings');
  return pages;
}

function pageHead(title, actions = '') {
  return `<header class="page-head"><h1>${esc(title)}</h1>${actions ? '<div class="actions">'+actions+'</div>' : ''}</header>`;
}

function pageLabel(key) {
  if (key === 'ledger' && !ui.snapshot.seeFinancials) return 'My entries';
  return PAGE_LABELS[key];
}

function workspaceLoadingPreview(page, heading) {
  const columns = {ledger:'1fr 1fr 2.4fr 1fr 1fr .65fr',review:'1fr 1.2fr 1.6fr 1fr .65fr',
    sales:'1fr 1.8fr 1fr 1fr .9fr',purchases:'1fr 1.8fr 1fr 1fr .9fr',reports:'2fr 1.2fr 1fr',
    custody:'1fr 1.2fr 1.8fr 1fr',exchange:'1fr 1.8fr 1fr 1fr',bank:'1fr 2fr 1fr'}[page] ?? '1.8fr 1.4fr 1fr 1fr';
  const bar = (width, style = '')=>`<span class="preview-bar ${style}" style="--preview-width:${width}%"></span>`;
  const row = (number, style = '')=>`<div class="preview-row ${style}">${columns.split(' ')
    .map((_,index)=>bar(49 + ((number * 13 + index * 15) % 44))).join('')}</div>`;
  const filters = ['ledger','reports','review','bank','budgets','sales','purchases'].includes(page)
    ? `<div class="preview-filters">${bar(100)}${bar(100)}${bar(100)}</div>` : '';
  const cards = ['custody','exchange','reports','budgets'].includes(page)
    ? `<div class="preview-cards">${[1,2,3].map(()=>`<div class="panel preview-card">${bar(57)}${bar(82)}</div>`).join('')}</div>` : '';
  return pageHead(heading,`<div class="preview-actions" aria-hidden="true">${bar(100)}${bar(100)}</div>`) +
    `<div class="screen-reader-only" role="status">Loading ${esc(heading)}…</div>
    <div class="flow workspace-preview" data-loading-preview="${esc(page)}" aria-hidden="true">
      ${cards}<div class="panel preview-table" style="--preview-columns:${columns}">
        <div class="preview-title">${bar(100)}</div>${filters}${row(0,'preview-header')}
        ${Array.from({length:5},(_,index)=>row(index+1)).join('')}
      </div>
    </div>`;
}

const MIN_SIDEBAR = 154;
const MAX_SIDEBAR = 355;
let sidebarWidth = local.get('sidebar-width',0);

function renderWorkspace() {
  const s = ui.snapshot;
  const initials = s.user.name.trim().split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase();
  const nav = (key) => `<button class="nav-link" type="button" data-action="nav" data-value="${key}" ${ui.page === key ? 'aria-current="page"' : ''}>${glyph(({custody:'cash',exchange:'refresh'})[key] ?? key)}${pageLabel(key)}</button>`;
  const allowed = allowedPages();
  const items = list => list.filter(item => allowed.includes(item)).map(nav).join('');
  const modules = items(MODULE_PAGES);
  const names = {home:dashboardPage,ledger:ledgerPage,reports:reportsPage,custody:custodyPage,exchange:currencyExchangePage,contacts:contactsPage,sales:() => documentsPage('Invoice'),
    purchases:() => documentsPage('Bill'),inventory:inventoryPage,production:productionPage,bank:bankPage,projects:projectsPage,
    budgets:budgetsPage,assets:assetsPage,payroll:payrollPage,review:reviewPage,settings:settingsPage};
  const heading = pageLabel(ui.page);
  const view = ui.workspaceView;
  const outlet = view?.loading ? workspaceLoadingPreview(ui.page,heading) :
    view?.error ? pageHead(heading) + alert(view.error,'error') : names[ui.page]();
  const width = Number.isFinite(sidebarWidth) && sidebarWidth >= MIN_SIDEBAR && sidebarWidth <= MAX_SIDEBAR
    ? ' style="--sidebar-width:'+sidebarWidth+'px"' : '';
  root.innerHTML = `<div class="shell"${width}>
    <header class="topbar">${brand()}<span class="workspace-name" title="${esc(s.company.name)}">${esc(s.company.name)}</span>
      <div class="top-spacer"></div>
      <div class="connection-tools"><span data-connection="${ui.connection.kind}" role="status" title="${esc(ui.connection.detail || 'Workspace connection')}">${CONNECTION_LABELS[ui.connection.kind]}</span>
        ${button('Refresh','refresh',{icon:'refresh',kind:'quiet',small:true})}</div>
      <div class="profile"><span aria-hidden="true" class="avatar">${esc(initials)}</span><span class="name"><strong>${esc(s.user.name)}</strong><span class="sub">${FF_ROLE_NAMES[s.user.role]}</span></span></div>
      ${button('Sign out','logout',{kind:'quiet',small:true,icon:'logout'})}
    </header>
    <div class="sidebar-area"><nav id="workspace-sections" class="sidebar" aria-label="Sections">
      <span class="nav-title">Workspace</span>${items(['home','ledger','custody','exchange','reports','contacts','review'])}
      ${modules ? '<span class="nav-title">Operations</span>' + modules : ''}
      <div class="bottom"></div>${items(['settings'])}
      <button class="nav-link" type="button" data-action="appearance">${glyph('theme')}Appearance</button>
      <div data-update-sidebar>${updateCommand(true)}</div>
      ${isAdmin() ? `<button class="nav-link" type="button" data-action="guide">${glyph('help')}Help</button>` : ''}
      <div class="sidebar-credit">
        <span class="sidebar-version">Version ${esc(FF_APP_VERSION)}</span>
        <span>FAST Technologies<sup>©</sup></span>
      </div>
    </nav><div class="sidebar-resizer" role="separator" aria-label="Sidebar width" aria-orientation="vertical"
      aria-controls="workspace-sections" tabindex="0" title="Drag to resize the sidebar"></div></div>
    <section class="main" aria-label="${esc(heading)}"><div class="content">${outlet}</div></section>
    </div>`;
  attachWorkspace();
  attachSidebarResize();
}

function attachSidebarResize() {
  const handle = root.querySelector('.sidebar-resizer');
  const area = handle.parentElement;
  const shell = area.parentElement;
  const maximum = () => Math.max(MIN_SIDEBAR,Math.min(MAX_SIDEBAR,Math.floor(window.innerWidth * .44)));
  const pixels = () => Math.round(area.getBoundingClientRect().width);
  function describe() {
    handle.setAttribute('aria-valuemin',String(MIN_SIDEBAR));
    handle.setAttribute('aria-valuemax',String(maximum()));
    handle.setAttribute('aria-valuenow',String(pixels()));
  }
  function resize(width) {
    sidebarWidth = Math.max(MIN_SIDEBAR, Math.min(maximum(),Math.round(width)));
    shell.style.setProperty('--sidebar-width',sidebarWidth+'px');
    describe();
  }
  let drag = null;
  handle.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button !== 0) return;
    drag = {id:event.pointerId,x:event.clientX,width:pixels()};
    handle.dataset.dragging = 'true';
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove',event=>{
    if (drag?.id === event.pointerId) resize(drag.width + event.clientX - drag.x);
  });
  handle.addEventListener('lostpointercapture',()=>{
    drag = null;
    delete handle.dataset.dragging;
    if (sidebarWidth) local.set('sidebar-width',sidebarWidth);
  });
  handle.addEventListener('keydown',event=>{
    const targets = {ArrowLeft:pixels()-12,ArrowRight:pixels()+12,Home:MIN_SIDEBAR,End:maximum()};
    if (!ffHas(targets,event.key)) return;
    event.preventDefault();
    resize(targets[event.key]);
    local.set('sidebar-width',sidebarWidth);
  });
  handle.addEventListener('focus',describe);
  describe();
}
const DASH_WIDGETS = {kpis:'Key figures',chart:'Income and expenses',bank:'Cash and bank balances',activity:'Latest activity',
  ageing:'Open invoices and bills',review:'Review queue',projects:'Project results',custody:'Cash in hand'};
function dashboardKey() { return 'dashboard:' + ui.workspace.endpoint + ':' + ui.snapshot.user.email; }
function widgetChoices() {
  const s = ui.snapshot;
  const canReview = feature('adminReviewExemption') && ffUserAccess(s.user).reviewEntries;
  if (s.seeFinancials) return ['kpis','chart','bank','activity','ageing','review','custody'].filter(id =>
    (id !== 'custody' || s.custody) &&
    (id !== 'review' || canReview) && (id !== 'ageing' || enabled('sales') || enabled('purchases')));
  const choices = s.custody ? ['custody'] : [];
  if (canEnter() || s.journals?.length) choices.push('activity');
  if (s.projectResults) choices.push('projects');
  if (canReview) choices.push('review');
  return choices;
}

function dashboardPrefs() {
  const saved = local.get(dashboardKey(), {});
  const eligible = widgetChoices();
  const order = [...(saved.order ?? []).filter(id => eligible.includes(id))];
  for (const key of eligible) if (!order.includes(key)) order.push(key);
  return {order,hidden:(saved.hidden ?? []).filter(id => eligible.includes(id)),period:['month','year','quarter'].includes(saved.period) ? saved.period : 'month'};
}

function fiscalStart(through, month) {
  const year = Number(through.slice(0,4)) - (Number(through.slice(5,7)) < month ? 1 : 0);
  return String(year) + '-' + String(month).padStart(2,'0') + '-01';
}
function dateMonthOffset(day, offset) {
  return new Date(Date.UTC(Number(day.slice(0,4)),Number(day.slice(5,7)) - 1 + offset,1)).toISOString().slice(0,10);
}
function dashboardPage() {
  const s = ui.snapshot;
  const preferences = dashboardPrefs();
  const end = today();
  const start = preferences.period === 'year' ? fiscalStart(end,s.company.fiscalMonth) : dateMonthOffset(end,preferences.period === 'quarter' ? -2 : 0);
  const results = s.seeFinancials ? s.dashboard?.totals[preferences.period] ?? ffResults(s.journals,s.accounts,start,end) : {};
  const periodLabel = {month:'This month',quarter:'Last three months',year:'This fiscal year'}[preferences.period];
  const reviewCount = s.reviewCount ?? s.journalIndex.filter(row => row.reviewable && ['Flagged','Unreviewed'].includes(row.review)).length;
  const recent = s.recentJournals ?? s.journals ?? [];
  const card = (title,value,icon,caption,focus = false) => `<article class="kpi ${focus ? 'focus' : ''}"><div class="kpi-title">${title}${glyph(icon)}</div>
    <strong class="${value < 0 ? 'negative' : ''}">${esc(money(value))}</strong><span>${caption}</span></article>`;
  const content = {
    kpis:() => `<div class="kpi-grid">${card('Net profit',results.profit,'profit',periodLabel,true)}${card('Revenue',results.revenue,'income',periodLabel)}
      ${card('Expenses',results.expenses,'expense',periodLabel)}${card('Cash and bank',results.cash,'cash','As of today')}</div>`,
    chart:() => `<div class="panel">${section('Income and expenses','Last six months','<div class="legend"><span><i></i>Revenue</span><span><i></i>Expenses</span></div>')}
      <canvas id="income-chart" role="img" aria-label="Chart of posted monthly revenue and expense"></canvas></div>`,
    bank:() => `<div class="panel">${section('Cash and bank balances','As of ' + humanDate(end),enabled('bank') ? button('Reconcile','nav',{value:'bank',small:true,kind:'quiet'}) : '')}
    ${results.rows.filter(row => ffIsCash(row) && (isAdmin() || row.id !== FF_STAFF_CASH)).map(row => `<div class="list-line"><div><strong>${esc(row.name)}</strong><span class="sub">${esc(row.code)}</span></div><b>${cellMoney(row.debit - row.credit)}</b></div>`).join('')}</div>`,
    custody:() => `<div class="panel">${section('Cash in hand','Balances by currency',
      button('View cash activity','nav',{value:'custody',small:true,kind:'quiet'}))}${custodyBalances(s.custody.holders)}</div>`,
    activity:() => `<div class="panel">${section(s.seeFinancials ? 'Latest activity' : 'My latest entries','',
      button(s.seeFinancials ? 'View ledger' : 'View entries','nav',{value:'ledger',kind:'quiet',small:true}))}
      ${recent.length ? sortDate(recent).slice(0,5).map(j => `<div class="list-line"><div><strong>${esc(j.kind + (j.reference ? ' · '+j.reference : ''))}</strong><span class="sub">${esc(j.memo || j.actor)} · ${humanDate(j.date)}</span></div>
        ${button('Details','journal.details',{value:j.id,small:true})}</div>`).join('') :
        empty(s.seeFinancials ? 'The books are empty' : 'You have no posted entries',
          s.seeFinancials ? 'Begin with opening balances or record activity.' : 'Your postings will appear here.',
          isAdmin() ? button('Opening balances','opening',{small:true}) : '')}</div>`,
    ageing:() => {
      const doc = ['Invoice','Bill'].filter(type => enabled(type === 'Invoice' ? 'sales' : 'purchases'));
      return `<div class="panel">${section('Open invoices and bills','Base-currency carrying balances as of today')}
      ${doc.map(type => {
        const stats = s.dashboard?.aging[type];
        const open = stats ? [] : aged(s.documents,type,end);
        return `<div class="list-line"><div><strong>${type === 'Invoice' ? 'Receivable' : 'Payable'}</strong>
        <span class="sub">${stats?.open ?? open.length} open · ${stats?.overdue ?? open.filter(d => d.due < end).length} overdue</span></div><b>${cellMoney(stats?.balance ?? ffSum(open.map(d => d.balance)))}</b></div>`;
      }).join('')}</div>`;
    },
    projects:() => `<div class="panel">${section('Project results','Assigned projects',button('Open projects','nav',{value:'projects',small:true}))}
      ${projectsTable(s.projectResults)}</div>`,
    review:() => `<div class="panel">${section('Review queue','',button('Open queue','nav',{value:'review',small:true}))}
      <div class="list-line"><strong>Awaiting review or resolution</strong><b>${reviewCount}</b></div></div>`
  };
  const visible = preferences.order.filter(id => !preferences.hidden.includes(id));
  return pageHead('Dashboard',
    (s.seeFinancials ? button(periodLabel,'dashboard.period',{icon:'book'}) : '') +
    (preferences.order.length ? button('Customize','dashboard.custom',{icon:'layout'}) : '') +
    (canEnter() ? button('New entry','entry.menu',{kind:'primary',icon:'plus'}) : '')) +
    (visible.length ? `<div class="dashboard">${visible.map(key => `<div class="widget ${key}">${content[key]()}</div>`).join('')}</div>` :
      (preferences.order.length ? empty('No dashboard widgets','Choose which widgets to display.',button('Customize dashboard','dashboard.custom')) :
        empty('No activity is available','Ask your administrator if you need different workspace access.')));
}

let chartObserver;
function drawChart(canvas) {
  if (!canvas) return;
  const available = canvas.getBoundingClientRect();
  if (!available.width || !available.height) return;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(available.width * ratio);
  canvas.height = Math.round(available.height * ratio);
  const w = canvas.width / ratio;
  const h = canvas.height / ratio;
  const context = canvas.getContext('2d');
  context.scale(ratio,ratio);
  const style = getComputedStyle(document.documentElement);
  const months = Array.from({length:6},(_,i) => dateMonthOffset(today(),i-5));
  const s = ui.snapshot;
  const results = s.dashboard?.monthly ?? ffResults(s.journals,s.accounts,months[0],today()).monthly;
  const rows = months.map(month => results[month.slice(0,7)] ?? {revenue:0,expenses:0});
  if (rows.every(row => row.revenue === 0 && row.expenses === 0)) {
    context.font = '13px "Segoe UI", sans-serif';
    context.fillStyle = style.getPropertyValue('--muted');
    context.fillText('No income or expense for this period.',0,82,w-6);
    return;
  }
  const max = Math.max(1,...rows.flatMap(row => [row.revenue,row.expenses]));
  const min = Math.min(0,...rows.flatMap(row => [row.revenue,row.expenses]));
  const plot = h - 51;
  const y = value => 16 + (max-value)/(max-min)*plot;
  context.font = '11px "Segoe UI", sans-serif';
  const labels = [max,max - (max-min)/2,min].map(n => money(Math.round(n)));
  const padding = Math.min(w/3,Math.max(...labels.map(label => context.measureText(label).width)) + 12);
  const step = (w - padding - 8) / 6;
  const width = Math.min(18,Math.max(5,step/3.5));
  context.textBaseline = 'middle';
  for (const [i,label] of labels.entries()) {
    const yy = 16 + plot*i/(labels.length-1);
    context.fillStyle = style.getPropertyValue('--muted');
    context.fillText(label,0,yy,padding-6);
    context.strokeStyle = style.getPropertyValue('--line');
    context.beginPath(); context.moveTo(padding,yy); context.lineTo(w-5,yy); context.stroke();
  }
  for (const [i,row] of rows.entries()) {
    const x = padding + step*(i + .5);
    const draw = (value,xx,color) => {
      if (!value) return;
      const baseline = y(0);
      const yy = y(value);
      context.fillStyle = color;
      context.beginPath();
      context.roundRect(xx,Math.min(baseline,yy),width,Math.max(1,Math.abs(baseline-yy)),Math.min(4,Math.abs(baseline-yy)/2));
      context.fill();
    };
    draw(row.revenue,x-width-2,style.getPropertyValue('--accent'));
    draw(row.expenses,x+2,'#91a7b1');
    context.textAlign = 'center';
    context.fillStyle = style.getPropertyValue('--muted');
    context.fillText(new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(months[i]+'T00:00:00Z')),x,h-13);
    context.textAlign = 'left';
  }
  canvas.setAttribute('aria-label',months.map((month,i) => month.slice(0,7) + ': revenue ' + money(rows[i].revenue) + ', expenses ' + money(rows[i].expenses)).join(' · '));
}

function accountName(id) {
  const a = ui.snapshot.accounts.find(row => row.id === id);
  return a ? a.code + ' · ' + a.name : '—';
}
function filtersFor(key) {
  const saved = ui.filters[key];
  if (saved) return saved;
  const company = ui.snapshot.company;
  const day = today();
  const month = day.slice(0,7);
  const monthly = key === 'incomeExpenses';
  return (ui.filters[key] = {
    from:key === 'reports' ? fiscalStart(day,company.fiscalMonth) : dateMonthOffset(day,0),
    through:monthly ? ffMonthEnd(month) : day,period:monthly ? 'month' : 'custom',
    periodMonth:month,search:'',project:'',account:'',page:1,status:''
  });
}
const reportFilterKey = () => ui.report === 'incomeExpenses' ? 'incomeExpenses' : 'reports';
function dateFilters(key, options = {}) {
  const state = filtersFor(key);
  const s = ui.snapshot;
  const custom = options.periods ? ' data-custom-date' : '';
  return `<form data-filter="${key}" class="filters">
    ${options.periods ? field('Reporting period',select('period',[['custom','Custom dates'],['month','Monthly'],['quarter','Fiscal quarter'],['year','Fiscal year']],state.period)) +
      '<div data-period-month>' + field('Month in period',input('periodMonth',state.periodMonth,{type:'month',required:true})) + '</div>' : ''}
    <div class="filter-date"${custom}>${options.from === false ? '' : field('From',dateInput('from',state.from))}
      ${field('Through',dateInput('through',state.through))}</div>
    ${options.project && enabled('projects') && s.projects?.length ? field('Project',select('project',[['','All projects'],...s.projects.map(p => [p.id,p.name])],state.project)) : ''}
    ${options.account ? field('Account',select('account',[['','All accounts'],...(s.accounts ?? []).map(a => [a.id,a.code+' · '+a.name])],state.account)) : ''}
    ${options.search ? field('Search',input('search',state.search,{placeholder:'Reference or description'})) : ''}
    <button type="submit" class="btn">Apply</button><div data-form-error></div></form>`;
}
function journalDescription(journal) {
  const expense = journal.operatingExpense;
  return [expense?.label,expense?.detail,journal.memo].filter(Boolean).join(' · ');
}
function filteredJournals() {
  const f = filtersFor('ledger');
  const needle = f.search.trim().toLowerCase();
  return sortDate(ui.snapshot.journals.filter(j => j.date >= f.from && j.date <= f.through &&
    (!f.project || j.projectId === f.project) && (!needle ||
      [j.reference,j.memo,j.kind,j.actor,j.operatingExpense?.label,j.operatingExpense?.detail]
        .some(text => (text ?? '').toLowerCase().includes(needle)))));
}
function ledgerPage() {
  const server = ui.workspaceView?.ledger;
  const rows = server?.rows ?? filteredJournals();
  const total = server?.total ?? rows.length;
  const view = filtersFor('ledger');
  const pageSize = 75;
  const capped = server?.page ?? Math.max(1,Math.min(view.page,Math.ceil(total/pageSize)));
  const part = server ? rows : rows.slice((capped-1)*pageSize,capped*pageSize);
  const statuses = new Map(ui.snapshot.journalIndex.map(j => [j.id,j.review]));
  const paged = total > pageSize ? `<div class="actions end">
    ${button('Previous','ledger.page',{value:capped-1,disabled:capped<=1,small:true})}<span class="sub">Page ${capped} of ${Math.ceil(total/pageSize)}</span>
    ${button('Next','ledger.page',{value:capped+1,disabled:capped*pageSize >= total,small:true})}</div>` : '';
  return pageHead(pageLabel('ledger'),
    button('Chart of accounts','accounts',{icon:'book'}) +(canEnter() ? button('New entry','entry.menu',{icon:'plus',kind:'primary'}) : '')) +
    `<div class="panel flow">${section('Posted entries',total + ' matching records',button('Export CSV','export.ledger',{small:true,icon:'export'}))}
    ${dateFilters('ledger',{project:true,search:true})}${ui.snapshot.company.closedThrough ? alert('Posting is closed through ' + humanDate(ui.snapshot.company.closedThrough) + '.') : ''}
    ${part.length ? table(['Date','Entry','Reference and description','Amount','Review',''],part.map(j => [
      humanDate(j.date),esc(j.kind),'<strong>'+esc(j.reference || '—')+'</strong><span class="help">'+esc(journalDescription(j))+'</span>',
      cellMoney(ffSum(j.lines.map(l => l.debit))) + (j.conversion ?
        '<span class="help">'+esc(exchangeAmounts(j.conversion,!!j.reversalOf).map(amount=>money(amount.number,amount.currency)).join(' → '))+'</span>' :
        j.exchange && j.exchange.currency !== ui.snapshot.company.base ?
          '<span class="help">' + esc(money(ffSum(j.lines.filter(l=>l.debit).map(l=>l.original ?? 0)),j.exchange.currency)) + '</span>' : ''),
      statusTag(statuses.get(j.id) ?? 'Unreviewed'),button('Details','journal.details',{small:true,value:j.id})
    ])) : empty('No postings in this range')}${paged}</div>`;
}

function statusTag(state) {
  const label = ({Reviewed:'Approved',Unreviewed:'Pending review'})[state] ?? state;
  return tag(label, ['Approved','Resolved','Paid','Reconciled'].includes(label) ? 'good' :
    ['Flagged','Overdue'].includes(label) ? 'bad' : ['Pending review','Part-paid','Open'].includes(label) ? 'warn' : '');
}
function aged(documents,type,through) {
  return documents.filter(d => d.type === type && d.date <= through && (!d.voidedDate || d.voidedDate > through))
    .map(doc => {
      const paid = doc.payments.filter(p => p.date <= through && (!p.reversedDate || p.reversedDate > through));
      const balance = doc.totalBase - ffSum(paid.map(p => p.historicalBase));
      const outstanding = doc.total - ffSum(paid.map(p => p.amount));
      const days = Math.max(0, Math.round((Date.parse(through) - Date.parse(doc.due))/86400000));
      return {...doc,balance,outstanding,days,bucket:days === 0 ? 'Current' : days <= 30 ? '1–30 days' : days <= 60 ? '31–60 days' : days <= 90 ? '61–90 days' : 'Over 90 days'};
    }).filter(doc => doc.outstanding > 0);
}
function ledgerReportRows(journals, filters) {
  return sortDate(journals).filter(j => j.date >= filters.from && j.date <= filters.through && (!filters.project || j.projectId === filters.project))
    .flatMap(j => j.lines.filter(l => !filters.account || l.account === filters.account).map(l => ({
      ...l,date:j.date,kind:j.kind,reference:j.reference,memo:journalDescription(j),id:j.id,exchange:j.exchange,conversion:j.conversion
    })));
}
function reportData() {
  const s = ui.snapshot;
  const filters = filtersFor(reportFilterKey());
  const through = filters.through;
  const base = s.company.base;
  const report = ui.report;
  const project = ['income','incomeExpenses','detail','custody'].includes(report) && enabled('projects') ? filters.project : '';
  const projectLabel = (s.projects ?? []).find(p=>p.id===project)?.name ?? '';
  const asOf = ['balance','trial','receivables','payables'].includes(report);
  const periodName = {month:'Monthly',quarter:'Fiscal quarter',year:'Fiscal year'}[filters.period];
  const periodLabel = (periodName ? periodName+' · ' : '') + (asOf ? 'As of '+humanDate(through) : humanDate(filters.from)+' – '+humanDate(through));
  if (report === 'custody') return {...custodyReport({...filters,project}),periodLabel,projectLabel};
  if (report === 'incomeExpenses') return {...incomeExpenseReport({...filters,project}),periodLabel,projectLabel};
  const r = ui.workspaceView?.summary?.result ?? ffResults(s.journals ?? [],s.accounts ?? [],filters.from,through,project);
  const cashEntries = project || !s.seeFinancials ? [] : companyCashEntries(r,filters);
  const cents = value => ({number:value,currency:base});
  const heading = {
    income:'Profit & loss', balance:'Balance sheet', trial:'Trial balance', cash:'Cash movement', detail:'Account activity',
    receivables:'Receivables aging', payables:'Payables aging', tax:'Sales tax activity'
  }[report];
  let headers;
  let rows;
  let summary = '';
  if (report === 'income') {
    headers = ['Account','Classification','Period amount'];
    rows = r.rows.filter(a => ['Revenue','Expense'].includes(a.type)).map(a =>
      [a.code+' · '+a.name,a.type,cents(a.type === 'Revenue' ? a.periodCredit-a.periodDebit : a.periodDebit-a.periodCredit)]);
    rows.push(['Net profit / (loss)','',cents(r.profit)]);
    summary = 'Accrual basis in '+base+' using the amounts recorded at each transaction’s rate, including posted exchange gains and losses.';
  } else if (report === 'balance') {
    headers = ['Account','Classification','Balance'];
    rows = r.rows.filter(a => ['Asset','Liability','Equity'].includes(a.type)).map(a =>
      [ffIsCash(a) ? cashReportAccount(a) : a.code+' · '+a.name,a.type,cents(a.type === 'Asset' ? a.debit-a.credit : a.credit-a.debit)]);
    const totalAssets = ffSum(r.rows.filter(a=>a.type === 'Asset').map(a=>a.debit-a.credit));
    const liabilities = ffSum(r.rows.filter(a=>a.type === 'Liability').map(a=>a.credit-a.debit));
    const equity = ffSum(r.rows.filter(a=>a.type === 'Equity').map(a=>a.credit-a.debit));
    const cumulativeProfit = ffSum(r.rows.filter(a=>['Revenue','Expense'].includes(a.type)).map(a=>a.credit-a.debit));
    rows.push(['Cumulative earnings','Equity',cents(cumulativeProfit)],['Total assets','',cents(totalAssets)],
      ['Total liabilities and equity','',cents(liabilities + equity + cumulativeProfit)]);
    summary = 'Balances as of ' + humanDate(through);
  } else if (report === 'trial') {
    headers = ['Account','Classification','Debit balance','Credit balance'];
    rows = r.rows.map(a=>[ffIsCash(a) ? cashReportAccount(a) : a.code+' · '+a.name,a.type,cents(Math.max(a.debit-a.credit,0)),cents(Math.max(a.credit-a.debit,0))]);
    rows.push(['Total','',cents(ffSum(rows.map(row=>row[2].number))),cents(ffSum(rows.map(row=>row[3].number)))]);
    summary = 'Balances as of ' + humanDate(through);
  } else if (report === 'cash') {
    headers = ['Cash account','Opening balance','Net movement','Closing balance'];
    rows = cashEntries.map(row=>[row.label,cents(row.opening),cents(row.closing-row.opening),cents(row.closing)]);
    rows.push(['All cash and bank accounts',cents(r.cash-r.netCash),cents(r.netCash),cents(r.cash)]);
    summary = 'Change in recorded cash and bank balances during the period';
  } else if (report === 'detail') {
    headers = ['Date','Account','Entry','Reference','Description','Debit','Credit'];
    rows = ledgerReportRows(s.journals ?? [],{...filters,project}).map(l=>[l.date,accountName(l.account),l.kind,l.reference,l.memo,cents(l.debit),cents(l.credit)]);
  } else if (report === 'receivables' || report === 'payables') {
    headers = ['Document','Contact','Due','Age','Open in document currency','Open in base currency'];
    const data = aged(s.documents,report === 'receivables' ? 'Invoice' : 'Bill',through).sort((a,b)=>b.days-a.days);
    rows = data.map(doc=>[doc.number,doc.party.name,doc.due,doc.bucket,{number:doc.outstanding,currency:doc.currency},cents(doc.balance)]);
    for (const bucket of ['Current','1–30 days','31–60 days','61–90 days','Over 90 days']) {
      rows.push(['Subtotal · '+bucket,'','','','',cents(ffSum(data.filter(row=>row.bucket===bucket).map(row=>row.balance)))]);
    }
    rows.push(['Total','','','','',cents(ffSum(data.map(row=>row.balance)))]);
    summary = 'Open balances as of ' + humanDate(through);
  } else {
    headers = ['Tax account','Period debits','Period credits','Balance (debit basis)'];
    rows = r.rows.filter(a => ['taxCredit','taxDue'].includes(a.id)).map(a=>[a.name,cents(a.periodDebit),cents(a.periodCredit),cents(a.debit-a.credit)]);
    summary = 'Ledger activity for recoverable sales tax and sales tax payable';
  }
  const balances = report !== 'cash' && cashEntries.length ? cashClosingSchedule(cashEntries,true) : null;
  return {heading,summary,headers,rows,balances,periodLabel,projectLabel,scope:s.seeFinancials ? 'Company books' : 'Own entries',exportName:'fast-finance-' + report + '.csv'};
}
function reportsPage() {
  const labels = ui.snapshot.seeFinancials
    ? {income:'Profit & loss',incomeExpenses:'Income & expenses',balance:'Balance sheet',trial:'Trial balance',
      cash:'Cash movement',detail:'Account activity'} : {detail:'Account activity',incomeExpenses:'Income & expenses'};
  if (ui.snapshot.seeFinancials && enabled('sales')) labels.receivables = 'Receivables aging';
  if (ui.snapshot.seeFinancials && enabled('purchases')) labels.payables = 'Payables aging';
  if (ui.snapshot.seeFinancials && enabled('tax')) labels.tax = 'Sales tax';
  if (ui.snapshot.custody) labels.custody = 'Cash custody';
  if (!ffHas(labels,ui.report)) ui.report = Object.keys(labels)[0];
  const data = reportData();
  const asOf = ['balance','trial','receivables','payables'].includes(ui.report);
  const view = data.rows.slice(0,450);
  return pageHead('Reports',button('Export CSV','export.report',{icon:'export'})+
    button('Export PDF','export.report.pdf',{kind:'primary',icon:'export'})) +
    `<div class="flow"><div class="tabs">${Object.entries(labels).map(([id,label]) => button(label,'reports.tab',{value:id,current:ui.report===id,small:true})).join('')}</div>
    <div class="panel flow">${section(data.heading,data.summary)}${dateFilters(reportFilterKey(),{periods:true,from:!asOf,
      project:['income','incomeExpenses','detail','custody'].includes(ui.report),account:ui.report === 'detail'})}
    ${reportSections(data).map(group=>`<section class="flow">${section(group.heading,'')}
      ${group.rows.length ? table(group.headers,group.rows.map(row=>row.map(cell=>reportCellMarkup(cell)))) :
        '<p class="muted">'+esc(group.emptyMessage)+'</p>'}</section>`).join('')}
    <section data-report-rows>${data.detailHeading ? section(data.detailHeading,'') : ''}
      ${view.length ? table(data.headers,view.map(row=>row.map(cell=>reportCellMarkup(cell)))) :
        empty('No matching activity','Change the filters to view more entries.')}</section>
    ${data.rows.length > view.length ? alert('Showing the first 450 rows. Exports include the full report.') : ''}</div></div>`;
}

function contactsPage() {
  const s = ui.snapshot;
  return pageHead('Contacts',
    canEnter() ? button('Add contact','contact',{icon:'plus',kind:'primary'}) : '') + `<div class="panel">
    ${s.contacts.length ? table(['Name','Type','Email','Phone','Tax ID',''],[...s.contacts].sort((a,b)=>a.name.localeCompare(b.name)).map(c=>[
      esc(c.name),tag(c.type),esc(c.email || '—'),esc(c.phone || '—'),esc(c.taxId || '—'),canEnter() ? button('Edit','contact',{value:c.id,small:true}) : ''
    ])) : empty('No contacts yet','Add a customer or supplier before creating invoices or bills.')}</div>`;
}
function documentStatus(d) {
  return d.voidedDate ? 'Voided' : d.open === 0 ? 'Paid' : d.due < today() ? 'Overdue' : d.open < d.total ? 'Part-paid' : 'Open';
}
function documentsPage(type) {
  const invoice = type === 'Invoice';
  const items = sortDate(ui.snapshot.documents.filter(d => d.type === type));
  const tab = filtersFor(invoice ? 'sales' : 'purchases');
  const display = tab.status ? items.filter(d => documentStatus(d) === tab.status) : items;
  return pageHead(invoice ? 'Sales invoices' : 'Supplier bills',
    canEnter() ? button(invoice ? 'New invoice' : 'New bill','document',{value:type,kind:'primary',icon:'plus'}) : '') +
    `<div class="panel flow">${section(invoice ? 'Invoices' : 'Bills',display.length+' records')}
    <div class="tabs">${['','Open','Overdue','Part-paid','Paid','Voided'].map(key => button(key || 'All','documents.filter',{value:key,current:tab.status===key,small:true})).join('')}</div>
    ${display.length ? table(['Number','Contact','Date','Due','Total','Outstanding','Status',''],display.map(d=>[
      '<strong>'+esc(d.number)+'</strong>',esc(d.party.name),humanDate(d.date),humanDate(d.due),cellMoney(d.total,d.currency),cellMoney(d.open,d.currency),statusTag(documentStatus(d)),
      button('Details','document.details',{value:d.id,small:true})
    ])) : empty('No documents in this view',canEnter() ? 'Create a document or choose another status.' : 'Choose another status to see recorded documents.')}</div>`;
}
function inventoryPage() {
  const s = ui.snapshot;
  return pageHead('Inventory',
    canEnter() ? button('Add product','product',{kind:'primary',icon:'plus'}) : '') +
    `<div class="flow"><div class="panel">${section('Stock on hand','Inventory value · '+money(ffSum(s.products.map(p=>p.value))))}
      ${s.products.length ? table(['SKU','Product','On hand','Unit','Cost value',''],s.products.map(p=>[
        esc(p.sku),esc(p.name),esc(p.qty),esc(p.unit),cellMoney(p.value),
        canEnter() ? button('Adjust stock','stock.adjust',{value:p.id,small:true}) : ''
      ])) : empty('No stock items','Add items to receive stock on bills or ship it on invoices.')}</div>
      <div class="panel">${section('Recent movements','Stock receipts, shipments and adjustments')}
      ${s.movements.length ? movementsTable(sortDate(s.movements).slice(0,100)) : empty('No stock movements','Movements appear after stock is received, issued or adjusted.')}</div></div>`;
}
function movementsTable(rows) {
  return table(['Date','Product','Movement','Quantity change','Cost change','Note'],rows.map(m=>[
    humanDate(m.date),esc(ui.snapshot.products.find(p=>p.id===m.productId)?.name || '—'),esc(m.reason),
    esc((m.quantity>0?'+':'')+m.quantity),cellMoney(m.value),esc(m.note)
  ]));
}
function productionPage() {
  const rows = sortDate(ui.snapshot.movements.filter(m=>m.reason.startsWith('Assembly')));
  return pageHead('Assembly',
    canEnter() ? button('New build','stock.build',{kind:'primary',icon:'plus'}) : '') +
    `<div class="panel">${section('Build movements','Finished items and their components share an operation record.')}
    ${rows.length ? movementsTable(rows.slice(0,100)) : empty('No builds recorded','Add components and finished products in Inventory, then create a build.')}</div>`;
}
function bankPage() {
  const s = ui.snapshot;
  const results = s.dashboard?.totals.month ?? ffResults(s.journals,s.accounts,s.company.booksStart,today());
  const rows = results.rows.filter(a=>a.kind==='cash');
  return pageHead('Bank reconciliation') +
    `<div class="flow"><div class="panel">${section('Cash and bank accounts','Reconcile previously uncleared ledger entries.')}
    ${table(['Account','Ledger balance','Last statement','Statement balance',''],rows.map(a=>{
      const last = [...s.reconciliations].filter(r=>r.account===a.id).sort((a,b)=>b.through.localeCompare(a.through))[0];
      return [esc(a.code+' · '+a.name),cellMoney(a.debit-a.credit),humanDate(last?.through),last ? cellMoney(last.balance):'—',
        !ffAccountEnabled(a) ? tag('Disabled','warn') : ffCompanyCashAllowed(s.user,s.company,a.id) ? button('Reconcile','reconcile',{value:a.id,small:true}) : ''];
    }))}</div><div class="panel">${section('Statement history','Completed reconciliations')}
    ${s.reconciliations.length ? table(['Statement date','Account','Closing balance','Matched lines','Reference'],[...s.reconciliations].reverse().map(r=>[
      humanDate(r.through),esc(accountName(r.account)),cellMoney(r.balance),esc(r.lines.length),esc(r.reference || '—')
    ])) : empty('No completed reconciliations','Finish a statement reconciliation to record it here.')}</div></div>`;
}
function projectSummaries() {
  const s = ui.snapshot;
  if (!s.seeFinancials) return s.projectResults ?? [];
  if (s.projectRollups) return s.projectRollups;
  return s.projects.map(project => {
    const result = ffResults(s.journals,s.accounts,s.company.booksStart,today(),project.id);
    return {...project,revenue:result.revenue,expenses:result.expenses,profit:result.profit};
  });
}
function projectsTable(projects) {
  return projects.length ? table(['Code','Project','Revenue','Expenses','Net result'],projects.map(p=>[
    esc(p.code),'<strong>'+esc(p.name)+'</strong>'+(p.memo ? '<span class="help">'+esc(p.memo)+'</span>' : ''),
    cellMoney(p.revenue),cellMoney(p.expenses),cellMoney(p.profit)
  ])) : empty('No projects to show','Project results appear once a project is available to your account.');
}
function projectsPage() {
  const s = ui.snapshot;
  const closingDate = s.projectResultsThrough ?? today();
  return pageHead('Projects',
    button('Export CSV','export.projects',{icon:'export'}) +
      button('Export PDF','export.projects.pdf',{icon:'export'}) +
      (s.seeFinancials && canEnter() ? button('New project','project',{kind:'primary',icon:'plus'}) : '')) +
    `<div class="panel">${section('Project results','Since the start of the books through ' + humanDate(closingDate))}
      ${projectsTable(projectSummaries())}</div>`;
}

function budgetsPage() {
  const s = ui.snapshot;
  const f = filtersFor('budgets');
  const month = f.month ?? today().slice(0,7);
  const rows = s.budgets.filter(b=>b.month===month);
  return pageHead('Budgets',canEnter() ? button('Set budget','budget',{kind:'primary',icon:'plus'}) : '') +
    `<div class="panel flow">${section('Expense plan','Actuals follow the journal posting date.')}
    <form class="filters" data-month-filter>${field('Month',input('month',month,{type:'month',required:true}))}<button type="submit" class="btn">Apply</button><div data-form-error></div></form>
    ${rows.length ? table(['Account','Project','Budget','Actual','Remaining',''],rows.map(row=>{
      const r=ffResults(s.journals,s.accounts,month+'-01',ffMonthEnd(month),row.projectId);
      const a=r.rows.find(a=>a.id===row.account);
      const actual=a.periodDebit-a.periodCredit;
      return [esc(accountName(row.account)),esc(s.projects.find(p=>p.id===row.projectId)?.name || 'All activity'),
        cellMoney(row.amount),cellMoney(actual),cellMoney(row.amount-actual),
        canEnter() && ffAccountEnabled(a) ? button('Edit','budget',{value:row.id,small:true}) : ''];
    })) : empty('No plans for this month','Set a budget against an expense account.')}</div>`;
}
function assetsPage() {
  const rows = sortDate(ui.snapshot.assets);
  return pageHead('Fixed assets',
    canEnter() ? button('Acquire asset','asset.buy',{kind:'primary',icon:'plus'}) : '') + `<div class="panel">
    ${rows.length ? table(['Asset','Acquired','Cost','Depreciation','Book value','Status',''],rows.map(a=>[
      esc(a.name),humanDate(a.date),cellMoney(a.cost),cellMoney(a.depreciated),cellMoney(a.disposed?0:a.cost-a.depreciated),
      a.disposed ? tag('Disposed') : tag('Active','good'),canEnter() && !a.disposed ?
        `<div class="actions">${button('Depreciate','asset.depreciate',{value:a.id,small:true,disabled:a.monthsPosted>=a.months})}${button('Dispose','asset.dispose',{value:a.id,small:true})}</div>` : ''
    ])) : empty('No assets','Add an acquisition to start the asset register.')}</div>`;
}
function payrollPage() {
  const rows = sortDate(ui.snapshot.journals.filter(j=>j.kind==='Payroll'));
  return pageHead('Payroll journals',
    canEnter() ? button('Record payroll','payroll',{kind:'primary',icon:'plus'}) : '') +
    `<div class="panel">${rows.length ? table(['Date','Run reference','Gross pay','Net cash','Deductions',''],rows.map(j=>[
      humanDate(j.date),esc(j.reference),cellMoney(j.lines.find(l=>l.account==='payroll').debit),
      cellMoney(ffSum(j.lines.filter(l=>l.account!=='payrollDue').map(l=>l.credit))),
      cellMoney(j.lines.find(l=>l.account==='payrollDue')?.credit ?? 0),button('Details','journal.details',{value:j.id,small:true})
    ])) : empty('No payroll entries','Enter an aggregate payroll run after processing pay.')}</div>`;
}
function reviewPage() {
  if (!feature('adminReviewExemption')) {
    return pageHead('Review queue') + alert('Deploy the updated Apps Script to apply the current review rules.','warn');
  }
  const s = ui.snapshot;
  const f = filtersFor('review');
  const filter = f.status || 'Needs review';
  const data = sortDate(s.journalIndex.filter(j=>j.reviewable &&
    (filter==='All' || (filter==='Needs review' ? ['Unreviewed','Flagged'].includes(j.review) : j.review===filter))));
  const readable = new Set(s.journals?.map(j=>j.id) ?? []);
  return pageHead('Review queue') +
    `<div class="panel flow"><div class="tabs">
      ${['Needs review','All','Reviewed','Flagged','Resolved'].map(key=>button(key==='Reviewed' ? 'Approved' : key,
        'review.filter',{value:key,current:key===filter,small:true})).join('')}</div>
      ${data.length ? table(['Date','Type','Entered by','Status',''],data.map(j=>[
      humanDate(j.date),esc(j.kind)+(j.editedAt ? '<span class="help">Edited '+esc(humanDate(j.editedAt))+'</span>' : ''),esc(j.actor),statusTag(j.review),`<div class="actions">
          ${j.review !== 'Unreviewed' && (j.readable || readable.has(j.id)) ? button('Details','journal.details',{value:j.id,small:true}) : ''}
          ${button('Review','journal.review',{value:j.id,small:true})}</div>`
      ])) : empty('No records in this view','Choose another review status to see more entries.')}</div>`;
}

function settingsPage() {
  const s = ui.snapshot;
  const labels = {company:'Company',users:'Users',rates:'Exchange rates',periods:'Periods',storage:'Storage',audit:'Audit log'};
  const tab = ui.settingsTab;
  let panel;
  if (tab === 'company') {
    const profile = ui.editProfile ?? structuredClone(s.company);
    panel = `<form id="company-settings" class="flow">${section('Company profile','Used by your workspace, reports and printed invoices.')}
      ${feature('companyLogo') ? '' : alert('Deploy the updated Apps Script to use company logos and staff cash custody.','warn')}
      ${profileFields(profile)}
      <hr style="width:100%;border:0;border-top:1px solid var(--line)">
      ${moduleFields(profile)}
      <div data-form-error></div><div class="actions end"><button type="submit" class="btn primary">Save company settings</button></div></form>`;
  } else if (tab === 'users') {
    const counts = FF_ROLES.map(role => s.users.filter(u=>u.active && u.role===role).length);
    panel = section('Users and roles','Team members sign in with their own email and a one-time code.',
      button('Add user','user.create',{kind:'primary',icon:'plus'}) + button('Copy workspace URL','copyWorkspace',{icon:'copy'}) +
      button('Copy gateway script','copyScript',{icon:'book'})) +
      `<div class="flow">${s.userAccountManagement ? '' : alert('Update your Apps Script deployment to edit email addresses or delete user accounts.', 'warn')}
      <div class="actions">${FF_ROLES.map((role,i)=>tag(FF_ROLE_NAMES[role]+' · '+counts[i]+' of 2 active')).join('')}</div>
      ${table(['Name','Email','Role','Sign-in','Financial access','Posting',''],s.users.map(u=>{
        const access = ffUserAccess(u);
        return [esc(u.name),esc(u.email),esc(FF_ROLE_NAMES[u.role]),u.active?tag('Active','good'):tag('Disabled'),
          {company:'Company books',own:'Own entries',projects:'Selected projects'}[access.visibility],
          access.postEntries ? 'Allowed' : 'Off',button('Manage','user.update',{value:u.id,small:true})];
      }))}</div>`;
  } else if (tab === 'rates') {
    panel = section('Exchange rates','Enter how much of the second currency equals 1 ' + s.company.base + '.',
      button('Add rate','rate',{kind:'primary',icon:'plus',disabled:s.company.currencies.length<2})) +
      (s.rates.length ? table(['Currency','Effective date','1 '+s.company.base+' equals'],sortDate(s.rates).map(r=>[
        esc(r.currency),humanDate(r.date),esc(formatPostedRate(r)+' '+r.currency)
      ])) : empty('No foreign exchange rates','Enable a second currency in Company settings to record a rate.'));
  } else if (tab === 'periods') {
    panel = section('Accounting periods','Closing a month locks new postings through its last day.',button('Close through month','period',{kind:'primary'}) +
      (s.company.closedThrough ? button('Reopen periods','period.reopen') : '')) +
      alert(s.company.closedThrough ? 'Books closed through ' + humanDate(s.company.closedThrough) + '.' : 'All months in the books are open.');
  } else if (tab === 'storage') {
    panel = section('Storage','Verify the accounting history, save a checkpoint, or create a private workbook copy.') +
      '<div class="actions">'+button('Verify ledger','storage.verify',{icon:'review'})+
      button('Save checkpoint','storage.checkpoint',{icon:'book'})+button('Create backup or archive','storage.archive',{icon:'export'})+'</div>'+
      '<p class="help">A fiscal-year archive requires that year to be closed. Backups and archives appear in the workspace owner’s Google Drive.</p>';
  } else {
    panel = section('Audit log','Most recent 500 committed operations.',button('Export audit CSV','export.audit',{icon:'export'})) +
      table(['Time (UTC)','Action','User','Operation ID','Detail'],s.audit.map(row=>[esc(row.stamp.replace('T',' ').slice(0,19)),esc(row.action),esc(row.actor),esc(row.id),esc(row.detail)]));
  }
  return pageHead('Settings') +
    `<div class="flow"><div class="tabs">${Object.entries(labels).map(([key,label])=>button(label,'settings.tab',{value:key,current:tab===key})).join('')}</div>
    <div class="panel">${panel}</div></div>`;
}

function attachWorkspace() {
  chartObserver?.disconnect();
  const chart = root.querySelector('#income-chart');
  if (chart) {
    chartObserver = new ResizeObserver(() => drawChart(chart));
    chartObserver.observe(chart);
  }
  for (const form of root.querySelectorAll('[data-filter]')) {
    const period = form.elements.period;
    if (period) {
      const sync = () => {
        const presets = period.value !== 'custom';
        const dates = form.querySelector('[data-custom-date]');
        dates.hidden = presets;
        for (const input of dates.querySelectorAll('input')) input.disabled = presets;
        form.querySelector('[data-period-month]').hidden = !presets;
        form.elements.periodMonth.disabled = !presets;
      };
      period.addEventListener('change',sync);
      sync();
    }
    formHandler(form,async current => {
      const data = values(current);
      const filter = filtersFor(form.dataset.filter);
      if (data.period && data.period !== 'custom') Object.assign(data,reportDates(data.period,data.periodMonth,ui.snapshot.company));
      if (data.from && data.from > data.through) throw new Error('Choose an end date on or after the start date.');
      Object.assign(filter,data,{page:1});
      await loadWorkspaceView();
    });
  }
  formHandler(root.querySelector('[data-month-filter]'),async form=>{
    filtersFor('budgets').month=values(form).month;
    await loadWorkspaceView();
  });
  const companyForm = root.querySelector('#company-settings');
  attachLogoPicker(companyForm,logo => { companyDraft().logo = logo; });
  formHandler(companyForm,async form=>{
    const profile = readProfile(form,companyDraft(),true);
    await write('company.save',profile);
    ui.editProfile=null;
    render();
    toast('Company settings saved.');
  });
}
