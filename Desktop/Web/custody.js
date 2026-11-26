'use strict';

const CUSTODY_LABELS = {Handoff:'Staff transfer',Allocate:'Company allocation',Return:'Return to company',
  Income:'Cash income',Expense:'Cash expense',Reversal:'Reversal',Exchange:'Currency exchange','Exchange reversal':'Exchange reversal'};

function custodyBalances(holders) {
  if (!holders.length) return '<p class="muted">No staff cash balances to show.</p>';
  return holders.map(holder=>`<div class="list-line custody-holder">
    <div><strong>${esc(holder.name)}${holder.id === ui.snapshot.user.id ? ' (you)' : ''}</strong>
      <span class="sub">${esc(FF_ROLE_NAMES[holder.role])}${holder.active ? '' : ' · Inactive'}</span></div>
    <div class="custody-amounts">${holder.balances.map(row=>'<b>'+cellMoney(row.amount,row.currency)+'</b>').join('')}</div></div>`).join('');
}

function custodyPage() {
  const {custody} = ui.snapshot;
  let actions = '';
  if (canPostStaffCash() && canEnter()) {
    if (custody.recipients.length) actions += button('Transfer to staff','custody.move',{value:'Handoff',icon:'bank',kind:'primary'});
    if (isAdmin() && cashAccounts().length) {
      actions += button('Allocate from company','custody.move',{value:'Allocate',icon:'plus'});
      actions += button('Return to company','custody.move',{value:'Return',disabled:!custody.holders.some(p=>p.balances.some(b=>b.amount))});
    }
  }
  const rows = sortDate(custody.activities);
  return pageHead('Cash in hand',actions) + '<div class="flow">' +
    (!custody.enabled ? alert('Staff cash custody is disabled. You can still view recorded activity.') : '') +
    (custody.enabled && !canPostStaffCash() ? alert('The staff cash account is disabled in Chart of accounts. Balances and activity remain visible.') : '') +
    `<section class="panel">${section('Cash balances','As of ' + humanDate(today()))}${custodyBalances(custody.holders)}</section>
    <section class="panel">${section('Cash activity',isAdmin() ? 'All staff cash movements' : 'Movements involving your account',
      button('Open report','reports.custody',{small:true,icon:'reports'}))}
      ${rows.length ? table(['Date','Activity','From','To','Amount','Reference',''],rows.map(row=>[
        humanDate(row.date),'<strong>'+esc(CUSTODY_LABELS[row.type])+'</strong><span class="help">'+esc(row.actor)+'</span>',esc(row.fromName),esc(row.toName),
        cellMoney(row.amount,row.currency) + (row.receivedCurrency ?
          '<span class="help">Received '+esc(money(row.receivedAmount,row.receivedCurrency))+'</span>' : ''),
        '<strong>'+esc(row.reference || '—')+'</strong><span class="help">'+esc(row.memo)+'</span>',
        row.canReverse ? button('Reverse','custody.reverse',{value:row.id,small:true}) : row.reversedBy ? tag('Reversed') : ''
      ])) : '<p class="muted">No staff cash movements have been recorded.</p>'}</section></div>`;
}

function custodyMove(type) {
  const {custody} = ui.snapshot;
  const transfer = type === 'Handoff';
  const returning = type === 'Return';
  const people = transfer ? custody.recipients : custody.holders.filter(person=>returning
    ? person.balances.some(row=>row.amount > 0) : person.active);
  modalPost({Handoff:'Transfer to staff',Allocate:'Allocate from company',Return:'Return to company'}[type],
    grid(postingDate() + entryCurrencyField() +
      field(returning ? 'Cash holder' : 'Recipient',select('person',[['','Select staff member'],
        ...people.map(p=>[p.id,p.name+' · '+FF_ROLE_NAMES[p.role]])],'','required')) +
      (transfer ? '' : cashField('cash',returning ? 'Company account receiving cash' : 'Source company account')) +
      field('Amount · '+baseCode(),amountInput('amount')).replace('<span>','<span data-entry-amount>') +
      reference(true) + projectField() + (transfer ? '' : entryRateNotice()) + description()),
    {action:'custody.move',submit:returning ? 'Record return' : transfer ? 'Record transfer' : 'Allocate cash',
      subtitle:transfer ? 'The recipient’s balance updates as soon as the sender records the transfer.' : '',
      read:form=>({currency:baseCode(),...values(form),type})});
  describeEntryCurrency(dialog.querySelector('form'));
}

function custodyReverse(id) {
  const row = ui.snapshot.custody.activities.find(item=>item.id===id && item.canReverse);
  if (!row) return;
  modalPost('Reverse cash movement',grid(postingDate() + description('Reason for reversal',true)),{
    action:'custody.reverse',submit:'Post reversal',danger:true,
    subtitle:CUSTODY_LABELS[row.type] + ' · ' + money(row.amount,row.currency) + ' · ' + humanDate(row.date),
    read:form=>({id,...values(form)})
  });
}

function custodyReport(filters) {
  const s = ui.snapshot;
  const all = s.custody.activities;
  const projects = new Map((s.projects ?? []).map(p=>[p.id,p.code+' · '+p.name]));
  const matches = row => row.date >= filters.from && row.date <= filters.through && (!filters.project || filters.project === row.projectId);
  const activity = all.filter(matches).map(row=>({
    date:row.date, stamp:row.stamp,
    cells:[row.date,CUSTODY_LABELS[row.type],row.fromName,row.toName,projects.get(row.projectId) ?? '',
      [row.reference,row.memo,row.receivedCurrency && 'Received '+money(row.receivedAmount,row.receivedCurrency)].filter(Boolean).join(' · '),
      {number:row.amount,currency:row.currency}]
  }));
  if (!s.seeFinancials) {
    const custodyIds = new Set(all.map(row=>row.id));
    for (const journal of (s.journals ?? []).filter(matches)) {
      if (custodyIds.has(journal.id)) continue;
      activity.push({date:journal.date,stamp:journal.stamp,
        cells:[journal.date,journal.kind,'','',projects.get(journal.projectId) ?? '',
          [journal.reference,journal.memo].filter(Boolean).join(' · '),
          {number:ffSum(journal.lines.map(line=>line.debit)),currency:s.company.base}]});
    }
  }
  let balances;
  if (!filters.project) {
    if (isAdmin()) {
      const result = ui.workspaceView?.summary?.result ?? ffResults(s.journals,s.accounts,filters.from,filters.through);
      balances = cashClosingSchedule(companyCashEntries(result,filters),true);
    } else if (feature('cashReportBreakdown')) {
      balances = cashClosingSchedule(staffCashEntries(filters));
    } else {
      const rows = [...ffCustodyPositions(all,filters.through).values()].filter(row=>row.holder === s.user.id);
      balances = {heading:'Cash in hand at period end',headers:['Cash holder','Currency','Closing cash'],
        rows:rows.map(row=>[s.user.name,row.currency,{number:row.amount,currency:row.currency}])};
    }
  }
  return {
    heading:'Cash custody',summary:isAdmin() ? 'Staff cash movements and balances by currency.' : 'Your cash movements and recorded activity.',
    scope:isAdmin() ? 'All staff cash' : 'Your cash and activity',
    headers:['Date','Activity','From','To','Project','Reference / Description','Amount'],
    rows:sortDate(activity).map(row=>row.cells),
    balances,
    exportName:'fast-finance-cash-custody.csv'
  };
}
