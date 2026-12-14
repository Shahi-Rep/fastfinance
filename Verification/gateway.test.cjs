const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { createGateway, COMPANY, OWNER, BUSINESS_DAY: day } = require('./gateway-fixture.cjs');

const root = join(__dirname, '..');
const gatewayPath = join(root, 'Desktop/Web/Gateway.gs');
const operationId = () => randomUUID().replaceAll('-', '');
const range = { from: COMPANY.booksStart, through: day };

function signedIn(gateway, email) {
  const { token, snapshot } = gateway.signIn(email);
  return {
    token, snapshot,
    post: (action, data) => gateway.success(action, data, { token, requestId: operationId() }),
    read: (action, data) => gateway.success(action, data, { token }),
    request: (action, data) => gateway.request(action, data, { token, requestId: operationId() }),
  };
}

function workspace(company = {}, team = []) {
  const gateway = createGateway();
  gateway.initialize(company, team);
  return { gateway, admin: signedIn(gateway) };
}

function cash(type, amount, data = {}) {
  return {
    type, amount, date: day, cash: 'bank', currency: 'USD',
    other: type === 'Income' ? 'services' : 'opex',
    ...(type === 'Expense' ? { expenseType: 'office-supplies' } : {}), ...data,
  };
}

test('Unmodified assets match the original installer', () => {
  const { files } = require('./original-installer-inventory.json');
  const remap = {
    'FAST Finance Green.ico': 'Desktop/FAST Finance Green.ico',
    'Getting Started.html': 'Docs/Getting Started.html',
    '$PLUGINSDIR/MicrosoftEdgeWebview2Setup.exe': 'Installer/MicrosoftEdgeWebview2Setup.exe',
  };
  const updated = new Set(['Getting Started.html', 'Web/Gateway.gs', 'Web/app.js', 'Web/custody.js', 'Web/exchange.js', 'Web/index.html', 'Web/model.js',
    'Web/pages.js', 'Web/report-export.js', 'Web/styles.css', 'Web/version.js', 'Web/workflows.js', 'Web/workspace-data.js']);
  const originals = files.filter(file => (file.path.startsWith('Web/') || file.path in remap) && !updated.has(file.path));
  assert.ok(originals.length > 40);
  for (const file of originals) {
    const target = remap[file.path] ?? 'Desktop/' + file.path;
    const bytes = fs.readFileSync(join(root, target));
    assert.equal(bytes.length, file.size, target);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256, target);
  }
});

test('The public gateway identifies its release and protocol and rejects an earlier client protocol', () => {
  const gateway = createGateway();
  assert.deepEqual(gateway.get(), { ok: true, service: 'FAST Finance', version: 2, release: '2.5.6' });
  const reply = gateway.request('status', {}, { version: 1 });
  assert.equal(reply.ok, false);
  assert.match(reply.error, /Update the Windows app and Apps Script gateway together/);
});

test('Workspace preparation can be retried after the first saved gzip checkpoint', () => {
  const gateway = createGateway();
  const first = gateway.prepare();
  assert.equal(gateway.success('status', { setupKey: first }).ready, false);
  const stateTab = gateway.sheet.tabNamed('FAST Finance State');
  assert.equal(stateTab.properties.hidden, true);
  const saved = stateTab.rows[1][2];
  const second = gateway.prepare();
  assert.notEqual(second, first);
  assert.equal(stateTab.rows[1][2], saved);
  const data = { company: COMPANY, owner: OWNER, team: [] };
  assert.equal(gateway.request('initialize', { ...data, setupKey: first }).ok, false);
  assert.equal(gateway.success('initialize', { ...data, setupKey: second }).ready, true);
  const status = gateway.success('status');
  assert.equal(status.ready, true);
  assert.equal(status.release, '2.5.6');
  assert.ok(status.features.includes('transactionExchangeRate'));
  const admin = signedIn(gateway);
  assert.ok(gateway.restoredTypes.length >= 3);
  assert.ok(gateway.restoredTypes.every(type => type === 'application/x-gzip'));
  assert.deepEqual(admin.read('storage.verify'), { events: 1, checkpoint: 0 });
  assert.deepEqual(admin.post('storage.checkpoint', {}), { events: 1, checkpoint: 1 });
  assert.deepEqual(admin.read('storage.verify'), { events: 1, checkpoint: 1 });
});

