'use strict';

function desktopWorkspacePlan() {
  const page = ui.page;
  const request = (dataset,params={})=>({dataset,...params});
  const pages = {
    sales:[request('documents',{type:'Invoice'})],purchases:[request('documents',{type:'Bill'})],
    custody:[request('custody.activities')],exchange:[request('exchange.history')],
    bank:[request('reconciliations')],inventory:[request('movements',{recent:true})],production:[request('movements',{recent:true})],
    assets:[request('assets')],payroll:[request('journals',{kind:'Payroll'})],
    review:[request('journalIndex')],settings:ui.settingsTab === 'audit' ? [request('audit')] : []
  };
  if (page === 'ledger') {
    return {pages:[],ledger:filtersFor('ledger')};
  }
  if (page === 'budgets') {
    const month = filtersFor('budgets').month ?? today().slice(0,7);
    return {pages:[request('budgets'),request('journals',{from:month+'-01',through:ffMonthEnd(month)})]};
  }
  if (page === 'reports') {
    const snapshot = ui.snapshot;
    if (ui.report === 'incomeExpenses') {
      const {from,through,project} = filtersFor(reportFilterKey());
      const period = {from,through,project:enabled('projects') ? project : ''};
      const pages = [request('journals',period)];
      const summary = snapshot.custody && feature('incomeExpenseReport') ? {...period,report:'incomeExpenses'} : null;
      if (snapshot.custody && !summary) pages.push(request('custody.activities'));
      return {pages,summary};
    }
    if (!snapshot.seeFinancials) {
      if (!['custody','detail'].includes(ui.report)) ui.report = snapshot.custody ? 'custody' : 'detail';
      const {from,through,project} = filtersFor('reports');
      const pages = [request('journals',{from,through,project})];
      if (ui.report === 'custody') pages.push(request('custody.activities'));
      return {pages};
    }
    const filters = filtersFor('reports');
    const from = filters.from > filters.through ? filters.through : filters.from;
    const summary = {from,through:filters.through,project:['income','detail','custody'].includes(ui.report) && enabled('projects') ? filters.project : ''};
    const pages = [];
    if (ui.report === 'detail') pages.push(request('journals',summary));
    if (ui.report === 'receivables' || ui.report === 'payables') pages.push(request('documents',{type:ui.report === 'receivables' ? 'Invoice' : 'Bill'}));
    if (snapshot.custody && (isAdmin() || ui.report === 'custody')) pages.push(request('custody.activities'));
    return {pages,summary};
  }
  return {pages:pages[page] ?? []};
}

async function workspaceRows(query, snapshot = ui.snapshot, session = ui.workspace) {
  if (!snapshot?.datasets) return null;
  const cache = session.viewCache ?? (session.viewCache = new Map());
  const cacheKey = JSON.stringify(query);
  const cached = cache.get(cacheKey);
  if (cached?.revision === snapshot.revision) return cached.rows;
  const rows = [];
  let offset = 0;
  do {
    const page = await api(session.endpoint,'snapshot.page',{...query,offset,limit:500,revision:snapshot.revision},session.token);
    if (session !== ui.workspace || snapshot !== ui.snapshot) throw new Error('The workspace changed while loading.');
    rows.push(...page.rows);
    offset = page.next;
  } while (offset !== null);
  if (cache.size >= 14) cache.delete(cache.keys().next().value);
  cache.set(cacheKey,{revision:snapshot.revision,rows});
  return rows;
}

async function loadWorkspaceView(resetScroll = false) {
  const snapshot = ui.snapshot;
  const session = ui.workspace;
  if (!snapshot?.datasets) { if (!dialog.open) render(resetScroll); return; }
  const plan = desktopWorkspacePlan();
  const view = {loading:plan.pages.length > 0 || !!plan.summary || !!plan.ledger,summary:null,ledger:null};
  ui.workspaceView = view;
  if (!dialog.open) render(resetScroll);
  try {
    const [rows,summary,ledger] = await Promise.all([
      Promise.all(plan.pages.map(query=>workspaceRows(query,snapshot,session))),
      plan.summary && api(session.endpoint,'report.summary',plan.summary,session.token),
      plan.ledger && api(session.endpoint,'ledger.page',{...plan.ledger,revision:snapshot.revision},session.token)
    ]);
    if (ui.workspaceView !== view || snapshot !== ui.snapshot) return;
    if (summary && summary.revision !== snapshot.revision) throw new Error('The books changed while loading. Refresh and try again.');
    plan.pages.forEach(({dataset},index)=>{
      const [name,child] = dataset.split('.');
      if (child && snapshot[name]) snapshot[name][child] = rows[index];
      else if (!child) snapshot[name] = rows[index];
    });
    view.summary = summary;
    if (ledger) {
      view.ledger = ledger;
      snapshot.journals = ledger.rows;
      snapshot.journalIndex = ledger.index;
    }
  } catch (error) {
    if (ui.workspaceView === view) view.error = error.message;
  } finally {
    if (ui.workspaceView === view && snapshot === ui.snapshot) {
      view.loading=false;
      if (!dialog.open) render(resetScroll);
    }
  }
}
