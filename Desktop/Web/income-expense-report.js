'use strict';

function financeManagerReceipts(activities, {from,through,project}) {
  const totals = new Map();
  const byId = new Map(activities.map(row=>[row.id,row]));
  for (const row of activities) {
    if (row.date < from || row.date > through || project && row.projectId !== project) continue;
    const original = row.type === 'Reversal' ? byId.get(row.reversalOf) : row;
    if (original?.toRole !== 'finance' || !['Income','Handoff','Allocate'].includes(original.type)) continue;
    const key = original.to+'/'+row.currency;
    const total = totals.get(key) ?? {name:original.toName,currency:row.currency,direct:0,transfers:0};
    const column = original.type === 'Income' ? 'direct' : 'transfers';
    total[column] += row.type === 'Reversal' ? -row.amount : row.amount;
    totals.set(key,total);
  }
  return [...totals.values()].filter(row=>row.direct || row.transfers)
    .sort((a,b)=>a.name.localeCompare(b.name) || a.currency.localeCompare(b.currency));
}

function incomeExpenseReport({from,through,project}) {
  const s = ui.snapshot;
  const currency = s.company.base;
  const amount = number => ({number,currency});
  const accounts = new Map((s.accounts ?? []).map(account=>[account.id,account]));
  const journals = sortDate((s.journals ?? []).filter(journal=>journal.date >= from && journal.date <= through &&
    (!project || journal.projectId === project)));
  const rows = [];
  let expenses = 0;
  for (const journal of journals) {
    for (const line of journal.lines) {
      const account = accounts.get(line.account);
      if (account?.type !== 'Expense') continue;
      const label = account.code + ' · ' + account.name;
      const type = line.account === 'opex' ? journal.operatingExpense : null;
      const accountCell = type ? {label,details:[type.label,type.detail].filter(Boolean)} : label;
      const net = line.debit - line.credit;
      expenses += net;
      const note = [journal.reference,journal.memo || journal.kind].filter(Boolean).join(' · ');
      rows.push([journal.date,accountCell,note,journal.actor,amount(net)]);
    }
  }
  const receipts = ui.workspaceView?.summary?.receipts ??
    financeManagerReceipts(s.custody?.activities ?? [],{from,through,project});
  return {
    heading:'Income & expenses',
    summary:'Cash received by finance managers and posted expenses for the selected dates.',
    scope:s.seeFinancials ? 'Company books' : 'Own entries and cash activity',
    exportName:'fast-finance-income-expenses.csv',
    sections:[
      {heading:'Period summary',headers:['Item','Amount ('+currency+')'],
        rows:[['Total expenses',amount(expenses)]]},
      {heading:'Finance manager cash receipts',headers:['Finance manager','Currency','Direct receipts','Transfers received'],
        rows:receipts.map(({name,currency,direct,transfers})=>[name,currency,{number:direct,currency},{number:transfers,currency}]),
        emptyMessage:'No finance manager cash receipts in this period.'}
    ],
    detailHeading:'Expense details',
    headers:['Date','Expense account','Reference / description','Entered by','Amount ('+currency+')'],
    rows
  };
}

async function exportIncomeExpenseCsv(report) {
  const [summary,receipts] = report.sections;
  const rows = [
    ...summary.rows.map(([label,amount])=>[summary.heading,'',label,'','','',amount.currency,amount]),
    ...receipts.rows.flatMap(([name,currency,direct,transfers])=>[
      [receipts.heading,'',name,'Direct receipts','','',currency,direct],
      [receipts.heading,'',name,'Transfers received','','',currency,transfers]
    ]),
    ...report.rows.map(([date,account,note,actor,amount])=>[
      report.detailHeading,date,account.label ?? account,account.details?.join(' · ') ?? '',note,actor,amount.currency,amount
    ])
  ];
  await exportCsv(report.exportName,['Section','Date','Account or finance manager','Type','Reference / description',
    'Entered by','Currency','Amount'],rows);
}