test('Legacy event rows migrate into signed storage without changing their accounting', () => {
  const original = workspace();
  original.admin.post('cash.post', cash('Income', '100'));
  original.admin.post('cash.post', cash('Expense', '17.25'));
  const events = original.gateway.sheet.tabNamed('FAST Finance Events').rows.slice(1).map(row => {
    const legacy = row.slice();
    const changes = JSON.parse(row[5]).changes;
    for (const change of changes) {
      if (change.table === 'journals') delete change.record.operatingExpense;
    }
    legacy[5] = JSON.stringify(changes);
    return legacy;
  });

  const restored = createGateway();
  restored.prepare();
  restored.sheet.tabNamed('FAST Finance Events').rows.push(...events);
  assert.equal(restored.success('status').ready, true);
  const admin = signedIn(restored);
  assert.ok(admin.snapshot.journals.every(journal => !journal.operatingExpense));
  assert.deepEqual(admin.read('storage.verify'), { events: 3, checkpoint: 3 });
  const before = original.admin.read('report.summary', range);
  const after = admin.read('report.summary', range);
  assert.deepEqual(after, before);
});

test('Sign-in code cooldown, remembered access and sign-out follow the recovered gateway', () => {
  const gateway = createGateway();
  gateway.initialize();
  const access = gateway.signIn(OWNER.email, true);
  assert.ok(access.remembered?.credential);
  assert.equal(gateway.mail.length, 1);
  assert.equal(gateway.success('login.request', { email: OWNER.email }).outcome, 'cooldown');
  const rememberCredential = access.remembered.credential;
  assert.equal(gateway.success('logout', { keepRemembered: true, rememberCredential }, access).remembered, true);
  assert.equal(gateway.request('connection', {}, { token: access.token }).signInRequired, true);
  const resumed = gateway.success('login.resume', { rememberCredential, compact: true });
  assert.equal(resumed.snapshot.user.email, OWNER.email);
  assert.equal(gateway.mail.length, 1);
  gateway.success('logout', { rememberCredential }, { token: resumed.token });
  assert.equal(gateway.request('login.resume', { rememberCredential }).signInRequired, true);
});

test('Currency conversion, bank holdings and journal totals retain their minor-unit values', () => {
  const { admin } = workspace();
  admin.post('rate.add', { date: day, currency: 'AFN', perBase: '65' });
  admin.post('cash.post', cash('Income', '100.00'));
  admin.post('currency.exchange', { date: day, account: 'bank', fromCurrency: 'USD', toCurrency: 'AFN', amount: '10.00' });
  admin.post('cash.post', cash('Expense', '65.00', { currency: 'AFN' }));
  const { result, positions } = admin.read('report.summary', range);
  assert.equal(result.revenue, 10000);
  assert.equal(result.expenses, 100);
  assert.equal(result.profit, 9900);
  assert.equal(result.cash, 9900);
  assert.equal(positions.find(position => position.currency === 'USD').amount, 9000);
  assert.equal(positions.find(position => position.currency === 'AFN').amount, 58500);
  for (const journal of admin.read('snapshot').journals) {
    const debit = journal.lines.reduce((total, line) => total + line.debit, 0);
    const credit = journal.lines.reduce((total, line) => total + line.credit, 0);
    assert.equal(debit, credit, journal.kind);
  }
});

test('A later exchange rate does not change profit and loss for posted transactions', () => {
  const { admin } = workspace();
  const date = '2026-11-23';
  admin.post('rate.add', { date, currency: 'AFN', perBase: '65' });
  admin.post('cash.post', cash('Income', '6500', { date, currency: 'AFN' }));
  admin.post('cash.post', cash('Expense', '1300', { date, currency: 'AFN' }));
  const before = admin.read('report.summary', range).result;
  admin.post('rate.add', { date: day, currency: 'AFN', perBase: '80' });
  const after = admin.read('report.summary', range).result;
  assert.equal(after.revenue, 10000);
  assert.equal(after.expenses, 2000);
  assert.equal(after.profit, 8000);
  assert.deepEqual(after, before);
});

