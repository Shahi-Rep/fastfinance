'use strict';

const FF_ROLES = Object.freeze(['admin', 'supervisor', 'finance']);
const FF_ROLE_NAMES = Object.freeze({admin: 'Administrator', supervisor: 'Supervisor', finance: 'Finance manager'});
const FF_MODULES = Object.freeze({
  sales: ['Sales & receivables', 'Customer invoices, receipts and collection aging'],
  purchases: ['Purchases & payables', 'Supplier bills, payments and aging'],
  inventory: ['Inventory', 'Stock receipts, inventory valuation and cost of sales'],
  production: ['Assembly', 'Consume components and build finished stock'],
  bank: ['Bank reconciliation', 'Match entries to statements and retain a close history'],
  projects: ['Projects', 'Tag activity and review profitability by project'],
  budgets: ['Budgets', 'Plan monthly expenses and compare them with actuals'],
  assets: ['Fixed assets', 'Track acquisition, straight-line depreciation and disposal'],
  tax: ['Sales tax', 'Record tax on invoices and recoverable tax on bills'],
  payroll: ['Payroll journals', 'Record gross pay, net payments and deductions']
});
const FF_SECTORS = Object.freeze({
  retail: 'Retail or wholesale', ecommerce: 'E-commerce', manufacturing: 'Manufacturing',
  agriculture: 'Agriculture or food production', hospitality: 'Food service or hospitality',
  consulting: 'Consultancy or professional services', technology: 'Technology or software',
  construction: 'Construction or contracting', logistics: 'Transport or logistics',
  property: 'Real estate or property management', health: 'Healthcare or wellness',
  education: 'Education or training', media: 'Media or creative agency',
  community: 'Nonprofit or membership organization', public: 'Public or civic organization',
  financial: 'Financial or insurance services', utilities: 'Energy or utilities',
  mixed: 'Mixed activities', other: 'Other'
});
const FF_TYPES = Object.freeze(['Asset', 'Liability', 'Equity', 'Revenue', 'Expense']);
const FF_ACCOUNT_DEFAULTS = Object.freeze([
  ['bank','1000','Bank','Asset','cash'],
  ['ar','1100','Accounts receivable','Asset','control'], ['stock','1200','Inventory','Asset','control'],
  ['taxCredit','1300','Recoverable sales tax','Asset',''], ['ppe','1500','Fixed assets','Asset','control'],
  ['accDep','1590','Accumulated depreciation','Asset','control'],
  ['ap','2000','Accounts payable','Liability','control'], ['taxDue','2100','Sales tax payable','Liability',''],
  ['payrollDue','2200','Payroll deductions payable','Liability',''],
  ['capital','3000','Owner capital','Equity',''], ['opening','3100','Opening balance equity','Equity',''],
  ['sales','4000','Product sales','Revenue',''], ['services','4100','Service revenue','Revenue',''],
  ['otherIncome','4200','Other income','Revenue',''], ['fxGain','4300','Exchange and disposal gains','Revenue',''],
  ['cogs','5000','Cost of goods sold','Expense',''], ['opex','5100','Operating expenses','Expense',''],
  ['dep','5200','Depreciation expense','Expense',''], ['payroll','5300','Payroll expense','Expense',''],
  ['fxLoss','5400','Exchange and disposal losses','Expense','']
]);

function ffRecommend(sector, activities) {
  const choices = new Set(['bank','purchases']);
  if (activities.includes('products') || activities.includes('services') || activities.includes('rentals')) choices.add('sales');
  if (activities.includes('stock') || activities.includes('products') || activities.includes('manufacture')) choices.add('inventory');
  if (activities.includes('manufacture')) choices.add('production');
  if (activities.includes('jobs')) choices.add('projects');
  if (activities.includes('staff')) choices.add('payroll');
  if (activities.includes('taxable')) choices.add('tax');
  if (['community', 'public', 'construction', 'education'].includes(sector)) choices.add('budgets');
  if (['manufacturing','construction','logistics','agriculture','property','health','utilities'].includes(sector)) choices.add('assets');
  return Object.keys(FF_MODULES).filter(key => choices.has(key));
}

const FF_MAX_MINOR = 9000000000000;
const FF_MAX_LOGO_CHARS = 36000;
const FF_STAFF_CASH = 'staffCash';
function ffNeed(condition, message) {
  if (!condition) throw new FinanceError(message);
}
class FinanceError extends Error {}

function ffText(value, label, length, required = false) {
  ffNeed(typeof (value ?? '') === 'string', label + ' must be text.');
  const text = (value ?? '').trim();
  ffNeed(text.length <= length && (!required || text.length > 0), label + ' requires ' + (required ? '1–' : 'up to ') + length + ' characters.');
  return text;
}

