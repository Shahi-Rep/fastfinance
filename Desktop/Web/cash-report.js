'use strict';

function cashReportAccount(account) {
  const name = account.id === 'bank' && account.name === 'Bank' ? 'Cash in bank' : account.name;
  return account.code + ' · ' + name;
}

function reportCashLabel(label, name, native, currencies) {
  const codes = new Set([...currencies,...native.keys()]);
  const amounts = [...codes].map(code=>money(native.get(code) ?? 0,code));
  return {label,details:[name,amounts.length && 'Held by currency · '+amounts.join(' · ')].filter(Boolean)};
}

function companyCurrencyBalances(accounts, through) {
  const s = ui.snapshot;
  const positions = new Map(accounts.map(account=>[account.id,new Map()]));
  const payments = new Map((s.documents ?? []).flatMap(doc=>(doc.payments ?? []).map(record=>[record.id,{record,currency:doc.currency}])));
  const balances = ui.workspaceView?.summary?.positions ?? ffCashPositions(s.journals,new Set(positions.keys()),s.company.base,payments,through).values();
  for (const row of balances) {
    positions.get(row.account)?.set(row.currency,row.amount);
  }
  return positions;
}

function staffCashEntries({from,through}) {
  const s = ui.snapshot;
  const custody = s.custody;
  if (!custody || !feature('cashReportBreakdown')) return [];
  const canSee = id => isAdmin() || id === s.user.id;
  // Include staff with balances and administrators with recorded custody activity.
  const people = new Map(custody.holders.filter(p=>canSee(p.id) && p.role !== 'admin').map(p=>[p.id,p]));
  const movements = custody.activities.filter(row=>row.date <= through);
  for (const row of movements) {
    for (const [id,name,role] of [[row.from,row.fromName,row.fromRole],[row.to,row.toName,row.toRole]]) {
      if (id && canSee(id) && !people.has(id)) people.set(id,{id,name,role});
    }
  }
  const closing = ffCustodyPositions(movements,through);
  const opening = ffCustodyPositions(movements,utcDays(from,-1));
  const holderBook = (balances, holder) => ffSum([...balances.values()].filter(row=>row.holder === holder).map(row=>row.book));
  return [...people.values()].sort((a,b)=>FF_ROLES.indexOf(a.role)-FF_ROLES.indexOf(b.role) || a.name.localeCompare(b.name)).map(person=>{
    const native = new Map([...closing.values()].filter(row=>row.holder === person.id).map(row=>[row.currency,row.amount]));
    const currencies = s.company.currencies ?? person.balances?.map(row=>row.currency) ?? [s.company.base];
    const role = person.role === 'admin' ? 'Admin' : FF_ROLE_NAMES[person.role] ?? 'Former staff';
    const name = person.role === 'admin' ? person.name+' · Assigned cash' : person.name;
    return {
      label:reportCashLabel('Cash on hand ('+role+')',name,native,currencies),
      opening:holderBook(opening,person.id),closing:holderBook(closing,person.id)
    };
  });
}

function companyCashEntries(result, filters) {
  const s = ui.snapshot;
  const accounts = result.rows.filter(ffIsCash);
  const native = companyCurrencyBalances(accounts.filter(a=>a.kind === 'cash'),filters.through);
  return accounts.flatMap(account=>{
    const closing = account.debit - account.credit;
    const opening = closing - account.periodDebit + account.periodCredit;
    if (account.id === FF_STAFF_CASH && isAdmin() && feature('cashReportBreakdown')) {
      const staff = staffCashEntries(filters);
      // The safes replace their control account only when both balances reconcile.
      if (ffSum(staff.map(row=>row.opening)) === opening && ffSum(staff.map(row=>row.closing)) === closing) {
        return staff;
      }
    }
    const label = native.has(account.id) ? reportCashLabel(cashReportAccount(account),
      '',native.get(account.id),s.company.currencies ?? [s.company.base]) :
      cashReportAccount(account);
    return [{label,opening,closing}];
  });
}

function cashClosingSchedule(entries, company = false) {
  const base = ui.snapshot.company.base;
  const rows = entries.map(row=>[row.label,{number:row.closing,currency:base}]);
  if (company) rows.push(['Total cash and bank',{number:ffSum(entries.map(row=>row.closing)),currency:base}]);
  return {heading:company ? 'Cash and bank balances at period end' : 'Cash in hand at period end',
    headers:['Account / cash holder','Closing book balance ('+base+')'],rows};
}