test('A transaction exchange rate uses exact amounts, is reversible, and stays out of dated rates', () => {
  const { admin } = workspace();
  admin.post('cash.post', cash('Income', '100'));
  const purchase = { date: day, account: 'bank', fromCurrency: 'USD', toCurrency: 'AFN', amount: '20.00' };
  assert.match(admin.request('currency.exchange', purchase).error, /Add a dated AFN/);
  for (const transactionRate of ['0', '-1', '65.123456789', '100000']) {
    assert.equal(admin.request('currency.exchange', { ...purchase, transactionRate }).ok, false);
  }
  const bought = admin.post('currency.exchange', { ...purchase, transactionRate: '65.5' }).id;
  let summary = admin.read('report.summary', range);
  assert.equal(summary.result.cash, 10000);
  assert.equal(summary.positions.find(row => row.currency === 'AFN').amount, 131000);
  const trade = admin.read('snapshot').journals.find(row => row.id === bought).conversion;
  assert.equal(trade.transactionRate, 6550000000);
  assert.equal(trade.toBook, 2000);

  const sold = admin.post('currency.exchange', {
    ...purchase, fromCurrency: 'AFN', toCurrency: 'USD', amount: '1310', transactionRate: '0.02',
  }).id;
  summary = admin.read('report.summary', range);
  assert.equal(summary.result.cash, 10620);
  assert.equal(summary.positions.find(row => row.currency === 'AFN').amount, 0);
  assert.equal(admin.read('snapshot').rates.length, 0);
  admin.post('currency.reverse', { date: day, id: sold, memo: 'Undo test exchange' });
  summary = admin.read('report.summary', range);
  assert.equal(summary.result.cash, 10000);
  assert.equal(summary.positions.find(row => row.currency === 'AFN').amount, 131000);
});

test('Operating expense payments require a valid sector-specific type and retain it in the ledger', () => {
  const { gateway, admin } = workspace({ sector: 'consulting' });
  const available = admin.snapshot.operatingExpenseTypes.map(({ id }) => id);
  assert.ok(admin.snapshot.features.includes('operatingExpenseTypes'));
  for (const id of ['phone-communications', 'food-refreshments', 'internet', 'consultants']) {
    assert.ok(available.includes(id), id);
  }
  assert.ok(!available.includes('fleet'));
  assert.ok(!available.includes('equipment-rental'));
  admin.post('cash.post', cash('Income', '100'));
  for (const expenseType of [undefined, 'fleet', 'invented']) {
    const reply = admin.request('cash.post', cash('Expense', '10', { expenseType }));
    assert.equal(reply.ok, false);
    assert.match(reply.error, /Choose an operating expense type/);
  }
  const incomplete = admin.request('cash.post', cash('Expense', '10', { expenseType: 'other', expenseTypeDetail: '  ' }));
  assert.match(incomplete.error, /Specific operating expense type/);
  assert.deepEqual(admin.read('storage.verify'), { events: 2, checkpoint: 0 });

  const internet = admin.post('cash.post', cash('Expense', '12.50', { expenseType: 'internet', memo: 'November bill' })).id;
  const other = admin.post('cash.post', cash('Expense', '7.50', {
    expenseType: 'other', expenseTypeDetail: '  Document translation  ',
  })).id;
  const offset = admin.post('cash.post', cash('Expense', '3', { other: 'cogs', expenseType: undefined })).id;
  const snapshot = admin.read('snapshot');
  const journal = id => snapshot.journals.find(row => row.id === id);
  assert.deepEqual(journal(internet).operatingExpense, { id: 'internet', label: 'Internet and connectivity' });
  assert.equal(journal(internet).memo, 'November bill');
  assert.equal(journal(other).operatingExpense.detail, 'Document translation');
  assert.equal(journal(offset).operatingExpense, undefined);
  assert.ok(gateway.sheet.tabNamed('FAST Finance Journal').rows.some(row =>
    row[0] === internet && row[10] === 'Internet and connectivity · November bill'));
  assert.equal(admin.read('ledger.page', { revision: snapshot.revision, search: 'Document translation' }).rows[0].id, other);
  assert.equal(admin.read('report.summary', range).result.expenses, 2300);

  admin.post('journal.reverse', { id: internet, date: day, memo: 'Reversed test expense' });
  admin.post('company.save', { ...snapshot.company, sector: 'logistics' });
  admin.post('storage.checkpoint', {});
  const after = admin.read('snapshot');
  assert.ok(after.operatingExpenseTypes.some(type => type.id === 'fleet'));
  assert.ok(!after.operatingExpenseTypes.some(type => type.id === 'consultants'));
  assert.deepEqual(after.journals.find(row => row.reversalOf === internet).operatingExpense, journal(internet).operatingExpense);
  assert.equal(admin.read('report.summary', range).result.expenses, 1050);
});