function ffEmail(value) {
  const email = ffText(value, 'Email address', 160, true).toLowerCase();
  ffNeed(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email), 'Enter a valid email address.');
  return email;
}

function ffHas(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function ffDate(value) {
  ffNeed(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '1900-01-01' && value <= '2199-12-31', 'Choose a valid date.');
  const date = new Date(value + 'T00:00:00Z');
  ffNeed(!Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value, 'Choose a valid calendar date.');
  return value;
}

function ffMonthEnd(month) {
  return new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
}

function ffMoney(value, decimals, label, allowZero = false, allowNegative = false) {
  ffNeed(typeof value === 'string' && /^-?\d{1,16}(?:\.\d{1,8})?$/.test(value), 'Enter a valid ' + label.toLowerCase() + '.');
  const [whole, fraction = ''] = value.replace(/^-/, '').split('.');
  ffNeed(fraction.length <= decimals, label + ' allows ' + decimals + ' decimal places.');
  const amount = Number(whole + fraction.padEnd(decimals, '0')) * (value.startsWith('-') ? -1 : 1);
  ffNeed(Number.isSafeInteger(amount) && Math.abs(amount) <= FF_MAX_MINOR && (allowNegative || amount >= 0) &&
    (allowZero || amount !== 0), label + ' is outside the allowed range.');
  return amount;
}

function ffInt(value, min, max, label) {
  const parsed = Number(value);
  ffNeed(/^\d+$/.test(String(value)) && Number.isSafeInteger(parsed) && parsed >= min && parsed <= max, label + ' must be between ' + min + ' and ' + max + '.');
  return parsed;
}

function ffSum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function ffRoundRatio(amount, numerator, denominator) {
  const magnitude = Math.abs(amount);
  ffNeed(Number.isSafeInteger(amount) && magnitude <= FF_MAX_MINOR &&
    Number.isSafeInteger(numerator) && numerator >= 0 &&
    Number.isSafeInteger(denominator) && denominator > 0,
    'The amount, factor, or divisor is outside the supported range.');

  const fraction = magnitude % denominator;
  const whole = (magnitude - fraction) / denominator;
  let units = 0;
  let remainder = 0;
  // Multiply one binary digit at a time, keeping the quotient and remainder
  // separate so the intermediate values stay within exact integer range.
  for (const digit of numerator.toString(2)) {
    units *= 2;
    const space = denominator - remainder;
    if (remainder >= space) { remainder -= space; units++; }
    else remainder *= 2;
    if (digit === '1') {
      units += whole;
      const room = denominator - remainder;
      if (fraction >= room) { remainder = fraction - room; units++; }
      else remainder += fraction;
    }
    ffNeed(units <= FF_MAX_MINOR, 'The converted amount is too large.');
  }
  if (remainder >= Math.ceil(denominator / 2)) units++;
  ffNeed(units <= FF_MAX_MINOR, 'The converted amount is too large.');
  return amount < 0 && units !== 0 ? -units : units;
}

function ffConvert(amount, from, to, rate) {
  if (rate.perBase) return ffRoundRatio(amount, 1e8 * 10 ** FF_CURRENCIES[to], rate.perBase * 10 ** FF_CURRENCIES[from]);
  return ffRoundRatio(amount, (rate.rate ?? rate) * 10 ** FF_CURRENCIES[to], 1e8 * 10 ** FF_CURRENCIES[from]);
}

function ffExchangeAmount(amount, from, to, fromRate, toRate) {
  const scale = FF_CURRENCIES[to] - FF_CURRENCIES[from];
  const up = 10 ** Math.max(0,scale);
  const down = 10 ** Math.max(0,-scale);
  if (fromRate.perBase && toRate.perBase) return ffRoundRatio(amount,toRate.perBase * up,fromRate.perBase * down);
  if (!fromRate.perBase && !toRate.perBase) {
    return ffRoundRatio(amount,(fromRate.rate ?? fromRate) * up,(toRate.rate ?? toRate) * down);
  }
  const numerator = fromRate.perBase ? [1e8,1e8,up] : [fromRate.rate ?? fromRate,toRate.perBase,up];
  const denominator = fromRate.perBase ? [fromRate.perBase,toRate.rate ?? toRate,down] : [1e8,1e8,down];
  return ffRoundProducts(amount,numerator,denominator);
}

function ffAmountAtExchangeRate(amount, from, to, rate) {
  const scale = FF_CURRENCIES[to] - FF_CURRENCIES[from];
  return ffRoundProducts(amount,[rate,10 ** Math.max(0,scale)],[1e8,10 ** Math.max(0,-scale)]);
}

// Mixed rate formats can produce products larger than a safe JavaScript integer.
// Compare their base-10,000 limbs to round without floating-point or BigInt.
function ffRoundProducts(amount, numerator, denominator) {
  function product(factors) {
    const radix = 10000;
    let digits = [1];
    for (const factor of factors) {
      const terms = [];
      for (let remainder = factor; remainder; remainder = Math.floor(remainder / radix)) terms.push(remainder % radix);
      if (!terms.length) return [0];
      const next = Array(digits.length + terms.length).fill(0);
      for (let left=0;left<digits.length;left++) {
        for (let right=0;right<terms.length;right++) next[left+right] += digits[left] * terms[right];
      }
      for (let index=0;index<next.length-1;index++) {
        next[index+1] += Math.floor(next[index] / radix);
        next[index] %= radix;
      }
      if (next[next.length-1] === 0) next.pop();
      digits = next;
    }
    return digits;
  }
  const twice = product([amount,2,...numerator]);
  function atLeast(units) {
    const boundary = product([2 * units - 1,...denominator]);
    if (twice.length !== boundary.length) return twice.length > boundary.length;
    for (let index=twice.length-1;index>=0;index--) {
      if (twice[index] !== boundary[index]) return twice[index] > boundary[index];
    }
    return true;
  }
  ffNeed(!atLeast(FF_MAX_MINOR + 1), 'The converted amount is too large.');
  let lower = 0;
  let upper = FF_MAX_MINOR + 1;
  while (upper - lower > 1) {
    const middle = lower + Math.floor((upper - lower) / 2);
    if (atLeast(middle)) lower = middle;
    else upper = middle;
  }
  return lower;
}

function ffRatePerBase(rate) {
  return rate.perBase ?? Math.round(1e16 / rate.rate);
}

function ffSellsProducts(company) {
  return company.sector !== 'consulting' || company.activities.some(activity=>['products','manufacture'].includes(activity));
}

function ffUserAccess(user) {
  if (user.role === 'admin') return {visibility:'company',postEntries:true,projectIds:[],reviewEntries:true,exchangeOwnCash:true,cashAccountIds:null};
  const full = user.role === 'finance' || (user.role === 'supervisor' && user.seeProfit);
  return {visibility:full ? 'company' : 'own',postEntries:user.role === 'finance',projectIds:[],
    reviewEntries:user.role === 'supervisor',exchangeOwnCash:true,cashAccountIds:null,...user.access};
}

function ffUserView(user) {
  const { id, name, email, role, active, seeProfit } = user;
  return { id, name, email, role, active, seeProfit, revision:user.revision ?? user.version, access:ffUserAccess(user) };
}

function ffCompanyCashAllowed(user, company, account) {
  if (user.role === 'admin') return true;
  const access = ffUserAccess(user);
  if (!access.postEntries) return false;
  if (access.cashAccountIds !== null) return access.cashAccountIds.includes(account);
  return !company.cashCustody && (access.visibility === 'company' || account === 'bank');
}

function ffEmpty() {
  const state = {company:null,logo:'',events:[],keys:new Map(),ids:new Set(),positions:new Map(),positionDay:''};
  for (const table of ['users','accounts','contacts','projects','products','documents','settlements','journals','rates','reconciliations','assets','budgets','reviews','movements','custody']) {
    state[table] = Object.create(null);
  }
  return state;
}

function ffApply(state, event) {
  for (const change of event.changes) {
    if (change.table === 'company') state.company = change.record;
    else if (change.table === 'logo') state.logo = change.record;
    else state[change.table][change.record.id] = change.record;
  }
  state.events.push(event);
  state.keys.set(event.actor + '/' + event.id, event);
  state.ids.add(event.id);
  const journal = event.changes.find(change=>change.table === 'journals' && change.record.id === event.id)?.record;
  if (!journal) return;
  const ids = new Set(journal.lines.map(line=>line.account).filter(id=>state.accounts[id]?.kind === 'cash'));
  for (const leg of journal.cashLegs ?? []) if (state.accounts[leg.account]?.kind === 'cash') ids.add(leg.account);
  const settlement = state.settlements[journal.reversalOf || journal.id];
  const payments = settlement ? new Map([[settlement.id,{record:settlement,currency:state.documents[settlement.documentId]?.currency}]]) : new Map();
  for (const [key,row] of ffCashPositions([journal],ids,state.company.base,payments,journal.date)) {
    const previous = state.positions.get(key);
    state.positions.set(key,{...row,amount:row.amount+(previous?.amount ?? 0),book:row.book+(previous?.book ?? 0),
      ...(previous?.date > row.date ? {date:previous.date,last:previous.last} : {})});
  }
  if (journal.date > state.positionDay) state.positionDay = journal.date;
}

function ffChartOfAccounts() {
  return FF_ACCOUNT_DEFAULTS.map(([id, code, name, type, kind]) => ({ id, code, name, type, kind, system: true }));
}

function ffIsCash(account) {
  return account.kind === 'cash' || account.id === FF_STAFF_CASH;
}

function ffAccountEnabled(account) {
  return !!account && account.active !== false;
}

function ffCashLocation(account) {
  return account.location ?? (account.id === 'bank' ? 'bank' : 'safe');
}

function ffCashOverdraft(account) {
  return ffCashLocation(account) === 'bank' && (account.overdraft ?? account.id === 'bank');
}

function ffManualAccount(account) {
  return account.kind !== 'control' && account.kind !== 'custody';
}

function ffNativeCashLine(journal, line, base, payment, paymentCurrency) {
  const currency = line.currency ?? journal.exchange?.currency ?? paymentCurrency ?? base;
  const original = line.original ?? payment?.amount ?? (line.debit + line.credit);
  return {currency,amount:line.debit ? original : -original};
}

function ffCashPositions(journals, accountIds, base, payments, through) {
  const positions = new Map();
  for (const row of journals) {
    if (row.date > through) continue;
    const payment = payments.get(row.reversalOf || row.id);
    const trade = row.conversion;
    const lines = row.cashLegs ?? (trade ? [
      {account:trade.account,currency:trade.fromCurrency,amount:-trade.fromAmount,book:-trade.fromBook},
      {account:trade.account,currency:trade.toCurrency,amount:trade.toAmount,book:trade.toBook}
    ] : row.lines.map(line=>({
      account:line.account,...ffNativeCashLine(row,line,base,payment?.record,payment?.currency),
      book:line.debit-line.credit
    })));
    const sign = trade && row.reversalOf ? -1 : 1;
    for (const line of lines) {
      if (!accountIds.has(line.account)) continue;
      const key = line.account+'/'+line.currency;
      const position = positions.get(key) ?? {account:line.account,currency:line.currency,amount:0,book:0,date:'',last:''};
      position.amount += sign * line.amount;
      position.book += sign * line.book;
      if (row.date >= position.date) { position.date = row.date; position.last = row.id; }
      positions.set(key,position);
    }
  }
  return positions;
}

function ffCustodyLegs(row) {
  return [
    {holder:row.from,currency:row.currency,amount:-row.amount,book:-(row.book ?? 0)},
    {holder:row.to,currency:row.receivedCurrency ?? row.currency,amount:row.receivedAmount ?? row.amount,
      book:row.receivedBook ?? row.book ?? 0}
  ].filter(leg=>leg.holder);
}

function ffCustodyPositions(movements, through = '9999-12-31') {
  const positions = new Map();
  for (const row of movements) {
    if (row.date > through) continue;
    for (const {holder,currency,amount,book} of ffCustodyLegs(row)) {
      const key = holder + '/' + currency;
      const position = positions.get(key) ?? {holder,currency,amount:0,book:0,date:'',last:''};
      position.amount += amount;
      position.book += book;
      if (row.date >= position.date) {
        position.date = row.date;
        position.last = row.id;
      }
      positions.set(key,position);
    }
  }
  return positions;
}

function ffResults(journals, accounts, from, through, project = '') {
  const running = new Map(accounts.map(a => [a.id, { ...a, debit: 0, credit: 0, periodDebit: 0, periodCredit: 0 }]));
  const monthly = Object.create(null);
  for (const j of journals) {
    if (j.date > through || (project && j.projectId !== project)) continue;
    for (const line of j.lines) {
      const row = running.get(line.account);
      if (!row) continue;
      row.debit += line.debit;
      row.credit += line.credit;
      if (j.date < from) continue;
      row.periodDebit += line.debit;
      row.periodCredit += line.credit;
      const key = j.date.slice(0, 7);
      const month = monthly[key] ?? (monthly[key] = {month: key, revenue: 0, expenses: 0, netCash: 0});
      if (row.type === 'Revenue') month.revenue += line.credit - line.debit;
      if (row.type === 'Expense') month.expenses += line.debit - line.credit;
      if (ffIsCash(row)) month.netCash += line.debit - line.credit;
    }
  }
  const rows = Array.from(running.values());
  const revenue = ffSum(rows.filter(row => row.type === 'Revenue').map(row => row.periodCredit - row.periodDebit));
  const expenses = ffSum(rows.filter(row => row.type === 'Expense').map(row => row.periodDebit - row.periodCredit));
  const cashRows = rows.filter(ffIsCash);
  const cash = ffSum(cashRows.map(row => row.debit - row.credit));
  const netCash = ffSum(cashRows.map(row => row.periodDebit - row.periodCredit));
  return {rows, revenue, expenses, profit: revenue - expenses, cash, netCash, monthly};
}