test('An order can be retried with the same ID and is posted once', () => {
  const { gateway, admin } = workspace();
  const options = { token: admin.token, requestId: operationId() };
  const entry = cash('Income', '125');
  gateway.success('cash.post', entry, options);
  assert.equal(gateway.success('cash.post', entry, options).repeated, true);
  assert.equal(gateway.request('cash.post', cash('Income', '126'), options).ok, false);
  assert.deepEqual(admin.read('storage.verify'), { events: 2, checkpoint: 0 });
  assert.equal(admin.read('report.summary', range).result.revenue, 12500);
});

test('Default bank accounts, consultation income options, and zero-balance deactivation are kept', () => {
  const { admin } = workspace();
  assert.deepEqual(admin.snapshot.accounts.filter(account => account.kind === 'cash').map(account => account.id), ['bank']);
  assert.equal(admin.request('cash.post', cash('Income', '1', { other: 'sales' })).ok, false);
  admin.post('cash.post', cash('Income', '30'));
  const bank = admin.snapshot.accounts.find(account => account.id === 'bank');
  assert.equal(admin.request('account.update', { id: bank.id, version: bank.version ?? '', name: 'Bank', active: false }).ok, false);
  const { id } = admin.post('account.create', { name: 'Test safe', code: '1015', type: 'Asset', cash: true });
  admin.post('account.update', { id, version: '', name: 'Test safe', active: false });
  const account = admin.read('snapshot').accounts.find(candidate => candidate.id === id);
  assert.equal(account.active, false);
});

test('A restricted supervisor cannot post or open company-wide reports', () => {
  const email = 'test.supervisor@example.test';
  const { gateway, admin } = workspace({}, [{ email, name: 'Test Supervisor', role: 'supervisor' }]);
  admin.post('cash.post', cash('Income', '90'));
  const supervisor = signedIn(gateway, email);
  assert.equal(supervisor.snapshot.seeFinancials, false);
  assert.equal(supervisor.request('cash.post', cash('Expense', '2')).ok, false);
  assert.match(supervisor.request('report.summary', range).error, /outside your access/);
});

test('Administrator entries stay visible in the ledger and are exempt from review', () => {
  const secondAdminEmail = 'test.second-admin@example.test';
  const supervisorEmail = 'test.review-supervisor@example.test';
  const financeEmail = 'test.review-finance@example.test';
  const { gateway, admin } = workspace({}, [
    { email: secondAdminEmail, name: 'Second Administrator', role: 'admin' },
    { email: supervisorEmail, name: 'Reviewer', role: 'supervisor', access: { visibility: 'company', postEntries: false } },
    { email: financeEmail, name: 'Finance', role: 'finance' },
  ]);
  const secondAdmin = signedIn(gateway, secondAdminEmail);
  const supervisor = signedIn(gateway, supervisorEmail);
  const finance = signedIn(gateway, financeEmail);
  const ownerEntry = admin.post('cash.post', cash('Income', '100')).id;
  const secondEntry = secondAdmin.post('cash.post', cash('Income', '30')).id;
  const staffEntry = finance.post('cash.post', cash('Expense', '10')).id;
  for (const reviewer of [admin, supervisor]) {
    const { revision, reviewCount } = reviewer.read('snapshot', { compact: true });
    assert.equal(reviewCount, 1);
    const queue = reviewer.read('snapshot.page', { dataset: 'journalIndex', revision });
    assert.deepEqual(queue.rows.map(row => row.id), [staffEntry]);
    const ledger = reviewer.read('ledger.page', { revision });
    const entry = ledger.index.find(row => row.id === ownerEntry);
    assert.deepEqual(entry, { id: ownerEntry, reviewable: false, review: 'Exempt' });
    assert.ok(ledger.rows.some(row => row.id === ownerEntry));
    assert.equal(reviewer.request('journal.review', { id: ownerEntry, status: 'Reviewed' }).ok, false);
  }
  supervisor.post('journal.review', { id: staffEntry, status: 'Reviewed' });
  const formerAdmin = admin.snapshot.users.find(user => user.email === secondAdminEmail);
  admin.post('user.delete', { id: formerAdmin.id, revision: formerAdmin.revision });
  const { revision, reviewCount } = admin.read('snapshot', { compact: true });
  assert.equal(reviewCount, 0);
  const record = admin.read('snapshot.page', { dataset: 'journals', revision, id: secondEntry }).rows[0];
  assert.equal(record.reviewable, false);
  assert.equal(admin.request('journal.review', { id: secondEntry, status: 'Reviewed' }).ok, false);
});

test('Staff corrections are atomic, preserve accounting history, and reenter review once', () => {
  const email = 'finance@example.test';
  const {gateway,admin} = workspace({cashCustody:true},[
    {name:'Finance manager',email,role:'finance',access:{visibility:'own',postEntries:true}},
    {name:'Other finance manager',email:'other@example.test',role:'finance'},
  ]);
  const finance = signedIn(gateway,email);
  const other = signedIn(gateway,'other@example.test');
  const income = finance.post('cash.post',cash('Income','100',{cash:'staffCash'})).id;
  const original = finance.post('cash.post',cash('Expense','10',{cash:'staffCash',memo:'Before correction'})).id;
  assert.match(admin.request('journal.review',{id:original,status:'Flagged'}).error,/when flagging/);
  assert.match(admin.request('journal.review',{id:original,status:'Resolved'}).error,/when resolving/);
  admin.post('journal.review',{id:original,status:'Reviewed'});

  const before = finance.read('snapshot',{});
  const detail = finance.read('snapshot.page',{dataset:'journals',revision:before.revision,id:original}).rows[0];
  assert.equal(detail.edit.fields.amount,'10.00');
  assert.equal(detail.edit.fields.expenseType,'office-supplies');
  const correction = {id:original,reason:'Corrected receipt total',entry:cash('Expense','12.50',{
    cash:'staffCash',memo:'Updated transaction',expenseType:'internet',reference:'RE-42'
  })};
  assert.match(other.request('journal.edit',correction).error,/cannot be edited/);
  assert.equal(admin.request('journal.edit',correction).ok,false);
  assert.match(finance.request('journal.edit',{...correction,reason:''}).error,/Edit reason/);
  assert.match(finance.request('journal.edit',{...correction,entry:{...correction.entry,amount:'101'}}).error,/not enough cash/);
  assert.match(finance.request('journal.edit',{...correction,id:income,entry:cash('Income','95',{cash:'staffCash'})}).error,/latest movement/);
  assert.equal(finance.read('snapshot',{}).revision,before.revision);

  const id = operationId();
  const options = {token:finance.token,requestId:id};
  assert.equal(gateway.success('journal.edit',correction,options).id,id);
  assert.equal(gateway.success('journal.edit',correction,options).repeated,true);
  assert.equal(finance.request('journal.edit',correction).ok,false);
  assert.equal(admin.request('journal.review',{id:original,status:'Flagged',memo:'Already superseded'}).ok,false);
  const now = admin.read('snapshot',{});
  assert.equal(now.revision,before.revision+1);
  assert.equal(now.journals.find(row=>row.id===original).replacedBy,id);
  assert.equal(now.journals.find(row=>row.id===id+'-reversal').reversalOf,original);
  const updated = now.journals.find(row=>row.id===id);
  assert.deepEqual(updated.correction,{originalId:original,reason:correction.reason});
  assert.equal(updated.operatingExpense.id,'internet');
  assert.equal(updated.reference,'RE-42');
  assert.equal(now.reviews.find(row=>row.journalId===original).status,'Reviewed');
  const queue = admin.read('snapshot.page',{dataset:'journalIndex',revision:now.revision}).rows;
  assert.equal(queue.find(row=>row.id===id).review,'Unreviewed');
  assert.equal(queue.find(row=>row.id===id).editedAt,updated.stamp);
  assert.ok(!queue.some(row=>row.id===original || row.id===id+'-reversal'));
  assert.equal(now.custody.holders.find(row=>row.id===finance.snapshot.user.id).balances.find(row=>row.currency==='USD').amount,8750);
  assert.equal(admin.read('report.summary',range).result.expenses,1250);
  assert.equal(admin.read('storage.verify',{}).events,now.revision);
});

test('Corrected invoices and settlements keep amounts and document numbers consistent', () => {
  const {gateway,admin} = workspace({modules:['sales','bank'],contactsEnabled:false},[
    {name:'Finance manager',email:'finance@example.test',role:'finance'},
  ]);
  const finance = signedIn(gateway,'finance@example.test');
  const entry = {type:'Invoice',number:'FF-101',partyName:'Example customer',date:day,due:day,currency:'USD',
    lines:[{account:'services',description:'Services',quantity:'2',unitPrice:'10'}]};
  const first = finance.post('document.post',entry).id;
  const second = finance.post('journal.edit',{id:first,reason:'Update customer name',entry:{...entry,partyName:'Updated customer'}}).id;
  const latest = finance.post('journal.edit',{id:second,reason:'Update unit price',entry:{...entry,lines:[{...entry.lines[0],unitPrice:'15'}]}}).id;
  const receipt = {id:latest,date:day,cash:'bank',amount:'10'};
  const payment = finance.post('document.pay',receipt).id;
  assert.equal(finance.request('journal.edit',{id:latest,reason:'Try to edit a paid invoice',entry}).ok,false);
  const edit = finance.post('journal.edit',{id:payment,reason:'Customer paid 12',entry:{...receipt,amount:'12'}}).id;
  const state = admin.read('snapshot',{});
  const invoice = state.documents.find(doc=>doc.id===latest);
  assert.equal(invoice.open,1800);
  assert.equal(invoice.payments.find(row=>row.id===payment).reversedDate,day);
  assert.equal(invoice.payments.find(row=>row.id===edit).amount,1200);
  assert.equal(admin.read('report.summary',range).positions.find(row=>row.account==='bank' && row.currency==='USD').amount,1200);
  admin.post('reconciliation.post',{account:'bank',through:day,balance:'12',lines:[payment+':0',edit+'-reversal:0',edit+':0']});
  assert.match(finance.request('journal.edit',{id:edit,reason:'Try after reconciliation',entry:receipt}).error,/reconciled/);
});

test('Finance manager receipts respect cash custody access, periods, and reversals', () => {
  const firstEmail = 'test.first-finance@example.test';
  const secondEmail = 'test.second-finance@example.test';
  const access = { visibility: 'own', postEntries: true };
  const { gateway, admin } = workspace({ cashCustody: true }, [
    { email: firstEmail, name: 'First Finance Manager', role: 'finance', access },
    { email: secondEmail, name: 'Second Finance Manager', role: 'finance', access },
  ]);
  const firstId = admin.snapshot.users.find(row => row.email === firstEmail).id;
  const secondId = admin.snapshot.users.find(row => row.email === secondEmail).id;
  const previous = '2026-10-31';
  admin.post('cash.post', cash('Income', '150', { date: previous }));
  const allocation = { type: 'Allocate', currency: 'USD', date: previous, cash: 'bank', amount: '25', person: secondId, reference: 'October allocation' };
  const prior = admin.post('custody.move', allocation).id;
  admin.post('custody.reverse', { id: prior, date: day, memo: 'Reverse October allocation' });
  admin.post('custody.move', { ...allocation, date: day, amount: '40', person: firstId, reference: 'November allocation' });
  const first = signedIn(gateway, firstEmail);
  const second = signedIn(gateway, secondEmail);
  first.post('cash.post', cash('Income', '12', { cash: 'staffCash' }));
  first.post('cash.post', cash('Expense', '5', { cash: 'staffCash' }));
  const november = { report: 'incomeExpenses', from: '2026-11-01', through: '2026-11-30' };
  const firstReceipts = { name: 'First Finance Manager', currency: 'USD', direct: 1200, transfers: 4000 };
  const secondReceipts = { name: 'Second Finance Manager', currency: 'USD', direct: 0, transfers: -2500 };
  assert.deepEqual(admin.read('report.summary', november).receipts, [firstReceipts, secondReceipts]);
  assert.deepEqual(first.read('report.summary', november).receipts, [firstReceipts]);
  assert.deepEqual(second.read('report.summary', november).receipts, [secondReceipts]);
  assert.deepEqual(admin.read('report.summary', { ...november, from: '2026-10-01', through: previous }).receipts,
    [{ ...secondReceipts, transfers: 2500 }]);
  assert.match(first.request('report.summary', range).error, /outside your access/);
  assert.equal(admin.read('report.summary', range).result.expenses, 500);
});

test('Cash custody reconciles company allocations and staff handoffs', () => {
  const supervisorEmail = 'test.supervisor@example.test';
  const financeEmail = 'test.finance@example.test';
  const { gateway, admin } = workspace({ cashCustody: true }, [
    { email: supervisorEmail, name: 'Supervisor', role: 'supervisor', access: { visibility: 'own', postEntries: true } },
    { email: financeEmail, name: 'Finance', role: 'finance', access: { visibility: 'own', postEntries: true } },
  ]);
  const supervisorId = admin.snapshot.users.find(user => user.email === supervisorEmail).id;
  const financeId = admin.snapshot.users.find(user => user.email === financeEmail).id;
  admin.post('cash.post', cash('Income', '100'));
  admin.post('custody.move', { type: 'Allocate', currency: 'USD', amount: '50', date: day, cash: 'bank', person: supervisorId, reference: 'Test allocation' });
  const supervisor = signedIn(gateway, supervisorEmail);
  supervisor.post('custody.move', { type: 'Handoff', currency: 'USD', amount: '20', date: day, person: financeId, reference: 'Test handoff' });
  const snapshot = admin.read('snapshot');
  const usd = id => snapshot.custody.holders.find(holder => holder.id === id).balances.find(balance => balance.currency === 'USD').amount;
  assert.equal(usd(supervisorId), 3000);
  assert.equal(usd(financeId), 2000);
  assert.equal(admin.read('report.summary', range).result.cash, 10000);
  const finance = signedIn(gateway, financeEmail);
  assert.ok(finance.snapshot.operatingExpenseTypes.length > 0);
  const expense = finance.post('cash.post', cash('Expense', '7', { cash: 'staffCash', expenseType: 'phone-communications' })).id;
  const payment = finance.read('snapshot').journals.find(row => row.id === expense);
  assert.equal(payment.operatingExpense.id, 'phone-communications');
  assert.equal(admin.read('report.summary', range).result.cash, 9300);
});

test('Project budgets, scoped reporting and closed accounting periods remain functional', () => {
  const { admin } = workspace({ modules: ['projects', 'budgets'] });
  const project = admin.post('project.add', { code: 'TEST', name: 'Test project' }).id;
  admin.post('cash.post', cash('Income', '35', { projectId: project }));
  admin.post('cash.post', cash('Income', '15'));
  admin.post('budget.save', { month: '2026-11', account: 'opex', amount: '90', projectId: project });
  assert.equal(admin.read('snapshot').budgets[0].amount, 9000);
  assert.equal(admin.read('report.summary', { ...range, project }).result.revenue, 3500);
  assert.equal(admin.read('report.summary', range).result.revenue, 5000);
  admin.post('period.close', { through: '2026-10-31', reference: 'Test close' });
  assert.match(admin.request('cash.post', cash('Income', '1', { date: '2026-10-30' })).error, /closed/);
});

test('Invoices, bills, tax and partial settlements retain their original calculations', () => {
  const { admin } = workspace({ modules: ['sales', 'purchases', 'tax'], contactsEnabled: false });
  const invoice = admin.post('document.post', {
    type: 'Invoice', number: 'TEST-1', partyName: 'Test customer', currency: 'USD', date: day, due: day,
    lines: [{ account: 'services', description: 'Service', quantity: 2, unitPrice: '25', taxRate: '10' }],
  }).id;
  admin.post('document.pay', { id: invoice, date: day, amount: '20', cash: 'bank' });
  const bill = admin.post('document.post', {
    type: 'Bill', number: 'TEST-B1', partyName: 'Test supplier', currency: 'USD', date: day, due: day,
    lines: [{ account: 'opex', description: 'Supplies', quantity: 1, unitPrice: '12' }],
  }).id;
  admin.post('document.pay', { id: bill, date: day, amount: '12', cash: 'bank' });
  const docs = admin.read('snapshot').documents;
  assert.equal(docs.find(doc => doc.id === invoice).total, 5500);
  assert.equal(docs.find(doc => doc.id === invoice).open, 3500);
  assert.equal(docs.find(doc => doc.id === bill).open, 0);
  assert.equal(admin.read('report.summary', range).result.cash, 800);
});

test('Whole-unit inventory assembly conserves the total carrying value', () => {
  const { admin } = workspace({ sector: 'manufacturing', modules: ['inventory', 'production'] });
  const component = admin.post('product.add', { sku: 'MAT', name: 'Component', unit: 'item' }).id;
  const finished = admin.post('product.add', { sku: 'FIN', name: 'Finished item', unit: 'item' }).id;
  admin.post('stock.adjust', { id: component, date: day, quantity: 5, type: 'Add', value: '10', offset: 'opening', memo: 'Test stock' });
  admin.post('stock.build', { id: finished, date: day, quantity: 2, components: [{ id: component, quantity: 2 }] });
  const products = admin.read('snapshot').products;
  const componentStock = products.find(product => product.id === component);
  const finishedStock = products.find(product => product.id === finished);
  assert.deepEqual([componentStock.qty, componentStock.value], [3, 600]);
  assert.deepEqual([finishedStock.qty, finishedStock.value], [2, 400]);
});

test('Bank reconciliation, depreciation and payroll preserve their ledger effects', () => {
  const { admin } = workspace({ modules: ['assets', 'bank', 'payroll'] });
  const date = '2026-09-01';
  const deposit = admin.post('cash.post', cash('Income', '300', { date })).id;
  admin.post('reconciliation.post', { account: 'bank', lines: [deposit + ':0'], through: date, balance: '300' });
  const asset = admin.post('asset.buy', { name: 'Test machine', date, cost: '120', salvage: '0', months: 12, cash: 'bank' }).id;
  admin.post('asset.depreciate', { id: asset, date: '2026-10-31' });
  admin.post('payroll.post', { date: day, gross: '50', deductions: '5', cash: 'bank', reference: 'Test payroll' });
  const snapshot = admin.read('snapshot');
  assert.equal(snapshot.reconciliations[0].balance, 30000);
  assert.equal(snapshot.assets[0].depreciated, 1000);
  assert.equal(admin.read('report.summary', range).result.cash, 13500);
});

test('Integer exchange rounding agrees with exact BigInt arithmetic on boundaries', () => {
  const source = fs.readFileSync(gatewayPath, 'utf8');
  const entry = 'return {get:doGet,post:doPost,prepare:prepareFastFinance};';
  assert.ok(source.includes(entry));
  const round = vm.runInNewContext(source.replace(entry, 'return {round:ffRoundRatio};') + '\nFF_SERVER.round;');
  const cases = [
    [0, 11, 7], [1, 1, 2], [-1, 1, 2], [95, 1, 10], [-95, 1, 10],
    [65_000, 100_000_000, 6_500_000_000],
    [8_999_999_999_999, 8_673_009_123_555_121, 9_007_199_254_740_991],
  ];
  for (const [amount, factor, divisor] of cases) {
    const magnitude = BigInt(Math.abs(amount));
    const expected = Number((magnitude * BigInt(factor) + BigInt(divisor) / 2n) / BigInt(divisor));
    assert.equal(round(amount, factor, divisor), amount < 0 ? -expected : expected);
  }
  assert.throws(() => round(9_000_000_000_000, 2, 1), /converted amount is too large/);
});
