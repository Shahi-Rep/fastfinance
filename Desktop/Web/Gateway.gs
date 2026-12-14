const FF_SERVER = (() => {
// ISO 4217 minor units, SIX List One (2026-09-17).
const FF_CURRENCIES = Object.freeze({"AED":2,"AFN":2,"ALL":2,"AMD":2,"AOA":2,"ARS":2,"AUD":2,"AWG":2,"AZN":2,"BAM":2,"BBD":2,"BDT":2,"BHD":3,"BIF":0,"BMD":2,"BND":2,"BOB":2,"BOV":2,"BRL":2,"BSD":2,"BTN":2,"BWP":2,"BYN":2,"BZD":2,"CAD":2,"CDF":2,"CHE":2,"CHF":2,"CHW":2,"CLF":4,"CLP":0,"CNY":2,"COP":2,"COU":2,"CRC":2,"CUP":2,"CVE":2,"CZK":2,"DJF":0,"DKK":2,"DOP":2,"DZD":2,"EGP":2,"ERN":2,"ETB":2,"EUR":2,"FJD":2,"FKP":2,"GBP":2,"GEL":2,"GHS":2,"GIP":2,"GMD":2,"GNF":0,"GTQ":2,"GYD":2,"HKD":2,"HNL":2,"HTG":2,"HUF":2,"IDR":2,"ILS":2,"INR":2,"IQD":3,"IRR":2,"ISK":0,"JMD":2,"JOD":3,"JPY":0,"KES":2,"KGS":2,"KHR":2,"KMF":0,"KPW":2,"KRW":0,"KWD":3,"KYD":2,"KZT":2,"LAK":2,"LBP":2,"LKR":2,"LRD":2,"LSL":2,"LYD":3,"MAD":2,"MDL":2,"MGA":2,"MKD":2,"MMK":2,"MNT":2,"MOP":2,"MRU":2,"MUR":2,"MVR":2,"MWK":2,"MXN":2,"MXV":2,"MYR":2,"MZN":2,"NAD":2,"NGN":2,"NIO":2,"NOK":2,"NPR":2,"NZD":2,"OMR":3,"PAB":2,"PEN":2,"PGK":2,"PHP":2,"PKR":2,"PLN":2,"PYG":0,"QAR":2,"RON":2,"RSD":2,"RUB":2,"RWF":0,"SAR":2,"SBD":2,"SCR":2,"SDG":2,"SEK":2,"SGD":2,"SHP":2,"SLE":2,"SOS":2,"SRD":2,"SSP":2,"STN":2,"SVC":2,"SYP":2,"SZL":2,"THB":2,"TJS":2,"TMT":2,"TND":3,"TOP":2,"TRY":2,"TTD":2,"TWD":2,"TZS":2,"UAH":2,"UGX":0,"USD":2,"USN":2,"UYI":0,"UYU":2,"UYW":4,"UZS":2,"VED":2,"VES":2,"VND":0,"VUV":0,"WST":2,"XAD":2,"XAF":0,"XCD":2,"XCG":2,"XOF":0,"XPF":0,"YER":2,"ZAR":2,"ZMW":2,"ZWG":2});
const FF_COUNTRIES = Object.freeze(["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW"]);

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
const FF_OPERATING_EXPENSE_TYPES = Object.freeze([
  {id: 'advertising', label: 'Advertising and promotion'},
  {id: 'bank-fees', label: 'Bank and payment processing fees'},
  {id: 'business-insurance', label: 'Business insurance'},
  {id: 'business-licenses', label: 'Business licenses and permits'},
  {id: 'facility-services', label: 'Cleaning, security and facility services'},
  {id: 'entertainment', label: 'Client entertainment'},
  {id: 'commissions', label: 'Commissions and referral fees'},
  {id: 'food-refreshments', label: 'Food and refreshments'},
  {id: 'internet', label: 'Internet and connectivity'},
  {id: 'professional-services', label: 'Legal, accounting and professional fees'},
  {id: 'office-administration', label: 'Office administration and postage'},
  {id: 'office-supplies', label: 'Office supplies, printing and stationery'},
  {id: 'phone-communications', label: 'Phone and communications'},
  {id: 'rent-lease', label: 'Rent and lease payments'},
  {id: 'repairs-maintenance', label: 'Repairs and maintenance'},
  {id: 'software', label: 'Software and subscriptions'},
  {id: 'training', label: 'Staff training and development'},
  {id: 'travel', label: 'Travel and accommodation'},
  {id: 'utilities', label: 'Utilities (electricity, water and heating)'},
  {id: 'vehicles', label: 'Vehicle fuel and running costs'},

  {id: 'consultants', label: 'Subcontracted consultants and specialists',
    sectors: ['consulting', 'technology', 'construction', 'education', 'media', 'health', 'public', 'community']},
  {id: 'research', label: 'Research, reference materials and data subscriptions',
    sectors: ['consulting', 'technology', 'health', 'education', 'media', 'financial', 'public', 'community']},
  {id: 'hosting', label: 'Web hosting and cloud infrastructure',
    sectors: ['ecommerce', 'technology', 'consulting', 'media', 'financial']},
  {id: 'delivery', label: 'Operating freight, deliveries and couriers',
    sectors: ['retail', 'ecommerce', 'manufacturing', 'agriculture', 'hospitality', 'construction', 'logistics']},
  {id: 'equipment-rental', label: 'Operating equipment and machinery hire',
    sectors: ['manufacturing', 'agriculture', 'hospitality', 'construction', 'logistics', 'health', 'media', 'utilities']},
  {id: 'fleet', label: 'Fleet and freight vehicle operating costs',
    sectors: ['agriculture', 'construction', 'logistics', 'utilities']},
  {id: 'safety', label: 'Safety equipment and compliance inspections',
    sectors: ['manufacturing', 'agriculture', 'hospitality', 'construction', 'logistics', 'property', 'health', 'utilities']},
  {id: 'operating-supplies', label: 'Operating consumables',
    sectors: ['retail', 'ecommerce', 'manufacturing', 'agriculture', 'hospitality', 'construction', 'logistics', 'health', 'education', 'media', 'utilities']},
  {id: 'royalties', label: 'Operating royalties and content licenses',
    sectors: ['technology', 'hospitality', 'education', 'media']},
  {id: 'events', label: 'Program, community and event costs',
    sectors: ['hospitality', 'education', 'media', 'community', 'public']},

  {id: 'other', label: 'Other operating expense'}
]);

function ffOperatingExpenseTypes(sector) {
  return FF_OPERATING_EXPENSE_TYPES.filter(type => !type.sectors || sector === 'mixed' || type.sectors.includes(sector));
}

function ffOperatingExpense(data, sector) {
  const type = ffOperatingExpenseTypes(sector).find(row => row.id === data.expenseType);
  ffNeed(type, 'Choose an operating expense type available for this company. Update FAST Finance if the field is missing.');
  const detail = type.id === 'other' ? ffText(data.expenseTypeDetail, 'Specific operating expense type', 120, true) : '';
  return {id:type.id,label:type.label,...(detail ? {detail} : {})};
}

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
  ffApplyChanges(state,event);
  state.events.push(event);
  state.keys.set(event.actor + '/' + event.id, event);
  state.ids.add(event.id);
}

function ffNewJournals(event) {
  return event.changes.filter(change=>change.table === 'journals' &&
    (change.record.id === event.id || event.action === 'journal.edit' && change.record.id === event.id + '-reversal'))
    .map(change=>change.record);
}

function ffApplyChanges(state, event) {
  for (const change of event.changes) {
    if (change.table === 'company') state.company = change.record;
    else if (change.table === 'logo') state.logo = change.record;
    else state[change.table][change.record.id] = change.record;
  }
  for (const journal of ffNewJournals(event)) ffApplyCashPosition(state,journal);
}

function ffApplyCashPosition(state, journal) {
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

'use strict';

const FF_GATEWAY_FEATURES = ['entryCurrencies','staffAccess','rememberAfterSignOut','cashCustody','companyLogo','sheetHealth',
  'cashReportBreakdown','currencyExchange','contactDirectory','accountManagement','cashTransfers','businessDate','secureGateway',
  'baseCurrencyQuotes','operatingExpenseTypes','incomeExpenseReport','transactionExchangeRate','adminReviewExemption','entryCorrections'];

function ffLogo(value) {
  if (value === '') return '';
  const match = typeof value === 'string' && value.length <= FF_MAX_LOGO_CHARS &&
    /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  ffNeed(match && match[2].length % 4 === 0 &&
    match[2].startsWith(match[1] === 'png' ? 'iVBORw0KGgo' : '/9j/'), 'Choose a supported company logo.');
  return value;
}

function ffModules(value) {
  ffNeed(Array.isArray(value) && value.every(key => ffHas(FF_MODULES, key)), 'Choose supported finance modules.');
  const modules = Object.keys(FF_MODULES).filter(key => value.includes(key));
  ffNeed(!modules.includes('production') || modules.includes('inventory'), 'Assembly needs Inventory.');
  return modules;
}

function ffProfile(data, base, booksStart, closedThrough = '', previous = {}) {
  const enabled = data.currencies;
  ffNeed(ffHas(FF_CURRENCIES, base) && Array.isArray(enabled) && enabled.length <= 20 && enabled.includes(base) &&
    enabled.every(code => ffHas(FF_CURRENCIES, code)), 'Choose a base currency and up to 20 supported currencies.');
  ffNeed(FF_COUNTRIES.includes(data.country) && ffHas(FF_SECTORS, data.sector), 'Choose a country and business type.');
  const activities = ['products','services','stock','manufacture','rentals','jobs','staff','taxable'];
  ffNeed(Array.isArray(data.activities) && data.activities.every(key => activities.includes(key)), 'Choose supported activities.');
  const cashCustody = data.cashCustody ?? previous.cashCustody ?? false;
  ffNeed(typeof cashCustody === 'boolean', 'Choose whether staff cash custody is enabled.');
  const contactsEnabled = data.contactsEnabled ?? previous.contactsEnabled ?? true;
  ffNeed(typeof contactsEnabled === 'boolean', 'Choose whether to use a contact directory.');
  const timeZone = ffTimeZone(data.timeZone ?? previous.timeZone ?? (data.country === 'AF' ? 'Asia/Kabul' : 'UTC'));
  return {
    name: ffText(data.name, 'Company name', 120, true),
    legalName: ffText(data.legalName, 'Legal name', 140),
    businessDetail: ffText(data.businessDetail, 'Business details', 160),
    country: data.country, sector: data.sector, booksStart, closedThrough, timeZone,
    currencies: Array.from(new Set(enabled)), base, activities: Array.from(new Set(data.activities)),
    modules: ffModules(data.modules), cashCustody, contactsEnabled,
    fiscalMonth: ffInt(data.fiscalMonth, 1, 12, 'Fiscal year start month'),
    registration: ffText(data.registration, 'Registration number', 60),
    taxId: ffText(data.taxId, 'Tax ID', 60),
    contact: data.contact ? ffEmail(data.contact) : '',
    phone: ffText(data.phone, 'Phone', 45),
    address: ffText(data.address, 'Address', 250)
  };
}

function ffConfiguredAccess(proposed, user, projects, accounts) {
  if (proposed === undefined || user.role === 'admin') return ffUserAccess(user);
  ffNeed(proposed && ['company','own','projects'].includes(proposed.visibility) &&
    typeof proposed.postEntries === 'boolean', 'Choose valid financial access and posting permissions.');
  const projectIds = proposed.visibility === 'projects' ? proposed.projectIds : [];
  ffNeed(Array.isArray(projectIds) && (proposed.visibility !== 'projects' || projectIds.length > 0) &&
    projectIds.every(id => typeof id === 'string' && ffHas(projects, id)), 'Select at least one existing project for this user.');
  const previous = ffUserAccess(user);
  const cashAccountIds = proposed.cashAccountIds === undefined ? previous.cashAccountIds : proposed.cashAccountIds;
  ffNeed(cashAccountIds === null || Array.isArray(cashAccountIds) && cashAccountIds.length <= 200 &&
    cashAccountIds.every(id=>typeof id === 'string' && accounts[id]?.kind === 'cash'), 'Choose existing company cash or bank accounts.');
  const reviewEntries = proposed.reviewEntries ?? previous.reviewEntries;
  const exchangeOwnCash = proposed.exchangeOwnCash ?? previous.exchangeOwnCash;
  ffNeed(typeof reviewEntries === 'boolean' && typeof exchangeOwnCash === 'boolean', 'Choose valid review and exchange permissions.');
  return {visibility:proposed.visibility,postEntries:proposed.postEntries,projectIds:[...new Set(projectIds)].sort(),
    reviewEntries:user.role === 'supervisor' && reviewEntries,exchangeOwnCash,
    cashAccountIds:cashAccountIds === null ? null : [...new Set(cashAccountIds)].sort()};
}

function ffProjectAllowed(access, id) {
  return !id || access.visibility !== 'projects' || access.projectIds.includes(id);
}

function ffCreateUser(data, users, id, version, projects = {}, accounts = {}) {
  ffNeed(FF_ROLES.includes(data.role), 'Choose a predefined role.');
  const email = ffEmail(data.email);
  ffNeed(!users.some(u => u.email === email), 'That email already has an account. Open its existing user record.');
  ffSeat(data.role, users);
  const profile = {
    id, version, email, name: ffText(data.name, 'Full name', 100, true),
    role: data.role, active: true, seeProfit: data.role === 'supervisor' && data.seeProfit === true
  };
  const access = ffConfiguredAccess(data.access, profile, projects, accounts);
  return {...profile, access, accessCustom:data.access !== undefined, seeProfit:profile.role === 'supervisor' && access.visibility === 'company'};
}

function ffSeat(role, users) {
  ffNeed(users.filter(u => u.active && u.role === role).length < 2, 'This company already has two active ' + FF_ROLE_NAMES[role].toLowerCase() + ' accounts.');
}

function ffKeepAdministrator(target, users) {
  ffNeed(target.role !== 'admin' || !target.active ||
    users.some(other => other.id !== target.id && other.role === 'admin' && other.active),
    'Keep at least one active administrator in the workspace.');
}

function ffInitialize(data, today, random) {
  ffNeed(data.company && data.owner && Array.isArray(data.team) && data.team.length <= 5, 'Complete the company and owner details.');
  const start = ffDate(data.company.booksStart);
  const company = ffProfile(data.company, data.company.base, start);
  ffNeed(start <= today, 'The start of the books cannot be in the future.');
  const users = [ffCreateUser({ ...data.owner, role: 'admin' }, [], random(), random())];
  for (const member of data.team) users.push(ffCreateUser(member, users, random(), random()));
  const accounts = ffChartOfAccounts();
  if (company.cashCustody) accounts.push(ffCustodyAccount(accounts));
  const logo = ffLogo(data.company.logo ?? '');
  return [
    { table: 'company', record: company },
    ...users.map(record => ({ table: 'users', record })),
    ...accounts.map(record => ({ table: 'accounts', record })),
    ...(logo ? [{table:'logo',record:logo}] : [])
  ];
}

function ffEntity(table, id, label) {
  ffNeed(typeof id === 'string' && ffHas(table, id), 'Choose an existing ' + label + '.');
  return table[id];
}

function ffRequirePostingAccount(account) {
  ffNeed(ffAccountEnabled(account), account.code + ' · ' + account.name + ' is disabled. Enable it in Chart of accounts.');
}

function ffPostingDate(value, company, today) {
  const date = ffDate(value);
  ffNeed(date >= company.booksStart, 'The entry date precedes the start of the books.');
  ffNeed(date > company.closedThrough, 'This accounting period is closed.');
  ffNeed(!today || date <= today, 'Choose a posting date on or before today in the company time zone.');
  return date;
}

function ffRate(state, code, date) {
  if (code === state.company.base) return {rate:1e8};
  const rates = Object.values(state.rates).filter(r => r.currency === code && r.date <= date);
  rates.sort((a, b) => b.date.localeCompare(a.date));
  ffNeed(rates.length > 0, 'Add a dated ' + code + ' exchange rate in Settings before posting.');
  return ffRateQuote(rates[0]);
}

function ffRateQuote(quote) {
  return quote.perBase ? {perBase:quote.perBase} : {rate:quote.rate};
}

function ffRecord(command, data, state, user, id, today, stamp, corrected = null) {
  if (command === 'journal.edit') return ffCorrectEntry(data,state,user,id,today,stamp);
  const company = state.company;
  const base = company.base;
  const digits = FF_CURRENCIES[base];
  const access = ffUserAccess(user);
  const changes = [];
  const save = (table, record) => changes.push({ table, record });
  const active = module => ffNeed(company.modules.includes(module), FF_MODULES[module][0] + ' is disabled in Company settings.');
  const account = (accountId, filter = () => true) => {
    const row = ffEntity(state.accounts, accountId, 'account');
    ffNeed(filter(row), 'This account is unavailable for the selected operation.');
    ffRequirePostingAccount(row);
    return row.id;
  };
  const cash = value => account(value, row => row.kind === 'cash' && ffCompanyCashAllowed(user,company,row.id));
  const ref = ffText(data.reference, 'Reference', 80);
  const memo = ffText(data.memo, 'Description', 500);
  const date = () => ffPostingDate(data.date, company, today);
  const money = (value, label = 'Amount', zero = false) => ffMoney(value, digits, label, zero);
  const projectId = () => {
    if (!data.projectId) return '';
    active('projects');
    ffNeed(ffProjectAllowed(access, data.projectId), 'Choose a project assigned to your account.');
    return ffEntity(state.projects, data.projectId, 'project').id;
  };
  function entryCurrency(day) {
    const currency = data.currency ?? base;
    ffNeed(company.currencies.includes(currency), 'Choose an enabled currency.');
    if (corrected?.date === day && corrected.exchange?.currency === currency) return corrected.exchange;
    return {currency, ...ffRate(state, currency, day)};
  }
  function ownEntry(journalId) {
    if (access.visibility === 'company') return;
    const row = state.journals[journalId];
    ffNeed(row && row.actorId === user.id && ffProjectAllowed(access, row.projectId), 'This entry is outside your access.');
  }
  function journal(kind, day, note, lines, options = {}) {
    const booked = options.reversalOf || options.cashLegs ? {lines} : ffBookCompanyCash(state,day,kind,lines,options);
    const filtered = booked.lines.filter(line => line.debit || line.credit);
    const total = ffSum(filtered.map(line => line.debit));
    ffNeed(filtered.length >= 2 && filtered.length <= 100 && total > 0 && total <= FF_MAX_MINOR &&
      total === ffSum(filtered.map(line => line.credit)), 'Debit and credit totals must balance.');
    ffNeed(filtered.every(line => Number.isSafeInteger(line.debit) && Number.isSafeInteger(line.credit) &&
      line.debit >= 0 && line.credit >= 0 && !!line.debit !== !!line.credit), 'Each journal row needs a valid debit or credit.');
    for (const line of filtered) {
      const postingAccount = ffEntity(state.accounts, line.account, 'account');
      ffRequirePostingAccount(postingAccount);
      if (!options.reversalOf && postingAccount.kind === 'cash') {
        ffNeed(ffCompanyCashAllowed(user,company,line.account), 'This company cash account is outside your posting access.');
      }
    }
    const row = {
      id, date: day, kind, reference: ref, memo: note, lines: filtered,
      actor: user.name, actorId: user.id, projectId: projectId(), stamp,
      ...options,...(booked.legs ? {cashLegs:booked.legs} : {})
    };
    save('journals', row);
    return row;
  }
  const debit = (account, amount) => ({account, debit: amount, credit: 0});
  const credit = (account, amount) => ({account, debit: 0, credit: amount});
  const pair = (target, source, amount) => [debit(target, amount), credit(source, amount)];
  function requireCustody() {
    ffNeed(company.cashCustody && state.accounts[FF_STAFF_CASH], 'Enable staff cash custody in Company settings.');
  }
  function custodyMovement(type, day, currency, amount, from, to, details) {
    return {id,type,date:day,stamp,actorId:user.id,currency,amount,from,to,reference:ref,memo,projectId:projectId(),...details};
  }
  function custodyJournal(kind, day, target, source, amount, movement, exchange, options = {}) {
    const handoff = movement.type === 'Allocate' || movement.type === 'Return';
    const lines = pair(target,source,handoff ? movement.book : amount).map(line => ({...line,original:movement.amount}));
    if (!handoff && source === FF_STAFF_CASH) {
      lines[1].credit = movement.book;
      const difference = amount - movement.book;
      if (difference > 0) lines.push(credit('fxGain',difference));
      if (difference < 0) lines.push(debit('fxLoss',-difference));
    }
    journal(kind,day,memo,lines,{exchange,custody:true,...(handoff ? {carryPreserved:true} : {}),...options});
  }
  function reverse(original, day, option) {
    ffNeed(day >= original.date && !original.reversedBy, 'Choose a date on or after the original entry. An entry can only be reversed once.');
    const cashLegs = ffCheckCashReversal(state,day,original);
    journal('Reversal', day, memo, original.lines.map(line => ({
      ...line, debit: line.credit, credit: line.debit
    })), { projectId: original.projectId, reversalOf: original.id,
      ...(original.operatingExpense ? {operatingExpense:original.operatingExpense} : {}),
      ...(original.exchange ? {exchange:original.exchange} : {}), ...(cashLegs ? {cashLegs} : {}), ...option });
    save('journals', {...original, reversedBy: id});
  }
  function move(product, quantity, value, day, reason) {
    ffNeed(day >= product.lastDate, 'Stock movements must follow the last movement for ' + product.name + '.');
    const qty = product.qty + quantity;
    const cost = product.value + value;
    ffNeed(qty >= 0 && qty <= 1e9 && cost >= 0 && cost <= FF_MAX_MINOR && (qty !== 0 || cost === 0), 'The movement would leave invalid stock for ' + product.name + '.');
    const row = {...product, qty, value: cost, lastDate: day, lastMove: id};
    save('products', row);
    const movementNumber = changes.filter(c => c.table === 'movements').length;
    save('movements', {id: id + '-' + movementNumber, operation: id, productId: product.id, date: day, quantity, value, reason, note: memo});
    return row;
  }

  if (command === 'company.save') {
    const updated = ffProfile(data, base, company.booksStart, company.closedThrough, company);
    for (const document of Object.values(state.documents)) {
      if (document.voidedDate || !document.open) continue;
      const module = document.type === 'Invoice' ? 'sales' : 'purchases';
      ffNeed(updated.modules.includes(module) && updated.currencies.includes(document.currency), 'Settle outstanding documents before disabling their module or currency.');
    }
    for (const balance of ffCustodyPositions(Object.values(state.custody)).values()) {
      ffNeed(!balance.amount || updated.currencies.includes(balance.currency), 'Clear staff cash balances before removing their currency.');
      ffNeed(!balance.amount || updated.cashCustody, 'Clear staff cash balances before turning off cash custody.');
    }
    if (company.currencies.some(currency=>!updated.currencies.includes(currency))) {
      for (const balance of ffCompanyPositions(state).values()) {
        ffNeed(!balance.amount || !company.currencies.includes(balance.currency) || updated.currencies.includes(balance.currency),
          'Clear company cash balances before removing their currency.');
      }
    }
    save('company', {...updated, periodReason:company.periodReason ?? ''});
    if (updated.cashCustody && !state.accounts[FF_STAFF_CASH]) save('accounts',ffCustodyAccount(state.accounts));
    if (data.logo !== undefined) save('logo',ffLogo(data.logo));
  } else if (command === 'user.create') {
    save('users', ffCreateUser(data, Object.values(state.users), id, id, state.projects,state.accounts));
  } else if (command === 'user.update' || command === 'user.delete') {
    const old = ffEntity(state.users, data.id, 'user');
    ffNeed(!old.deleted, 'This user account has been deleted.');
    ffNeed(data.revision === (old.revision ?? old.version),'Another administrator changed this user. Refresh and reopen the record.');
    const users = Object.values(state.users);
    if (command === 'user.delete') {
      ffKeepAdministrator(old, users);
      // Retain the actor's name and ID for journals and audits. Remove the
      // account from the roster and reserve no email address for sign-in.
      save('users', {id:old.id, name:old.name, role:old.role, active:false, deleted:true, version:id});
    } else {
      ffNeed(typeof data.active === 'boolean', 'Choose whether the user can sign in.');
      if (!data.active) ffKeepAdministrator(old, users);
      if (!old.active && data.active) ffSeat(old.role, users);
      const email = data.email === undefined ? old.email : ffEmail(data.email);
      ffNeed(!users.some(u => u.id !== old.id && u.email === email), 'That email already has an account.');
      const previous = ffUserAccess(old);
      // Older clients can still update their original supervisor checkbox.
      const legacy = data.access === undefined && old.role === 'supervisor' && !old.accessCustom &&
        typeof data.seeProfit === 'boolean'
          ? {...previous, visibility:data.seeProfit ? 'company' : 'own', projectIds:[]}
          : undefined;
      const permissions = ffConfiguredAccess(data.access ?? legacy, old, state.projects,state.accounts);
      const seeProfit = old.role === 'supervisor' && permissions.visibility === 'company';
      const changeAccess = old.active !== data.active || old.email !== email ||
        JSON.stringify(previous) !== JSON.stringify(permissions);
      save('users', {
        ...old, email, name:ffText(data.name, 'Full name', 100, true),
        active:data.active, seeProfit, access:permissions, accessCustom:old.accessCustom || data.access !== undefined,
        version:changeAccess ? id : old.version,revision:id
      });
    }
  } else if (command === 'account.create') {
    const code = ffText(data.code, 'Account code', 16, true).toUpperCase();
    ffNeed(/^[A-Z0-9][A-Z0-9.-]*$/.test(code) && !Object.values(state.accounts).some(a => a.code === code), 'Use a unique account code with letters, numbers, dots or hyphens.');
    ffNeed(FF_TYPES.includes(data.type) && (data.cash !== true || data.type === 'Asset'), 'Choose a valid account type. A cash account must be an asset.');
    const kind = data.cash === true ? 'cash' : '';
    const record = {id,code,name:ffText(data.name,'Account name',100,true),type:data.type,kind,system:false};
    save('accounts', kind === 'cash' ? {...record,...ffCashPolicy(data)} : record);
  } else if (command === 'account.update') {
    const old = ffEntity(state.accounts, data.id, 'account');
    ffNeed((old.version ?? '') === data.version, 'Another administrator changed this account. Refresh and reopen it.');
    ffNeed(typeof data.active === 'boolean', 'Choose whether the account is available for new entries.');
    const name = ffText(data.name, 'Account name', 100, true);
    if (ffAccountEnabled(old) && !data.active) ffRequireEmptyAccount(state,old);
    const policy = old.kind === 'cash' ? ffCashPolicy(data,old) : {};
    save('accounts', {...old,...policy,name,active:data.active,version:id});
  } else if (command === 'period.close') {
    const through = ffDate(data.through);
    ffNeed(through === ffMonthEnd(through.slice(0, 7)) && through > company.closedThrough &&
      through >= company.booksStart && through <= today, 'Choose the last day of a completed month after the current lock date.');
    ffNeed(ref.length >= 3, 'Enter a closing reference or reason.');
    save('company', {...company, closedThrough:through, periodReason:ref});
  } else if (command === 'period.reopen') {
    const through = data.through ? ffDate(data.through) : '';
    ffNeed(company.closedThrough && (!through || (through === ffMonthEnd(through.slice(0,7)) &&
      through >= company.booksStart && through < company.closedThrough)), 'Choose an earlier closed month or unlock all periods.');
    ffNeed(ref.length >= 3, 'Enter a reason for reopening.');
    save('company', {...company, closedThrough:through, periodReason:ref});
  } else if (command === 'rate.add') {
    const day = ffDate(data.date);
    const currency = data.currency;
    ffNeed(currency !== base && company.currencies.includes(currency), 'Choose an enabled foreign currency.');
    const key = currency + ':' + day;
    ffNeed(!state.rates[key], 'A rate already exists for that currency and date.');
    const perBase = data.perBase !== undefined;
    const rate = ffMoney(perBase ? data.perBase : data.rate, 8, 'Exchange rate');
    ffNeed(rate <= 900000000000, 'The rate exceeds the supported range.');
    save('rates', {id:key,date:day,currency,...(perBase ? {perBase:rate} : {rate})});
  } else if (command === 'contact.save') {
    ffNeed(company.contactsEnabled !== false, 'The contact directory is disabled in Company settings.');
    function contact(kind) {
      ffNeed(['Customer','Supplier','Both'].includes(kind), 'Choose a contact type.');
      return kind;
    }
    const key = data.id ? ffEntity(state.contacts, data.id, 'contact').id : id;
    save('contacts', {
      id: key, type: contact(data.type), name: ffText(data.name, 'Contact name', 120, true),
      email: data.email ? ffEmail(data.email) : '', phone: ffText(data.phone, 'Phone', 45),
      address: ffText(data.address, 'Address', 250), taxId: ffText(data.taxId, 'Tax ID', 60)
    });
  } else if (command === 'project.add') {
    active('projects');
    const code = ffText(data.code, 'Project code', 24, true).toUpperCase();
    ffNeed(!Object.values(state.projects).some(p => p.code === code), 'Use a unique project code.');
    save('projects', {id, code, name: ffText(data.name, 'Project name', 100, true), memo});
  } else if (command === 'budget.save') {
    active('budgets');
    const month = ffDate(data.month + '-01').slice(0, 7);
    const target = account(data.account, a => a.type === 'Expense');
    const project = projectId();
    save('budgets', { id: [month,target,project].join(':'), month, account: target, projectId: project, amount: money(data.amount, 'Budget', true), memo });
  } else if (command === 'custody.move') {
    requireCustody();
    ffRequirePostingAccount(state.accounts[FF_STAFF_CASH]);
    const day = date();
    const {type,currency} = data;
    ffNeed(['Handoff','Allocate','Return'].includes(type) && company.currencies.includes(currency), 'Choose a valid cash movement and enabled currency.');
    const amount = ffMoney(data.amount,FF_CURRENCIES[currency],'Amount');
    ffNeed(ref, 'Enter a unique cash movement reference.');
    const history = Object.values(state.custody);
    ffNeed(!history.some(row => row.type === type && (type !== 'Handoff' || row.from === user.id) &&
      row.reference.toLowerCase() === ref.toLowerCase()), 'This cash movement reference has already been recorded.');
    if (type === 'Handoff') {
      ffNeed(ffCustodyRecipients(state.users,user).some(person => person.id === data.person), 'Only the sender can record a transfer to an eligible staff member below their role.');
      const movement = custodyMovement(type,day,currency,amount,user.id,data.person,{});
      movement.book = ffCustodyBook(state,movement);
      // Both balances change in one Sheet event. The company still holds the same cash.
      save('custody',movement);
    } else {
      ffNeed(user.role === 'admin', 'Only administrators can move cash between company accounts and staff.');
      const allocate = type === 'Allocate';
      const person = ffEntity(state.users,data.person,'staff member');
      ffNeed(!allocate || person.active, 'Choose an active recipient.');
      const location = cash(data.cash);
      const label = state.accounts[location].name;
      const exchange = entryCurrency(day);
      const converted = ffConvert(amount,currency,base,exchange);
      ffNeed(converted > 0, 'The amount rounds to zero in the base currency.');
      const movement = custodyMovement(type,day,currency,amount,allocate ? '' : person.id,allocate ? person.id : '',
        {companyAccount:location,externalFrom:label,externalTo:label});
      let carry = converted;
      if (allocate) {
        const balance = ffCompanyPositions(state,day).get(location + '/' + currency);
        ffNeed(balance && balance.amount >= amount,'The company account has insufficient recorded cash in ' + currency + ' on this date.');
        carry = ffRoundRatio(balance.book,amount,balance.amount);
        ffNeed(carry > 0,'This cash has no positive carrying value. Review its exchange and opening balances.');
      }
      movement.book = ffCustodyBook(state,movement,carry);
      custodyJournal(allocate ? 'Cash allocated to staff' : 'Cash returned by staff',day,
        allocate ? FF_STAFF_CASH : location,allocate ? location : FF_STAFF_CASH,converted,movement,exchange);
      save('custody',movement);
    }
  } else if (command === 'custody.reverse') {
    requireCustody();
    const original = ffEntity(state.custody,data.id,'cash movement');
    ffNeed(!original.receivedCurrency, 'Reverse conversions from Currency exchange.');
    ffNeed(user.id === original.actorId || user.role === 'admin' && original.type !== 'Handoff',
      'Only the sender can reverse this staff transfer.');
    ffNeed(!original.reversalOf && !original.reversedBy && memo.length >= 3, 'Choose an unreversed movement and enter the reason.');
    const day = date();
    ffNeed(day >= original.date, 'Choose a date on or after the original cash movement.');
    const positions = ffCustodyPositions(Object.values(state.custody));
    ffNeed([original.from,original.to].every(holder => !holder || positions.get(holder + '/' + original.currency)?.last === original.id),
      'Only the latest movement for the affected staff cash balances can be reversed.');
    if (original.type === 'Return') ffNeed(ffCompanyCash(state,original.companyAccount,original.currency,day) >= original.amount,
      'The company account has insufficient cash to reverse this return.');
    const posting = state.journals[original.id];
    if (posting) reverse(posting, day, {custody:true});
    save('custody',{...original,reversedBy:id});
    save('custody',{...original,id,date:day,stamp,actorId:user.id,type:'Reversal',from:original.to,to:original.from,
      externalFrom:original.externalTo,externalTo:original.externalFrom,memo,reversalOf:original.id});
  } else if (command === 'currency.exchange') {
    const day = date();
    ffNeed(day <= today, 'Choose an exchange date on or before today.');
    const {account:location,fromCurrency,toCurrency} = data;
    ffExchangeAccess(state,user,location);
    ffNeed(fromCurrency !== toCurrency && company.currencies.includes(fromCurrency) && company.currencies.includes(toCurrency),
      'Choose two different enabled currencies.');
    const fromAmount = ffMoney(data.amount,FF_CURRENCIES[fromCurrency],'Amount to exchange');
    const transactionRate = data.transactionRate === undefined || data.transactionRate === '' ? 0 :
      ffMoney(data.transactionRate,8,'Exchange rate');
    const previous = corrected?.conversion;
    const reuse = corrected?.date === day && previous?.fromCurrency === fromCurrency && previous.toCurrency === toCurrency &&
      (previous.transactionRate ?? 0) === transactionRate;
    const fromRate = reuse ? previous.fromRate :
      transactionRate && toCurrency === base ? {rate:transactionRate} : ffRate(state,fromCurrency,day);
    const toRate = reuse ? previous.toRate :
      transactionRate && fromCurrency === base ? {perBase:transactionRate} : ffRate(state,toCurrency,day);
    const toAmount = transactionRate ? ffAmountAtExchangeRate(fromAmount,fromCurrency,toCurrency,transactionRate) :
      ffExchangeAmount(fromAmount,fromCurrency,toCurrency,fromRate,toRate);
    const toBook = transactionRate && fromCurrency === base ? fromAmount : ffConvert(toAmount,toCurrency,base,toRate);
    ffNeed(toAmount > 0 && toBook > 0, 'This exchange rounds to zero. Enter a larger amount.');
    const personal = location === FF_STAFF_CASH;
    let fromBook;
    if (personal) {
      const movement = custodyMovement('Exchange',day,fromCurrency,fromAmount,user.id,user.id,
        {receivedCurrency:toCurrency,receivedAmount:toAmount,receivedBook:toBook});
      fromBook = ffCustodyBook(state,movement);
      save('custody',{...movement,book:fromBook});
    } else {
      const positions = ffCompanyPositions(state);
      const source = positions.get(location+'/'+fromCurrency);
      const target = positions.get(location+'/'+toCurrency);
      ffNeed(day >= (source?.date ?? '') && day >= (target?.date ?? ''),
        'Choose a date on or after the latest activity in both currencies for this account.');
      ffNeed(source && source.amount >= fromAmount, 'There is not enough ' + fromCurrency + ' in this account.');
      ffNeed((target?.amount ?? 0) + toAmount <= FF_MAX_MINOR, 'The receiving balance would exceed the supported amount.');
      const portion = ffRoundRatio(fromAmount,Math.abs(source.book),source.amount);
      fromBook = source.book < 0 ? -portion : portion;
    }
    const converted = [
      {...debit(location,toBook),currency:toCurrency,original:toAmount},
      {...(fromBook < 0 ? debit(location,-fromBook) : credit(location,fromBook)),currency:fromCurrency,original:fromAmount}
    ];
    const difference = toBook-fromBook;
    if (difference > 0) converted.push(credit('fxGain',difference));
    if (difference < 0) converted.push(debit('fxLoss',-difference));
    journal('Currency exchange',day,memo,converted,{custody:personal,
      conversion:{account:location,fromCurrency,toCurrency,fromAmount,toAmount,fromBook,toBook,fromRate,toRate,
        ...(transactionRate ? {transactionRate} : {})}});
  } else if (command === 'currency.reverse') {
    const original = ffEntity(state.journals,data.id,'currency exchange');
    const trade = original.conversion;
    ffNeed(trade && !original.reversalOf && !original.reversedBy && memo.length >= 3,
      'Choose an unreversed currency exchange and enter the reason.');
    ffExchangeAccess(state,user,trade.account,original);
    const day = date();
    ffNeed(day >= original.date && day <= today, 'Choose a reversal date from the original date through today.');
    const personal = trade.account === FF_STAFF_CASH;
    const positions = personal ? ffCustodyPositions(Object.values(state.custody)) : ffCompanyPositions(state);
    const key = personal ? user.id : trade.account;
    const currencies = [trade.fromCurrency,trade.toCurrency];
    ffNeed(currencies.every(code=>company.currencies.includes(code)), 'Enable both currencies before reversing this exchange.');
    ffNeed(currencies.every(code=>positions.get(key+'/'+code)?.last === original.id),
      'Only the latest activity in both currencies can be reversed.');
    reverse(original,day,{custody:personal,conversion:trade});
    if (personal) {
      const movement = ffEntity(state.custody,original.id,'cash movement');
      save('custody',{...movement,reversedBy:id});
      save('custody',{...movement,id,date:day,stamp,type:'Exchange reversal',memo,reversalOf:original.id,
        currency:trade.toCurrency,amount:trade.toAmount,book:trade.toBook,
        receivedCurrency:trade.fromCurrency,receivedAmount:trade.fromAmount,receivedBook:trade.fromBook});
    }
  } else if (command === 'cash.clearResidual') {
    const day = date();
    const location = cash(data.account);
    const currency = data.currency;
    const balance = ffCompanyPositions(state).get(location + '/' + currency);
    ffNeed(currency !== base && balance && balance.amount === 0 && balance.book !== 0 && day >= balance.date,
      'Choose a zero foreign-currency holding with a remaining book value.');
    ffNeed(memo.length >= 3,'Enter the reason for this valuation adjustment.');
    const book = -balance.book;
    journal('Currency valuation',day,memo,book > 0 ? pair(location,'fxGain',book) : pair('fxLoss',location,-book),
      {cashLegs:[{account:location,currency,amount:0,book}]});
  } else if (command === 'cash.post') {
    const day = date();
    const exchange = entryCurrency(day);
    const original = ffMoney(data.amount, FF_CURRENCIES[exchange.currency], 'Amount');
    const amount = ffConvert(original, exchange.currency, base, exchange);
    ffNeed(amount > 0, 'This amount rounds to zero in the base currency.');
    const staffCash = data.cash === FF_STAFF_CASH;
    if (staffCash) {
      requireCustody();
      ffNeed(data.type === 'Income' || data.type === 'Expense', 'Record staff transfers from Cash in hand.');
    }
    const location = staffCash ? FF_STAFF_CASH : cash(data.cash);
    const post = (kind, target, source, options = {}) => {
      if (!staffCash) {
        journal(kind,day,memo,pair(target,source,amount).map(line => ({...line,original})),{exchange,...options});
        return;
      }
      const incoming = target === FF_STAFF_CASH;
      if (incoming && ref) {
        const credited = Object.values(state.custody).some(row => row.to === user.id &&
          (row.type === 'Handoff' || row.type === 'Allocate') && !row.reversedBy && row.currency === exchange.currency &&
          row.amount === original && row.reference.toLowerCase() === ref.toLowerCase());
        ffNeed(!credited, 'That transfer already credited your cash in hand.');
      }
      const movement = custodyMovement(incoming ? 'Income' : 'Expense',day,exchange.currency,original,
        incoming ? '' : user.id,incoming ? user.id : '',
        {externalFrom:state.accounts[source].name,externalTo:state.accounts[target].name});
      movement.book = ffCustodyBook(state,movement,amount);
      custodyJournal(kind,day,target,source,amount,movement,exchange,options);
      save('custody',movement);
    };
    if (data.type === 'Transfer') {
      const other = cash(data.other);
      ffNeed(location !== other, 'Select two different accounts.');
      post('Transfer', other, location);
    } else if (data.type === 'Income') {
      const source = account(data.other, a => (a.id !== 'sales' || ffSellsProducts(company)) &&
        (a.type === 'Revenue' || a.type === 'Equity' || a.type === 'Liability' && a.kind !== 'control'));
      post('Income', location, source);
    } else if (data.type === 'Expense') {
      const target = account(data.other, a => a.kind === '' && ['Expense','Liability','Asset','Equity'].includes(a.type));
      const options = target === 'opex' ? {operatingExpense:ffOperatingExpense(data,company.sector)} : {};
      post('Payment', target, location, options);
    } else {
      throw new FinanceError('Choose an income, payment or transfer entry.');
    }
  } else if (command === 'journal.post' || command === 'opening.post') {
    const opening = command === 'opening.post';
    const day = opening ? ffPostingDate(company.booksStart, company, today) : date();
    const exchange = entryCurrency(day);
    ffNeed(Array.isArray(data.lines) && data.lines.length >= 2 && data.lines.length <= 30, 'Enter between 2 and 30 journal rows.');
    const inputLines = data.lines.map(line => {
      const target = account(line.account,a=>ffManualAccount(a) && (a.kind !== 'cash' || ffCompanyCashAllowed(user,company,a.id)));
      ffNeed(['Debit','Credit'].includes(line.side), 'Choose Debit or Credit.');
      return {target, side:line.side, original:ffMoney(line.amount, FF_CURRENCIES[exchange.currency], 'Amount')};
    });
    const totals = {Debit:0,Credit:0};
    for (const line of inputLines) totals[line.side] += line.original;
    ffNeed(totals.Debit === totals.Credit && totals.Debit <= FF_MAX_MINOR, 'Debit and credit totals must balance in the entry currency.');

    // Convert the running total of each side, allocating rounding differences
    // within that side so the final base-currency totals stay balanced.
    const originalTotals = {Debit:0,Credit:0};
    const baseTotals = {Debit:0,Credit:0};
    const lines = inputLines.map(line => {
      originalTotals[line.side] += line.original;
      const converted = ffConvert(originalTotals[line.side], exchange.currency, base, exchange);
      const amount = converted - baseTotals[line.side];
      baseTotals[line.side] = converted;
      ffNeed(amount > 0, 'A journal line rounds to zero in the base currency. Combine the small amounts before posting.');
      const posting = line.side === 'Debit' ? debit(line.target, amount) : credit(line.target, amount);
      return {...posting, original:line.original};
    });
    journal(opening ? 'Opening balance' : 'Journal', day, memo, lines, {exchange,entryLines:inputLines});
  } else if (command === 'journal.reverse') {
    ownEntry(data.id);
    const original = ffEntity(state.journals, data.id, 'journal');
    ffNeed(!original.conversion, 'Reverse conversions from Currency exchange.');
    ffNeed(!original.custody, 'Reverse staff cash movements from Cash in hand.');
    ffNeed(['Income','Payment','Transfer','Journal','Opening balance','Payroll','Currency valuation'].includes(original.kind),
      'Reverse this entry using its source module or post a documented adjustment.');
    ffNeed(memo.length >= 3, 'Enter the reason for reversal.');
    reverse(original, date(), {});
  } else if (command === 'journal.review') {
    const original = ffEntity(state.journals, data.id, 'journal');
    ffNeed(ffJournalReview(state,user,original).reviewable, 'This entry is outside your review access.');
    ffNeed(['Reviewed','Flagged','Resolved'].includes(data.status), 'Choose a review status.');
    ffNeed(data.status !== 'Flagged' || memo.length >= 3, 'Add a reason when flagging an entry.');
    ffNeed(data.status !== 'Resolved' || memo.length >= 3, 'Add a reason when resolving an entry.');
    save('reviews', {id, journalId: original.id, status: data.status, memo, author: user.name, stamp});
  } else if (command === 'product.add') {
    active('inventory');
    const sku = ffText(data.sku, 'SKU', 32, true).toUpperCase();
    ffNeed(!Object.values(state.products).some(p => p.sku === sku), 'This SKU already exists.');
    save('products', {id, sku, name: ffText(data.name, 'Product name', 100, true),
      unit: ffText(data.unit, 'Unit', 25, true), qty: 0, value: 0, lastDate: '', lastMove: ''});
  } else if (command === 'stock.adjust') {
    active('inventory');
    const product = ffEntity(state.products, data.id, 'product');
    const day = date();
    const qty = ffInt(data.quantity, 1, 1000000, 'Quantity');
    ffNeed(memo.length >= 3, 'Enter a reason for the stock adjustment.');
    if (data.type === 'Add') {
      const cost = money(data.value, 'Total stock value', true);
      const source = account(data.offset, a => a.kind === '' && ['Equity','Revenue','Expense'].includes(a.type));
      move(product, qty, cost, day, 'Adjustment in');
      if (cost) journal('Inventory adjustment', day, memo, pair('stock', source, cost));
    } else {
      ffNeed(data.type === 'Remove' && qty <= product.qty, 'Quantity exceeds the available stock.');
      const cost = ffRoundRatio(product.value, qty, product.qty);
      move(product, -qty, -cost, day, 'Adjustment out');
      if (cost) journal('Inventory adjustment', day, memo, pair('cogs', 'stock', cost));
    }
  } else if (command === 'stock.build') {
    active('production');
    const day = date();
    const finished = ffEntity(state.products, data.id, 'finished product');
    const quantity = ffInt(data.quantity, 1, 1000000, 'Finished quantity');
    ffNeed(Array.isArray(data.components) && data.components.length >= 1 && data.components.length <= 20,
      'Add one to twenty components.');
    const seen = new Set([finished.id]);
    let cost = 0;
    for (const line of data.components) {
      const component = ffEntity(state.products, line.id, 'component');
      const count = ffInt(line.quantity, 1, 1000000, 'Component quantity');
      ffNeed(!seen.has(component.id) && count <= component.qty, 'Use a distinct component with enough stock.');
      seen.add(component.id);
      const value = ffRoundRatio(component.value, count, component.qty);
      cost += value;
      move(component, -count, -value, day, 'Assembly consumption');
    }
    move(finished, quantity, cost, day, 'Assembly output');
  } else if (command === 'document.post') {
    const day = date();
    const invoice = data.type === 'Invoice';
    ffNeed(invoice || data.type === 'Bill', 'Choose an invoice or bill.');
    active(invoice ? 'sales' : 'purchases');
    const partyType = invoice ? 'Customer' : 'Supplier';
    const contact = company.contactsEnabled === false ?
      {id:'',type:partyType,name:ffText(data.partyName,partyType+' name',120,true),email:'',phone:'',address:'',taxId:''} :
      ffEntity(state.contacts,data.contactId,partyType.toLowerCase());
    ffNeed(contact.type === 'Both' || contact.type === partyType, 'Choose a contact for this document type.');
    const currency = data.currency;
    ffNeed(company.currencies.includes(currency), 'Choose an enabled currency.');
    const prior = corrected && state.documents[corrected.id];
    const rate = prior?.date === day && prior.currency === currency ? ffRateQuote(prior) : ffRate(state, currency, day);
    const due = ffDate(data.due);
    ffNeed(due >= day, 'The due date must be on or after the document date.');
    ffNeed(Array.isArray(data.lines) && data.lines.length >= 1 && data.lines.length <= 20, 'Add one to twenty invoice or bill lines.');
    const number = ffText(data.number, invoice ? 'Invoice number' : 'Bill number', 40, true);
    const predecessors = new Set();
    for (let previous=corrected; previous; previous=state.journals[previous.correction?.originalId]) predecessors.add(previous.id);
    const duplicate = Object.values(state.documents).some(doc => !predecessors.has(doc.id) && doc.type === data.type &&
      doc.number.toLowerCase() === number.toLowerCase() && (invoice || (doc.contactId && contact.id ?
        doc.contactId === contact.id : doc.party.name.toLowerCase() === contact.name.toLowerCase())));
    ffNeed(!duplicate, 'This document number already exists.');
    const lines = [];
    const postings = [];
    const stock = [];
    const seenProducts = new Set();
    let baseTotal = 0;
    let originalTotal = 0;
    for (const line of data.lines) {
      const quantity = ffInt(line.quantity, 1, 1000000, 'Quantity');
      const description = ffText(line.description, 'Line description', 200, !line.productId);
      const unitPrice = ffMoney(line.unitPrice, FF_CURRENCIES[currency], 'Unit price');
      const net = ffRoundRatio(unitPrice, quantity, 1);
      const taxRate = ffMoney(line.taxRate || '0', 2, 'Tax percentage', true);
      ffNeed(taxRate <= 10000, 'Enter a tax rate between 0% and 100%.');
      if (taxRate) active('tax');
      const tax = ffRoundRatio(net, taxRate, 10000);
      const baseNet = ffConvert(net, currency, base, rate);
      const baseTax = ffConvert(tax, currency, base, rate);
      ffNeed(baseNet > 0, 'A line rounds to zero in the base currency.');
      let target;
      let product;
      if (line.productId) {
        active('inventory');
        product = ffEntity(state.products, line.productId, 'product');
        ffNeed(!seenProducts.has(product.id), 'Combine the same product into one document line.');
        seenProducts.add(product.id);
        if (invoice) {
          ffNeed(quantity <= product.qty, 'Insufficient stock for ' + product.name + '.');
          const cost = ffRoundRatio(product.value, quantity, product.qty);
          move(product, -quantity, -cost, day, 'Invoice shipment');
          stock.push({id: product.id, qty: -quantity, value: -cost});
          if (cost) postings.push(...pair('cogs', 'stock', cost));
        } else {
          move(product, quantity, baseNet, day, 'Bill receipt');
          stock.push({id: product.id, qty: quantity, value: baseNet});
        }
        target = invoice ? 'sales' : 'stock';
      } else {
        target = account(line.account, a => a.kind === '' && a.type === (invoice ? 'Revenue' : 'Expense'));
      }
      postings.push(invoice ? credit(target, baseNet) : debit(target, baseNet));
      if (baseTax) postings.push(invoice ? credit('taxDue', baseTax) : debit('taxCredit', baseTax));
      baseTotal += baseNet + baseTax;
      originalTotal += net + tax;
      lines.push({description: description || product.name, productId: product?.id ?? '', quantity, unitPrice, net, taxRate, tax, account: target});
    }
    ffNeed(originalTotal <= FF_MAX_MINOR && baseTotal <= FF_MAX_MINOR, 'This document total exceeds the allowed range.');
    postings.push(invoice ? debit('ar', baseTotal) : credit('ap', baseTotal));
    journal(data.type, day, memo, postings, {documentId: id, reference: number});
    const {name, legalName, address, contact:email, phone, registration, taxId} = company;
    save('documents', {
      issuer:{name,legalName,address,contact:email,phone,registration,taxId},
      id, type: data.type, contactId: contact.id, party: contact, number, date: day, due, currency, ...rate, lines, memo, projectId: projectId(),
      total: originalTotal, totalBase: baseTotal, baseOpen: baseTotal, open: originalTotal, stock
    });
  } else if (command === 'document.pay') {
    ownEntry(data.id);
    const doc = ffEntity(state.documents, data.id, 'document');
    const invoice = doc.type === 'Invoice';
    active(invoice ? 'sales' : 'purchases');
    const day = date();
    const activity = ffSettlements(state, doc.id);
    ffNeed(!doc.voidedDate && doc.open > 0 && day >= ffLatestActivity(doc, activity), 'Choose an open document and a date on or after its latest activity.');
    const receipt = ffMoney(data.amount, FF_CURRENCIES[doc.currency], 'Settlement amount');
    ffNeed(receipt <= doc.open, 'The settlement exceeds the outstanding amount.');
    const basis = receipt === doc.open ? doc.baseOpen : Math.min(Math.max(doc.baseOpen - 1, 0), ffRoundRatio(doc.baseOpen, receipt, doc.open));
    const prior = corrected && state.settlements[corrected.id];
    const rate = prior?.date === day ? ffRateQuote(prior) : ffRate(state, doc.currency, day);
    const actual = ffConvert(receipt, doc.currency, base, rate);
    ffNeed(actual > 0, 'The settlement rounds to zero. Enter a larger amount.');
    const bank = cash(data.cash);
    const cashLine = {...(invoice ? debit(bank,actual) : credit(bank,actual)),currency:doc.currency,original:receipt};
    const lines = invoice ? [cashLine,credit('ar',basis)] : [debit('ap',basis),cashLine];
    const net = invoice ? actual - basis : basis - actual;
    if (net > 0) lines.push(credit('fxGain', net));
    if (net < 0) lines.push(debit('fxLoss', -net));
    journal(invoice ? 'Customer receipt' : 'Supplier payment', day, memo, lines, {documentId: doc.id, projectId: doc.projectId});
    save('documents', {...doc, open: doc.open - receipt, baseOpen: doc.baseOpen - basis});
    save('settlements', {id, documentId:doc.id, amount:receipt, historicalBase:basis, actualBase:actual, date:day, ...rate});
  } else if (command === 'document.unpay') {
    ownEntry(data.id);
    const doc = ffEntity(state.documents, data.id, 'document');
    active(doc.type === 'Invoice' ? 'sales' : 'purchases');
    const day = date();
    const history = ffSettlements(state, doc.id);
    const current = history.filter(payment => !payment.reversedDate);
    const payment = current[current.length - 1];
    ffNeed(!doc.voidedDate && payment && day >= ffLatestActivity(doc, history) && memo.length >= 3,
      'Choose a current settlement, a date on or after the document’s latest activity, and a reason.');
    reverse(state.journals[payment.id], day, {documentId:doc.id});
    save('settlements', {...payment, reversedDate:day, reversalId:id});
    save('documents', {...doc, open:doc.open + payment.amount, baseOpen:doc.baseOpen + payment.historicalBase});
  } else if (command === 'document.void') {
    ownEntry(data.id);
    const doc = ffEntity(state.documents, data.id, 'document');
    active(doc.type === 'Invoice' ? 'sales' : 'purchases');
    const history = ffSettlements(state,doc.id);
    const day = date();
    ffNeed(!doc.voidedDate && history.every(payment => payment.reversedDate) && day >= ffLatestActivity(doc,history),
      'Reverse any remaining settlements before voiding. Use a date on or after the document’s latest activity.');
    ffNeed(memo.length >= 3, 'Enter the reason for voiding this document.');
    for (const line of doc.stock) {
      const product = ffEntity(state.products, line.id, 'product');
      ffNeed(product.lastMove === doc.id, 'Later stock movements prevent voiding ' + product.name + '.');
      move(product, -line.qty, -line.value, day, 'Document void');
    }
    reverse(state.journals[doc.id], day, {documentId: doc.id});
    save('documents', {...doc, voidedDate: day, open: 0, baseOpen: 0});
  } else if (command === 'reconciliation.post') {
    active('bank');
    const bank = cash(data.account);
    const through = ffDate(data.through);
    const history = Object.values(state.reconciliations).filter(r => r.account === bank)
      .sort((a, b) => b.through.localeCompare(a.through));
    ffNeed(through >= company.booksStart && through <= today && (!history.length || through > history[0].through),
      'Set a statement date after the previous reconciliation and on or before today.');
    const cleared = new Set(history.flatMap(r => r.lines));
    ffNeed(Array.isArray(data.lines) && data.lines.length <= 250 && new Set(data.lines).size === data.lines.length,
      'Choose up to 250 distinct statement entries.');
    const balance = ffMoney(data.balance, digits, 'Statement ending balance', true, true);
    let total = history[0]?.balance ?? 0;
    for (const key of data.lines) {
      ffNeed(typeof key === 'string' && !cleared.has(key), 'A selected entry has already been reconciled.');
      const [journalId, index] = key.split(':');
      const item = ffEntity(state.journals, journalId, 'statement entry');
      const indexNumber = ffInt(index, 0, 99, 'Line number');
      const line = item.lines[indexNumber];
      ffNeed(key === journalId + ':' + indexNumber && line?.account === bank && item.date <= through,
        'A selected entry is outside this statement.');
      total += line.debit - line.credit;
    }
    ffNeed(total === balance, 'The selected entries do not match the statement balance.');
    save('reconciliations', {id, account: bank, through, balance, lines: data.lines, memo, reference: ref});
  } else if (command === 'asset.buy') {
    active('assets');
    const day = date();
    const cost = money(data.cost, 'Acquisition cost');
    const salvage = money(data.salvage, 'Residual value', true);
    ffNeed(salvage < cost, 'Residual value must be below the cost.');
    const months = ffInt(data.months, 1, 600, 'Useful life in months');
    const name = ffText(data.name, 'Asset name', 120, true);
    journal('Asset acquisition', day, name, pair('ppe', cash(data.cash), cost));
    save('assets', {id, name, date: day, cost, salvage, months, depreciated: 0, monthsPosted: 0, lastDate: day, projectId: projectId()});
  } else if (command === 'asset.depreciate') {
    active('assets');
    const asset = ffEntity(state.assets, data.id, 'asset');
    const day = date();
    ffNeed(day === ffMonthEnd(day.slice(0, 7)) && day <= today && !asset.disposed && day > asset.lastDate, 'Choose a completed month for an active asset.');
    const monthIndex = d => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
    const monthsPosted = Math.min(asset.months, monthIndex(day) - monthIndex(asset.date));
    ffNeed(monthsPosted > asset.monthsPosted, 'There is no depreciation due through this month.');
    const depreciated = ffRoundRatio(asset.cost - asset.salvage, monthsPosted, asset.months);
    if (depreciated > asset.depreciated) {
      journal('Depreciation', day, asset.name, pair('dep','accDep',depreciated - asset.depreciated), {projectId: asset.projectId});
    }
    save('assets', {...asset, monthsPosted, depreciated, lastDate: day});
  } else if (command === 'asset.dispose') {
    active('assets');
    const asset = ffEntity(state.assets, data.id, 'asset');
    const day = date();
    ffNeed(!asset.disposed && day >= asset.lastDate && memo.length >= 3, 'Choose an active asset, a valid date and a reason.');
    const proceeds = money(data.proceeds, 'Disposal proceeds', true);
    const lines = [credit('ppe', asset.cost), debit('accDep', asset.depreciated)];
    if (proceeds) lines.push(debit(cash(data.cash), proceeds));
    const net = proceeds - (asset.cost - asset.depreciated);
    if (net > 0) lines.push(credit('fxGain', net));
    if (net < 0) lines.push(debit('fxLoss', -net));
    journal('Asset disposal', day, asset.name + ' · ' + memo, lines, {projectId: asset.projectId});
    save('assets', {...asset, disposed: day, proceeds, lastDate: day});
  } else if (command === 'payroll.post') {
    active('payroll');
    const day = date();
    const gross = money(data.gross, 'Gross pay');
    const deductions = money(data.deductions, 'Deductions', true);
    ffNeed(deductions < gross, 'Deductions must be less than gross pay.');
    ffNeed(ref.length > 0, 'Add the payroll period or payroll run reference.');
    journal('Payroll', day, memo, [debit('payroll', gross), credit(cash(data.cash), gross - deductions), credit('payrollDue', deductions)]);
  } else {
    throw new FinanceError('This action is unavailable.');
  }
  return changes;
}

function ffEditableEntry(state, user, journal) {
  const access = ffUserAccess(user);
  if (user.role !== 'finance' || !access.postEntries || journal.actorId !== user.id ||
    !ffProjectAllowed(access,journal.projectId) || journal.reversalOf || journal.reversedBy ||
    journal.date <= state.company.closedThrough) return null;

  const {id,kind,date,reference,memo,projectId} = journal;
  const currency = journal.exchange?.currency ?? state.company.base;
  const entry = {date,reference,memo,projectId,currency};
  const decimal = (amount,code=currency) => (amount / 10 ** FF_CURRENCIES[code]).toFixed(FF_CURRENCIES[code]);
  const companyCash = line => state.accounts[line.account]?.kind === 'cash';
  const location = journal.lines.find(companyCash);
  if (['Income','Payment','Transfer'].includes(kind)) {
    const incoming = kind === 'Income';
    const movement = state.custody[id];
    const leg = journal.cashLegs?.find(row=>incoming ? row.amount > 0 : row.amount < 0);
    const cash = journal.custody ? FF_STAFF_CASH : leg?.account ??
      journal.lines.find(line=>companyCash(line) && (incoming ? line.debit : line.credit))?.account;
    const other = kind === 'Transfer' ? journal.cashLegs?.find(row=>row.amount > 0)?.account ??
      journal.lines.find(line=>companyCash(line) && line.debit)?.account : journal.lines.find(line=>line.account !== cash)?.account;
    const amount = movement?.amount ?? (leg ? Math.abs(leg.amount) : location?.original ??
      (location ? location.debit + location.credit : 0));
    if (!cash || !other || !amount || journal.custody && !movement) return null;
    const type = kind === 'Payment' ? 'Expense' : kind;
    return {action:'cash.post',reverse:journal.custody ? 'custody.reverse' : 'journal.reverse',fields:{...entry,type,cash,other,
      amount:decimal(amount),expenseType:journal.operatingExpense?.id,expenseTypeDetail:journal.operatingExpense?.detail}};
  }
  if (kind === 'Journal') {
    const original = journal.entryLines ?? journal.lines.filter(line=>!journal.exchange || line.original !== undefined)
      .map(line=>({target:line.account,side:line.debit ? 'Debit' : 'Credit',original:line.original ?? (line.debit + line.credit)}));
    const lines = original.map(line=>({account:line.target,side:line.side,amount:decimal(line.original)}));
    return {action:'journal.post',reverse:'journal.reverse',fields:{...entry,lines}};
  }
  if (kind === 'Payroll' && location) {
    return {action:'payroll.post',reverse:'journal.reverse',fields:{...entry,cash:location.account,
      gross:decimal(journal.lines.find(line=>line.account==='payroll').debit),
      deductions:decimal(journal.lines.find(line=>line.account==='payrollDue')?.credit ?? 0)}};
  }
  if (journal.conversion && access.exchangeOwnCash) {
    const {account,fromCurrency,toCurrency,fromAmount,transactionRate} = journal.conversion;
    return {action:'currency.exchange',reverse:'currency.reverse',fields:{...entry,account,fromCurrency,toCurrency,
      amount:decimal(fromAmount,fromCurrency),transactionRate:transactionRate ? (transactionRate / 1e8).toFixed(8) : ''}};
  }
  const doc = state.documents[journal.documentId];
  if (!doc || doc.voidedDate || access.visibility !== 'company' && state.journals[doc.id]?.actorId !== user.id) return null;
  if (kind === 'Invoice' || kind === 'Bill') {
    if (ffSettlements(state,doc.id).some(payment=>!payment.reversedDate)) return null;
    const lines = doc.lines.map(line=>({...line,unitPrice:decimal(line.unitPrice,doc.currency),taxRate:(line.taxRate / 100).toFixed(2)}));
    return {action:'document.post',reverse:'document.void',fields:{...entry,type:doc.type,number:doc.number,due:doc.due,
      currency:doc.currency,contactId:doc.contactId,partyName:doc.party.name,lines}};
  }
  const settlement = state.settlements[id];
  if (settlement && location && !settlement.reversedDate && ffSettlements(state,doc.id).findLast(payment=>!payment.reversedDate)?.id === id) {
    return {action:'document.pay',reverse:'document.unpay',fields:{...entry,id:doc.id,cash:location.account,
      currency:doc.currency,amount:decimal(settlement.amount,doc.currency)},documentNumber:doc.number};
  }
  return null;
}

function ffCorrectEntry(data, state, user, id, today, stamp) {
  const original = ffEntity(state.journals,data.id,'entry');
  const editable = ffEditableEntry(state,user,original);
  ffNeed(editable && ffMayWrite(user,editable.action) && ffMayWrite(user,editable.reverse),
    'This entry cannot be edited. Choose an active posting you entered in an open period.');
  ffNeed(!Object.values(state.reconciliations).some(row=>row.lines.some(line=>line.startsWith(original.id + ':'))),
    'This entry has been reconciled. Record an adjustment in the open period.');
  const reason = ffText(data.reason,'Edit reason',500,true);
  ffNeed(reason.length >= 3,'Enter a reason for editing this entry.');
  ffNeed(data.entry && typeof data.entry === 'object' && !Array.isArray(data.entry),'Enter the corrected posting details.');
  const {action,reverse,fields} = editable;
  const offset = id + '-reversal';
  const reversal = ffRecord(reverse,{id:reverse.startsWith('document.') ? original.documentId : original.id,
    date:original.date,reference:original.reference,memo:reason,projectId:original.projectId},state,user,offset,today,stamp);
  const undo = reversal.find(change=>change.table === 'journals' && change.record.id === offset);
  ffNeed(undo?.record.reversalOf === original.id,'This entry has later activity. Refresh and check the source record.');
  undo.record.correctionReversal = true;
  const old = reversal.find(change=>change.table === 'journals' && change.record.id === original.id);
  old.record.replacedBy = id;

  // Validate the replacement against the rolled-back balances. Commit both
  // postings and any module changes in the same signed workbook event.
  const staged = {...state,positions:new Map(state.positions)};
  for (const table of new Set(reversal.map(change=>change.table))) {
    staged[table] = Object.assign(Object.create(null),state[table]);
  }
  ffApplyChanges(staged,{id:offset,action:reverse,changes:reversal});
  const replacement = ffRecord(action,{...data.entry,id:fields.id,type:fields.type},staged,user,id,today,stamp,original);
  const posting = replacement.find(change=>change.table === 'journals' && change.record.id === id);
  ffNeed(posting,'The correction did not produce a posting.');
  posting.record.correction = {originalId:original.id,reason};
  return [...reversal,...replacement];
}

function ffSettlements(state, id) {
  return Object.values(state.settlements).filter(payment => payment.documentId === id);
}
function ffLatestActivity(document, payments) {
  return payments.reduce((last, payment) => {
    const date = payment.reversedDate ?? payment.date;
    return date > last ? date : last;
  }, document.date);
}

const FF_ADMIN_ACTIONS = Object.freeze(['company.save','user.create','user.update','user.delete','account.create','account.update','period.close','period.reopen','rate.add','opening.post','cash.clearResidual']);
const FF_SCOPED_ENTRY_ACTIONS = Object.freeze([
  'cash.post','journal.post','journal.reverse','contact.save','document.post',
  'document.pay','document.unpay','document.void','payroll.post','custody.move','custody.reverse'
]);
function ffMayWrite(user, action) {
  if (action === 'currency.exchange' || action === 'currency.reverse') return ffUserAccess(user).exchangeOwnCash;
  if (action === 'journal.review') return ffUserAccess(user).reviewEntries;
  if (action === 'journal.edit') return user.role === 'finance' && ffUserAccess(user).postEntries;
  if (FF_ADMIN_ACTIONS.includes(action)) return user.role === 'admin';
  const access = ffUserAccess(user);
  return access.postEntries && (access.visibility === 'company' || FF_SCOPED_ENTRY_ACTIONS.includes(action));
}

function ffJournalReview(state, user, journal, status = 'Unreviewed') {
  if (state.users[journal.actorId]?.role === 'admin') return {reviewable:false,review:'Exempt'};
  if (journal.replacedBy || journal.correctionReversal) return {reviewable:false,review:'Superseded'};
  const access = ffUserAccess(user);
  const visible = access.visibility === 'company' || (access.visibility === 'projects'
    ? access.projectIds.includes(journal.projectId) : journal.actorId === user.id);
  return {reviewable:access.reviewEntries && visible,review:status};
}

function ffSnapshot(state, user, through = new Date(Date.now()).toISOString().slice(0,10)) {
  const company = state.company;
  const access = ffUserAccess(user);
  const seeFinancials = access.visibility === 'company';
  const journals = Object.values(state.journals);
  const reviews = Object.values(state.reviews);
  const projects = Object.values(state.projects).filter(project => ffProjectAllowed(access, project.id));
  const posted = seeFinancials ? journals : journals.filter(j => j.actorId === user.id && ffProjectAllowed(access,j.projectId));
  const postedIds = new Set(posted.map(j => j.id));
  const latest = Object.create(null);
  for (const review of reviews) latest[review.journalId] = review.status;
  const journalIndex = [];
  for (const entry of journals) {
    const readable = postedIds.has(entry.id);
    const review = ffJournalReview(state,user,entry,latest[entry.id]);
    if (readable || review.reviewable) {
      const {id,date,kind,actor} = entry;
      journalIndex.push({id,date,kind,actor,readable,...review,...(entry.correction ? {editedAt:entry.stamp} : {})});
    }
  }
  const data = {
    company: seeFinancials || access.postEntries ? company : {name:company.name, base:company.base,
      booksStart:company.booksStart,timeZone:company.timeZone, fiscalMonth:company.fiscalMonth, modules:company.modules,contactsEnabled:company.contactsEnabled},
    user:ffUserView(user), seeFinancials,
    businessDate:through,revision:state.head?.count ?? 0,
    features:FF_GATEWAY_FEATURES,
    journalIndex
  };
  if (access.postEntries) {
    data.operatingExpenseTypes = ffOperatingExpenseTypes(company.sector).map(({id,label}) => ({id,label}));
  }
  if (state.logo) data.logo = state.logo;
  data.exchange = ffExchangeView(state,user,through);
  const custody = ffCustodyView(state,user,through);
  if (custody) data.custody = custody;
  if (!seeFinancials) {
    if (access.visibility === 'projects' && company.modules.includes('projects')) {
      const accounts = Object.values(state.accounts);
      data.projectResults = projects.map(project => {
        const result = ffResults(journals, accounts, company.booksStart, through, project.id);
        return {id:project.id, code:project.code, name:project.name,
          revenue:result.revenue, expenses:result.expenses, profit:result.profit};
      });
      data.projectResultsThrough = through;
    }
    if (!posted.length && !access.postEntries) return data;
  }

  data.journals = posted;
  data.accounts = Object.values(state.accounts);
  data.projects = projects;
  data.reviews = seeFinancials ? reviews : reviews
    .filter(r => postedIds.has(r.journalId)).map(({id,journalId,status,author,stamp}) => ({id,journalId,status,author,stamp}));
  if (seeFinancials) {
    for (const key of ['products','rates','reconciliations','assets','budgets','movements']) data[key] = Object.values(state[key]);
    data.contacts = company.contactsEnabled === false ? [] : Object.values(state.contacts);
  } else if (access.postEntries) {
    data.contacts = company.contactsEnabled === false ? [] : Object.values(state.contacts);
    data.products = Object.values(state.products).map(({id,sku,name,qty,unit}) => ({id,sku,name,qty,unit}));
    data.rates = Object.values(state.rates);
  }

  const visibleDocs = Object.values(state.documents).filter(doc => seeFinancials || postedIds.has(doc.id));
  const visibleDocIds = new Set(visibleDocs.map(doc => doc.id));
  const paymentsByDocument = new Map();
  for (const payment of Object.values(state.settlements)) {
    if (!visibleDocIds.has(payment.documentId)) continue;
    if (!paymentsByDocument.has(payment.documentId)) paymentsByDocument.set(payment.documentId, []);
    paymentsByDocument.get(payment.documentId).push(payment);
  }
  data.documents = visibleDocs.map(doc => ({...doc,payments:paymentsByDocument.get(doc.id) ?? []}));
  if (user.role === 'admin') {
    const users = Object.values(state.users);
    data.userAccountManagement = true;
    data.users = users.filter(u => !u.deleted).map(ffUserView);
    const names = new Map(users.map(u => [u.id, u.name]));
    data.audit = state.events.slice(-500).reverse().map(e => ({
      stamp:e.stamp, action:e.action, id:e.id, actor:names.get(e.actor) ?? 'Company setup',
      detail:e.action.startsWith('period.') ? e.changes[0].record.periodReason ?? '' :
        e.action.startsWith('user.') ? e.changes[0].record.name :
        e.action.startsWith('account.') ? ffAccountAudit(e.changes[0].record) :
        e.action === 'journal.edit' ? e.changes.find(change=>change.table === 'journals' && change.record.id === e.id)?.record.correction?.reason ?? '' : ''
    }));
  }
  return data;
}

function ffAccountAudit(account) {
  return account.code + ' · ' + account.name + (ffAccountEnabled(account) ? ' · Active' : ' · Disabled');
}

'use strict';

function ffCustodyAccount(accounts) {
  const codes = new Set(Object.values(accounts).map(a => a.code));
  let suffix = 1;
  let code = 'STAFF-CASH';
  while (codes.has(code)) code = 'STAFF-CASH.' + ++suffix;
  return {id:FF_STAFF_CASH,code,name:'Cash held by staff',type:'Asset',kind:'custody',system:true};
}

function ffCustodyRecipients(users, actor) {
  const allowed = actor.role === 'admin' ? ['supervisor','finance'] : actor.role === 'supervisor' ? ['finance'] : [];
  return Object.values(users).filter(person => person.active && person.id !== actor.id && allowed.includes(person.role));
}

function ffCustodyBook(state, row, incomingBook) {
  const positions = ffCustodyPositions(Object.values(state.custody));
  const from = row.from && positions.get(row.from + '/' + row.currency);
  const to = row.to && positions.get(row.to + '/' + (row.receivedCurrency ?? row.currency));
  ffNeed(row.date >= (from?.date ?? '') && row.date >= (to?.date ?? ''),
    'Choose a date on or after the latest activity for this currency in the affected cash balances.');
  let book = incomingBook;
  if (row.from) {
    ffNeed(from && from.amount >= row.amount, 'There is not enough cash in hand in ' + row.currency + ' for this amount.');
    book = ffRoundRatio(from.book,row.amount,from.amount);
  }
  if (row.to) ffNeed((to?.amount ?? 0) + (row.receivedAmount ?? row.amount) <= FF_MAX_MINOR &&
    (to?.book ?? 0) + (row.receivedBook ?? book) <= FF_MAX_MINOR,
    'The recipient’s cash balance would exceed the supported amount.');
  return book;
}

function ffCompanyCash(state, account, currency, day) {
  return ffCompanyPositions(state,day).get(account+'/'+currency)?.amount ?? 0;
}

function ffCustodyVisible(user, row) {
  return user.role === 'admin' || row.from === user.id || row.to === user.id;
}

function ffCustodyView(state, user, through) {
  const enabled = state.company.cashCustody === true;
  const postingEnabled = enabled && ffAccountEnabled(state.accounts[FF_STAFF_CASH]);
  const history = Object.values(state.custody);
  const visible = history.filter(row => ffCustodyVisible(user,row));
  const positions = ffCustodyPositions(history,through);
  const people = Object.values(state.users);
  const maySeeBalance = person => person.id === user.id || user.role === 'admin' ||
    user.role === 'supervisor' && person.role === 'finance';
  const summary = person => ({id:person.id,name:person.name,role:person.role,active:person.active});
  const holders = [];
  for (const person of people.filter(maySeeBalance)) {
    const balances = state.company.currencies.map(currency => ({
      currency, amount:positions.get(person.id + '/' + currency)?.amount ?? 0
    }));
    if (enabled && person.active || balances.some(row => row.amount)) holders.push({...summary(person),balances});
  }
  if (!enabled && !visible.length && !holders.length) return null;
  const label = (id, external) => id ? state.users[id]?.name ?? 'Former staff' : external;
  const mayReverse = row => enabled && ffUserAccess(user).postEntries && !row.receivedCurrency && !row.reversalOf && !row.reversedBy &&
    (user.id === row.actorId || user.role === 'admin' && row.type !== 'Handoff') &&
    [row.from,row.to].every(id => !id || positions.get(id + '/' + row.currency)?.last === row.id);
  return {enabled,postingEnabled,holders,recipients:postingEnabled ? ffCustodyRecipients(state.users,user).map(summary) : [],
    activities:visible.map(row => ({
      id:row.id,date:row.date,stamp:row.stamp,type:row.type,currency:row.currency,amount:row.amount,book:row.book,projectId:row.projectId,
      receivedCurrency:row.receivedCurrency,receivedAmount:row.receivedAmount,receivedBook:row.receivedBook,
      from:row.from,to:row.to,reference:row.reference,memo:row.memo,reversalOf:row.reversalOf,reversedBy:row.reversedBy,
      fromName:label(row.from,row.externalFrom),toName:label(row.to,row.externalTo),
      fromRole:state.users[row.from]?.role,toRole:state.users[row.to]?.role,
      canReverse:mayReverse(row), actor:state.users[row.actorId]?.name ?? 'Former staff'
    }))};
}

'use strict';

function ffCompanyPositions(state, through = '9999-12-31') {
  if (state.positionDay <= through) return new Map(state.positions);
  const ids = new Set(Object.values(state.accounts).filter(account=>account.kind === 'cash').map(account=>account.id));
  const payments = new Map(Object.values(state.settlements).map(record=>[record.id,{
    record,currency:state.documents[record.documentId]?.currency
  }]));
  return ffCashPositions(Object.values(state.journals),ids,state.company.base,payments,through);
}

function ffCashPolicy(data, previous = {id:''}) {
  const location = data.location ?? ffCashLocation(previous);
  ffNeed(['safe','bank'].includes(location), 'Choose a physical cash or bank account.');
  const overdraft = data.overdraft ?? ffCashOverdraft(previous);
  ffNeed(typeof overdraft === 'boolean', 'Choose whether this bank account allows an overdraft.');
  return {location,overdraft:location === 'bank' && overdraft};
}

function ffRequireEmptyAccount(state, account) {
  const balance = ffResults(Object.values(state.journals),[account],'9999-12-31','9999-12-31').rows[0];
  ffNeed(balance.debit === balance.credit, 'Bring this account to zero before disabling it.');
  if (account.kind === 'cash' || account.id === FF_STAFF_CASH) {
    const positions = account.id === FF_STAFF_CASH ? [...ffCustodyPositions(Object.values(state.custody)).values()] :
      [...ffCompanyPositions(state).values()].filter(row=>row.account === account.id);
    ffNeed(positions.every(row=>row.amount === 0 && row.book === 0),
      'Clear this account’s balance in every currency before disabling it.');
  }
}

function ffCarryCash(position, nominal, translated) {
  if (!position || position.amount === 0 || Math.sign(position.amount) === Math.sign(nominal)) return translated;
  const quantity = Math.min(Math.abs(position.amount),Math.abs(nominal));
  return -ffRoundRatio(position.book,quantity,Math.abs(position.amount)) +
    ffRoundRatio(translated,Math.abs(nominal) - quantity,Math.abs(nominal));
}

function ffBookCompanyCash(state, day, kind, lines, options) {
  const base = state.company.base;
  const legs = [];
  const cashLines = lines.filter(line=>state.accounts[line.account]?.kind === 'cash' && (line.debit || line.credit));
  if (!cashLines.length || options.conversion) return {lines};
  ffNeed(ffSum(lines.map(line=>line.debit-line.credit)) === 0,'Debit and credit totals must balance.');
  const positions = ffCompanyPositions(state);
  const adjust = line => {
    const account = state.accounts[line.account];
    const {currency,amount} = ffNativeCashLine(options,line,base);
    const key = account.id + '/' + currency;
    const previous = positions.get(key);
    const translated = line.debit-line.credit;
    if (currency !== base || !ffCashOverdraft(account)) {
      ffNeed(!previous || day >= previous.date, 'Choose a date on or after the latest ' + currency + ' activity in ' + account.name + '.');
    }
    if (amount < 0 && !ffCashOverdraft(account)) {
      ffNeed((previous?.amount ?? 0) >= -amount, 'There is not enough ' + currency + ' cash in ' + account.name + '.');
    }
    let book = translated;
    if (currency !== base && !options.carryPreserved) {
      const outflow = kind === 'Transfer' && amount > 0 && legs.find(leg=>leg.amount < 0 && leg.currency === currency);
      book = ffCarryCash(previous,amount,outflow ? -outflow.book : translated);
    }
    positions.set(key,{amount:(previous?.amount ?? 0) + amount,book:(previous?.book ?? 0) + book,date:day});
    legs.push({account:account.id,currency,amount,book});
    return {...line, debit:Math.max(0,book),credit:Math.max(0,-book)};
  };
  const adjusted = new Map();
  // Process the source first so a same-currency transfer carries its book value.
  const ordered = kind === 'Transfer' ? [...cashLines].sort((a,b)=>b.credit-a.credit) : cashLines;
  for (const line of ordered) adjusted.set(line,adjust(line));
  const booked = lines.map(line=>adjusted.get(line) ?? line);
  const difference = ffSum(booked.map(line=>line.debit-line.credit));
  if (difference > 0) booked.push({account:'fxGain',debit:0,credit:difference});
  if (difference < 0) booked.push({account:'fxLoss',debit:-difference,credit:0});
  return {lines:booked,legs};
}

function ffCheckCashReversal(state, day, original) {
  if (original.conversion) return;
  const payment = state.settlements[original.id];
  const paymentCurrency = payment && state.documents[payment.documentId]?.currency;
  const legs = original.cashLegs ?? original.lines.filter(line=>state.accounts[line.account]?.kind === 'cash').map(line=>({
    account:line.account,...ffNativeCashLine(original,line,state.company.base,payment,paymentCurrency),book:line.debit-line.credit
  }));
  if (!legs.length) return;
  const positions = ffCompanyPositions(state);
  return legs.map(leg=>{
    const account = state.accounts[leg.account];
    const before = positions.get(leg.account + '/' + leg.currency);
    if (!ffCashOverdraft(account) || leg.currency !== state.company.base) {
      ffNeed(!before || day >= before.date && (leg.currency === state.company.base || before.last === original.id),
        'Reverse the later cash activity in ' + account.name + ' first.');
    }
    if (leg.amount > 0 && !ffCashOverdraft(account)) {
      ffNeed((before?.amount ?? 0) >= leg.amount, 'There is not enough ' + leg.currency + ' cash in ' + account.name + ' for this reversal.');
    }
    return {...leg,amount:-leg.amount,book:-leg.book};
  });
}

function ffExchangeAccess(state, user, account, original) {
  ffNeed(typeof account === 'string','Choose an exchange account.');
  if (account === FF_STAFF_CASH) {
    ffNeed(ffUserAccess(user).exchangeOwnCash,'Your account does not have permission to exchange cash.');
    ffNeed(state.company.cashCustody && state.accounts[account], 'Enable staff cash custody to exchange your own cash.');
    ffNeed(!original || original.actorId === user.id, 'Only the owner of this cash balance can reverse its exchange.');
  } else {
    ffNeed(user.role === 'admin', 'Only administrators can exchange balances in company accounts.');
    ffNeed(state.accounts[account]?.kind === 'cash', 'Choose a company cash or bank account.');
  }
  if (!original) ffRequirePostingAccount(state.accounts[account]);
}

function ffExchangeView(state, user, through) {
  const company = state.company;
  const mine = company.cashCustody ? ffCustodyPositions(Object.values(state.custody),through) : new Map();
  const office = user.role === 'admin' ? ffCompanyPositions(state,through) : new Map();
  const choices = [];
  function balances(positions, key) {
    return company.currencies.map(currency=>({currency,amount:positions.get(key+'/'+currency)?.amount ?? 0}));
  }
  if (user.role === 'admin') {
    for (const account of Object.values(state.accounts).filter(a=>a.kind === 'cash' && ffAccountEnabled(a))) {
      choices.push({id:account.id,name:account.code+' · '+account.name,balances:balances(office,account.id)});
    }
  }
  if (company.cashCustody && ffUserAccess(user).exchangeOwnCash && ffAccountEnabled(state.accounts[FF_STAFF_CASH])) {
    choices.push({id:FF_STAFF_CASH,name:'My cash in hand',balances:balances(mine,user.id)});
  }
  const history = Object.values(state.journals).filter(row=>row.conversion &&
    (row.custody ? row.actorId === user.id : user.role === 'admin')).map(row=>{
    const trade = row.conversion;
    const savedAccount = state.accounts[trade.account];
    const positions = row.custody ? mine : office;
    const key = row.custody ? user.id : trade.account;
    const active = row.custody ? company.cashCustody && ffUserAccess(user).exchangeOwnCash && ffAccountEnabled(state.accounts[FF_STAFF_CASH]) : ffAccountEnabled(savedAccount);
    const canReverse = active && !row.reversalOf && !row.reversedBy &&
      [trade.fromCurrency,trade.toCurrency].every(currency=>company.currencies.includes(currency) &&
        positions.get(key+'/'+currency)?.last === row.id);
    return {id:row.id,date:row.date,stamp:row.stamp,trade,reference:row.reference,memo:row.memo,
      accountName:row.custody ? 'My cash in hand' : savedAccount?.name ?? 'Company account',
      reversalOf:row.reversalOf,reversedBy:row.reversedBy,canReverse:!!canReverse};
  });
  const residuals = [...office.values()].filter(row=>row.currency !== company.base && row.amount === 0 && row.book !== 0)
    .map(row=>({account:row.account,currency:row.currency,book:row.book,name:state.accounts[row.account].name}));
  return {accounts:choices,currencies:company.currencies,rates:Object.values(state.rates),history,residuals};
}

'use strict';

const FF_STATE_TAB = 'FAST Finance State';
const FF_CHECKPOINT_INTERVAL = 256;

function ffTimeZone(value) {
  const zone = ffText(value,'Company time zone',80,true);
  ffNeed(zone === 'UTC' || /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)+$/.test(zone), 'Enter a time zone such as Asia/Kabul or UTC.');
  if (typeof Intl !== 'undefined') {
    try { new Intl.DateTimeFormat('en',{timeZone:zone}); }
    catch (_) { throw new FinanceError('Choose a recognized company time zone.'); }
  }
  return zone;
}

function ffBusinessDay(company, instant) {
  return Utilities.formatDate(new Date(instant),company?.timeZone ?? (company?.country === 'AF' ? 'Asia/Kabul' : 'UTC'),'yyyy-MM-dd');
}

function ffSheetValues(config, tab, cells) {
  return Sheets.Spreadsheets.Values.get(config.sheet,"'" + tab + "'!" + cells,{valueRenderOption:'UNFORMATTED_VALUE'}).values ?? [];
}

function ffPutCells(sheetId, columnIndex, rowIndex, rows) {
  return {updateCells:{start:{sheetId,columnIndex,rowIndex},rows:rows.map(values=>ffCells(values)),fields:'userEnteredValue'}};
}

function ffStoredHead(config) {
  const [text,signature] = ffSheetValues(config,FF_STATE_TAB,'A1:B1')[0] ?? [];
  ffNeed(typeof text === 'string' && ffEqual(signature,ffHmac('head/' + text,config.key)),
    'Workspace integrity check failed. Preserve the spreadsheet and recover from a verified backup.');
  return JSON.parse(text);
}

function ffHeadWrite(config, head) {
  const text = JSON.stringify(head);
  return ffPutCells(config.stateId,0,0,[[text,ffHmac('head/' + text,config.key)]]);
}

function ffCheckpoint(config, state, count, anchor, slot) {
  const keys = [...state.keys].map(([key,event])=>[key,event.id,event.hash]);
  const text = JSON.stringify({...state,events:state.events.slice(-500),keys,head:undefined,ids:undefined,positions:[...state.positions]});
  const data = Utilities.base64EncodeWebSafe(Utilities.gzip(Utilities.newBlob(text,'application/json')).getBytes());
  const parts = data.match(/.{1,40000}/g);
  const checkpoint = {count,anchor,slot,length:parts.length,digest:ffHmac('checkpoint/' + data,config.key)};
  return {checkpoint,data,write:ffPutCells(config.stateId,slot+2,1,parts.map(part=>[part]))};
}

function ffRestoreCheckpoint(config, checkpoint) {
  const column = checkpoint.slot === 0 ? 'C' : 'D';
  const parts = ffSheetValues(config,FF_STATE_TAB,column + '2:' + column + (checkpoint.length + 1));
  const data = parts.map(row=>row[0]).join('');
  ffNeed(parts.length === checkpoint.length && ffEqual(checkpoint.digest,ffHmac('checkpoint/' + data,config.key)),
    'Workspace checkpoint failed verification. Refresh once, then recover from a verified backup if the problem persists.');
  const compressed = Utilities.newBlob(Utilities.base64DecodeWebSafe(data),'application/x-gzip');
  const state = JSON.parse(Utilities.ungzip(compressed).getDataAsString());
  const safe = ffEmpty();
  for (const key of Object.keys(safe)) {
    if (!['keys','ids','positions'].includes(key)) {
      if (safe[key] && Object.getPrototypeOf(safe[key]) === null) Object.assign(safe[key],state[key]);
      else safe[key] = state[key];
    }
  }
  safe.positions = new Map(state.positions);
  for (const [key,id,hash] of state.keys) {
    safe.keys.set(key,{id,hash});
    safe.ids.add(id);
  }
  return safe;
}

function ffHeadIdentity(state) {
  return {company:state.company && {name:state.company.name,timeZone:state.company.timeZone,country:state.company.country},
    users:Object.values(state.users).filter(user=>user.active).map(({id,email,version,active})=>({id,email,version,active}))};
}

function ffUpgradeStorage(config) {
  if (config.key) return config;
  return ffLocked(() => {
    const current = ffConfig();
    if (current.key) return current;
    const props = current.props;
    const tabs = Sheets.Spreadsheets.get(current.sheet,{fields:'sheets(properties(sheetId,title))'}).sheets.map(tab=>tab.properties);
    const existing = tabs.find(tab=>tab.title === FF_STATE_TAB);
    let key = props.getProperty('FF_STATE_KEY');
    let stateId = Number(props.getProperty('FF_STATE_ID'));
    if (!key || !stateId) {
      ffNeed(!existing,'FAST Finance State already exists and is missing its signing key. Recover the original Apps Script binding.');
      const used = new Set(tabs.map(tab=>tab.sheetId));
      stateId = 42003;
      while (used.has(stateId)) stateId++;
      key = ffRandom();
      props.setProperties({FF_STATE_KEY:key,FF_STATE_ID:String(stateId)});
    }
    const secure = {...current,key,stateId};
    if (existing) {
      ffNeed(existing.sheetId === stateId,'The workspace state tab does not match this deployment.');
      ffStoredHead(secure);
    } else {
      const state = ffReadLegacy(current);
      const count = state.events.length;
      const anchor = ffHmac('legacy/' + JSON.stringify(state.events),key);
      const baseline = ffCheckpoint(secure,state,count,anchor,0);
      const head = {count,anchor,legacyCount:count,legacyAnchor:anchor,checkpoint:baseline.checkpoint,...ffHeadIdentity(state)};
      Sheets.Spreadsheets.batchUpdate({requests:[
        {addSheet:{properties:{sheetId:stateId,title:FF_STATE_TAB,hidden:true,
          gridProperties:{rowCount:Math.max(1000,baseline.checkpoint.length + 1),columnCount:4}}}},
        ffHeadWrite(secure,head),baseline.write
      ]},current.sheet);
    }
    props.setProperty('FF_STATE_READY','1');
    return secure;
  });
}

function ffStoredEvent(row) {
  const [id,stamp,actor,action,hash,payload] = row;
  ffNeed(typeof id === 'string' && typeof payload === 'string','Workspace event row failed verification.');
  const parsed = JSON.parse(payload);
  const changes = Array.isArray(parsed) ? parsed : parsed.changes;
  ffNeed(Array.isArray(changes),'Workspace event row failed verification.');
  return {event:{id,stamp,actor,action,hash,changes},signature:parsed.signature};
}

function ffEventSignature(config, index, previous, event) {
  const {id,stamp,actor,action,hash,changes} = event;
  return ffHmac('event/' + JSON.stringify([index,previous,id,stamp,actor,action,hash,changes]),config.key);
}

function ffReplayTail(config, state, first, end, anchor) {
  if (first === end) return anchor;
  const rows = ffSheetValues(config,FF_EVENT_TAB,'A' + (first+2) + ':F' + (end+1));
  ffNeed(rows.length === end-first,'Workspace events are missing. Restore a verified copy of the books.');
  let signature = anchor;
  for (const [offset,row] of rows.entries()) {
    const {event,signature:recorded} = ffStoredEvent(row);
    signature = ffEventSignature(config,first+offset+1,signature,event);
    ffNeed(ffEqual(recorded,signature),'Workspace event integrity check failed. Preserve a copy and investigate the change.');
    ffApply(state,event);
  }
  return signature;
}

function ffRead(config, head = config.key ? ffStoredHead(config) : null) {
  if (!head) return ffReadLegacy(config);
  const state = ffRestoreCheckpoint(config,head.checkpoint);
  const anchor = ffReplayTail(config,state,head.checkpoint.count,head.count,head.checkpoint.anchor);
  ffNeed(ffEqual(anchor,head.anchor),'Workspace sequence failed verification.');
  state.head = head;
  return state;
}

function ffCommit(config, state, event, journalRows) {
  const prior = state.head;
  const count = prior.count+1;
  const anchor = ffEventSignature(config,count,prior.anchor,event);
  const payload = JSON.stringify({changes:event.changes,signature:anchor});
  ffNeed(payload.length < 48000,'This operation is too large to save in one atomic Sheets update.');
  ffApply(state,event);
  const head = {...prior,count,anchor,...ffHeadIdentity(state)};
  const requests = [{appendCells:{sheetId:config.eventId,
    rows:[ffCells([event.id,event.stamp,event.actor,event.action,event.hash,payload])],fields:'userEnteredValue'}}];
  if (journalRows.length) requests.push({appendCells:{sheetId:config.journalId,rows:journalRows,fields:'userEnteredValue'}});
  // Large workbooks can use the explicit maintenance checkpoint instead of a large automatic write.
  if ((count-prior.checkpoint.count) % FF_CHECKPOINT_INTERVAL === 0) {
    const next = ffCheckpoint(config,state,count,anchor,1-prior.checkpoint.slot);
    if (next.data.length <= 1000000) {
      head.checkpoint = next.checkpoint;
      requests.push(next.write);
    }
  }
  requests.push(ffHeadWrite(config,head));
  Sheets.Spreadsheets.batchUpdate({requests},config.sheet);
}

function ffVerifyStorage(config, head) {
  const state = ffEmpty();
  if (head.legacyCount) {
    const rows = ffSheetValues(config,FF_EVENT_TAB,'A2:F' + (head.legacyCount+1));
    ffNeed(rows.length === head.legacyCount,'The original workspace events are missing.');
    for (const row of rows) ffApply(state,ffStoredEvent(row).event);
  }
  ffNeed(ffEqual(head.legacyAnchor,ffHmac('legacy/' + JSON.stringify(state.events),config.key)),
    'The original workspace events changed after this deployment upgraded.');
  const last = ffReplayTail(config,state,head.legacyCount,head.count,head.legacyAnchor);
  ffNeed(ffEqual(last,head.anchor),'Workspace sequence failed verification.');
  const extra = ffSheetValues(config,FF_EVENT_TAB,'A' + (head.count+2) + ':A' + (head.count+2));
  ffNeed(!extra.length,'An unexpected event was found after the verified workspace log.');
  return {events:head.count,checkpoint:head.checkpoint.count};
}

function ffSaveCheckpoint(config, state) {
  const head = state.head;
  const next = ffCheckpoint(config,state,head.count,head.anchor,1-head.checkpoint.slot);
  ffNeed(next.data.length < 8000000,'This checkpoint is large. Make a verified copy of the workbook before rolling over the books.');
  const requests = [];
  if (next.checkpoint.length >= 1000) requests.push({updateSheetProperties:{
    properties:{sheetId:config.stateId,gridProperties:{rowCount:next.checkpoint.length + 1}},fields:'gridProperties.rowCount'}});
  requests.push(next.write,ffHeadWrite(config,{...head,checkpoint:next.checkpoint}));
  Sheets.Spreadsheets.batchUpdate({requests},config.sheet);
  return {events:head.count,checkpoint:head.count};
}

function ffArchiveWorkbook(config,state,data,day) {
  const year = data.through ? ffDate(data.through) : '';
  let start = '';
  if (year) {
    const next = ffMonthOffset(year,1);
    const month = state.company.fiscalMonth;
    ffNeed(year === ffMonthEnd(year.slice(0,7)) && Number(next.slice(5,7)) === month &&
      year <= state.company.closedThrough && year < day,'Close the fiscal year before creating its archive.');
    start = ffMonthOffset(next,-12);
  }
  const verification = ffVerifyStorage(config,state.head);
  const title = 'FAST Finance ' + (year ? 'closed year ' + year : 'verified backup ' + day);
  const backup = Sheets.Spreadsheets.create({properties:{title},sheets:[{properties:{title:'Backup record'}}]});
  const id = backup.spreadsheetId;
  const cover = backup.sheets[0].properties.sheetId;
  const copies = [[config.eventId,FF_EVENT_TAB],[config.journalId,FF_JOURNAL_TAB],[config.stateId,FF_STATE_TAB]];
  const sheets = copies.map(([source,title])=>{
    const copy = Sheets.Spreadsheets.Sheets.copyTo({destinationSpreadsheetId:id},config.sheet,source);
    return {updateSheetProperties:{properties:{sheetId:copy.sheetId,title,hidden:title===FF_STATE_TAB},fields:'title,hidden'}};
  });
  const rows = [
    ['Company',state.company.name],['Created',new Date(Date.now()).toISOString()],
    ['Source spreadsheet',config.sheet],['Verified event count',verification.events],
    ['Checkpoint event count',verification.checkpoint],['Verified event signature',state.head.anchor],
    ['Scope','Complete workbook copy as of the verified event revision.']
  ];
  if (year) {
    const result = ffResults(Object.values(state.journals),Object.values(state.accounts),start,year);
    const divisor = 10 ** FF_CURRENCIES[state.company.base];
    rows.push(['Fiscal year start',start],['Fiscal year end',year],[],
      ['Code','Account','Type','Debit ('+state.company.base+')','Credit ('+state.company.base+')']);
    for (const a of result.rows) rows.push([a.code,a.name,a.type,Math.max(0,a.debit-a.credit)/divisor,Math.max(0,a.credit-a.debit)/divisor]);
  }
  Sheets.Spreadsheets.batchUpdate({requests:[...sheets,ffPutCells(cover,0,0,rows)]},id);
  return {url:'https://docs.google.com/spreadsheets/d/' + id + '/edit',events:verification.events};
}

'use strict';

const FF_PAGED = ['journals','journalIndex','documents','reconciliations','assets','budgets','movements','reviews','audit','custody.activities','exchange.history'];

function ffMonthOffset(day, months) {
  return new Date(Date.UTC(Number(day.slice(0,4)),Number(day.slice(5,7))-1+months,1)).toISOString().slice(0,10);
}

function ffDashboard(state, user, day, documents) {
  if (ffUserAccess(user).visibility !== 'company') return null;
  const journals = Object.values(state.journals);
  const accounts = Object.values(state.accounts);
  const month = state.company.fiscalMonth;
  const year = Number(day.slice(0,4)) - (Number(day.slice(5,7)) < month ? 1 : 0);
  const fiscal = year + '-' + String(month).padStart(2,'0') + '-01';
  const periods = {month:ffMonthOffset(day,0),quarter:ffMonthOffset(day,-2),year:fiscal};
  const totals = {};
  for (const [period,start] of Object.entries(periods)) totals[period] = ffResults(journals,accounts,start,day);
  const monthly = ffResults(journals,accounts,ffMonthOffset(day,-5),day).monthly;
  const aging = {Invoice:{open:0,overdue:0,balance:0},Bill:{open:0,overdue:0,balance:0}};
  for (const doc of documents ?? []) {
    if (doc.date > day || doc.voidedDate && doc.voidedDate <= day) continue;
    const paid = doc.payments.filter(row=>row.date <= day && (!row.reversedDate || row.reversedDate > day));
    if (doc.total <= ffSum(paid.map(row=>row.amount))) continue;
    const totals = aging[doc.type];
    totals.open++;
    if (doc.due < day) totals.overdue++;
    totals.balance += doc.totalBase - ffSum(paid.map(row=>row.historicalBase));
  }
  return {totals,monthly,aging};
}

function ffCompactSnapshot(state,user,day) {
  const data = ffSnapshot(state,user,day);
  data.dashboard = ffDashboard(state,user,day,data.documents);
  if (data.seeFinancials && state.company.modules.includes('projects')) {
    const rollups = new Map(data.projects.map(project=>[project.id,{...project,revenue:0,expenses:0,profit:0}]));
    for (const entry of data.journals) {
      const project = rollups.get(entry.projectId);
      if (!project || entry.date > day) continue;
      for (const line of entry.lines) {
        const type = state.accounts[line.account]?.type;
        if (type === 'Revenue') project.revenue += line.credit - line.debit;
        if (type === 'Expense') project.expenses += line.debit - line.credit;
      }
      project.profit = project.revenue - project.expenses;
    }
    data.projectRollups = [...rollups.values()];
  }
  data.reviewCount = data.journalIndex.filter(row=>row.reviewable && ['Unreviewed','Flagged'].includes(row.review)).length;
  const counts = {};
  for (const path of FF_PAGED) {
    const [name,child] = path.split('.');
    if (!Array.isArray(child ? data[name]?.[child] : data[name])) continue;
    const owner = child ? data[name] : data;
    const key = child ?? name;
    counts[path] = owner[key].length;
    const preview = path === 'journals' || path === 'journalIndex' ? 12 : 0;
    owner[key] = preview ? [...owner[key]].sort((a,b)=>b.date.localeCompare(a.date) || (b.stamp ?? '').localeCompare(a.stamp ?? '')).slice(0,preview) : [];
  }
  data.datasets = counts;
  data.recentJournals = data.journals ?? [];
  return data;
}

function ffSelectJournals(state,user,data) {
  const access = ffUserAccess(user);
  const selected = typeof data.id === 'string' ? [state.journals[data.id]].filter(Boolean) : Object.values(state.journals);
  const from = data.from ? ffDate(data.from) : '1900-01-01';
  const through = data.through ? ffDate(data.through) : '2199-12-31';
  ffNeed(from <= through,'Choose an end date on or after the start date.');
  const search = ffText(data.search,'Search',160).toLowerCase();
  return selected.filter(row=>(access.visibility === 'company' || row.actorId === user.id && ffProjectAllowed(access,row.projectId)) &&
    row.date >= from && row.date <= through && (!data.project || row.projectId === data.project) &&
    (!data.kind || row.kind === data.kind) && (!data.account || row.lines.some(line=>line.account===data.account)) &&
    (!search || [row.reference,row.memo,row.kind,row.actor,row.operatingExpense?.label,row.operatingExpense?.detail]
      .some(text=>(text ?? '').toLowerCase().includes(search))));
}

function ffLedgerPage(state,user,data) {
  ffNeed(state.head.count === data.revision,'The books changed while loading. Refresh and try again.');
  const matched = ffSelectJournals(state,user,data).sort((a,b)=>b.date.localeCompare(a.date) || (b.stamp ?? '').localeCompare(a.stamp ?? '') || b.id.localeCompare(a.id));
  const size = 75;
  const page = Math.min(ffInt(data.page ?? 1,1,1000000,'Page number'),Math.max(1,Math.ceil(matched.length/size)));
  const rows = matched.slice((page-1)*size,page*size);
  const statuses = new Map();
  const ids = new Set(rows.map(row=>row.id));
  for (const review of Object.values(state.reviews)) {
    if (ids.has(review.journalId)) statuses.set(review.journalId,review.status);
  }
  return {rows,index:rows.map(row=>({id:row.id,...ffJournalReview(state,user,row,statuses.get(row.id))})),page,total:matched.length};
}

function ffSnapshotPage(state,user,day,data) {
  ffNeed(data.revision === state.head.count,'The books changed while loading. Refresh and try again.');
  ffNeed(FF_PAGED.includes(data.dataset),'Choose an available workspace view.');
  const offset = ffInt(data.offset ?? 0,0,10000000,'Page position');
  const limit = ffInt(data.limit ?? 250,1,500,'Page size');
  const [key,child] = data.dataset.split('.');
  let rows;
  if (key === 'journals') {
    rows = ffSelectJournals(state,user,data);
    if (typeof data.id === 'string') rows = rows.map(row=>({...row,reviewable:ffJournalReview(state,user,row).reviewable,
      edit:ffEditableEntry(state,user,row)}));
  } else {
    const snapshot = ffSnapshot(state,user,day);
    rows = (child ? snapshot[key]?.[child] : snapshot[key]) ?? [];
  }
  if (key === 'reviews' && data.id) rows = rows.filter(row=>row.journalId === data.id);
  if (key === 'journalIndex') rows = rows.filter(row=>row.reviewable);
  if (data.dataset === 'documents' && ['Invoice','Bill'].includes(data.type)) rows = rows.filter(row=>row.type === data.type);
  if (data.recent === true) rows = [...rows].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,100);
  const page = [];
  let size = 0;
  for (const row of rows.slice(offset,offset+limit)) {
    size += JSON.stringify(row).length;
    if (page.length && size > 280000) break;
    page.push(row);
  }
  const next = offset+page.length;
  return {rows:page,total:rows.length,next:next < rows.length ? next : null,revision:state.head.count};
}

function ffFinanceManagerReceipts(state,user,from,through,project) {
  const totals = new Map();
  for (const row of Object.values(state.custody)) {
    if (row.date < from || row.date > through || project && row.projectId !== project || !ffCustodyVisible(user,row)) continue;
    const original = row.type === 'Reversal' ? state.custody[row.reversalOf] : row;
    if (!original || !['Income','Handoff','Allocate'].includes(original.type)) continue;
    const manager = state.users[original.to];
    if (manager?.role !== 'finance') continue;
    const key = manager.id + '/' + row.currency;
    const total = totals.get(key) ?? {name:manager.name,currency:row.currency,direct:0,transfers:0};
    const column = original.type === 'Income' ? 'direct' : 'transfers';
    total[column] += row.type === 'Reversal' ? -row.amount : row.amount;
    totals.set(key,total);
  }
  return [...totals.values()].filter(row=>row.direct || row.transfers)
    .sort((a,b)=>a.name.localeCompare(b.name) || a.currency.localeCompare(b.currency));
}

function ffReportSummary(state,user,data) {
  const {from,through} = data;
  const receipts = data.report === 'incomeExpenses';
  ffNeed(receipts || ffUserAccess(user).visibility === 'company','Company-wide accounting reports are outside your access.');
  ffNeed(ffDate(from) <= ffDate(through),'Choose an end date on or after the start date.');
  if (receipts) return {receipts:ffFinanceManagerReceipts(state,user,from,through,ffText(data.project,'Project',80)),
    revision:state.head.count};
  const project = data.project ? ffEntity(state.projects,data.project,'project').id : '';
  const journals = Object.values(state.journals);
  const result = ffResults(journals,Object.values(state.accounts),from,through,project);
  const positions = project ? [] : [...ffCompanyPositions(state,through).values()];
  return {result,positions,revision:state.head.count};
}

'use strict';

const FF_EVENT_TAB = 'FAST Finance Events';
const FF_JOURNAL_TAB = 'FAST Finance Journal';
const FF_PROTOCOL = 2;
const FF_GATEWAY_RELEASE = '2.5.6';
const FF_ONE_HOUR = 60 * 60 * 1000;
const FF_CODE_COOLDOWN = 60 * 1000;
const FF_MAIL_PAUSE = 'FF_LOGIN_MAIL_PAUSE';
const FF_REMEMBER_MS = 30 * 24 * FF_ONE_HOUR;

function ffRandom() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
}

function ffHmac(value, secret) {
  return Utilities.computeHmacSha256Signature(value, secret).map(byte => (byte & 255).toString(16).padStart(2, '0')).join('');
}

function ffEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

function ffLocked(action) {
  const lock = LockService.getScriptLock();
  ffNeed(lock.tryLock(18000), 'The company is busy. Try again in a moment.');
  try { return action(); }
  finally { lock.releaseLock(); }
}

function ffCells(values, header = false) {
  return {
    values: values.map(value => ({
      userEnteredValue: typeof value === 'number' ? {numberValue:value} : {stringValue:String(value)},
      ...(header ? {userEnteredFormat:{textFormat:{bold:true}, backgroundColor:{red:0.82,green:0.91,blue:0.95}}} : {})
    }))
  };
}

/**
 * Run once from the editor of a private, blank, spreadsheet-bound project.
 * Run again before initialization if the one-time key was lost.
 */
function prepareFastFinance() {
  const physicalSheet = SpreadsheetApp.getActiveSpreadsheet();
  ffNeed(physicalSheet, 'Open the Apps Script project from Extensions inside the company spreadsheet.');
  return ffLocked(() => {
    const props = PropertiesService.getScriptProperties();
    const sheetId = physicalSheet.getId();
    const previous = props.getProperty('FF_SHEET');
    ffNeed(!previous || previous === sheetId, 'This project already belongs to a different spreadsheet.');
    const tabs = Sheets.Spreadsheets.get(sheetId, {fields:'sheets(properties(sheetId,title))'}).sheets.map(s => s.properties);
    let events = tabs.find(s => s.title === FF_EVENT_TAB);
    let journal = tabs.find(s => s.title === FF_JOURNAL_TAB);
    if (!previous || (!events && !journal && !props.getProperty('FF_INITIALIZED'))) {
      ffNeed(!events && !journal, 'The reserved tabs already exist. Connect a new blank spreadsheet, or use the original bound project.');
      const used = new Set(tabs.map(s => s.sheetId));
      const next = () => {
        let id = 42001;
        while (used.has(id)) id++;
        used.add(id);
        return id;
      };
      events = {sheetId:previous ? Number(props.getProperty('FF_EVENT_ID')) : next(), title:FF_EVENT_TAB};
      journal = {sheetId:previous ? Number(props.getProperty('FF_JOURNAL_ID')) : next(), title:FF_JOURNAL_TAB};
      ffNeed(events.sheetId > 0 && journal.sheetId > 0 && events.sheetId !== journal.sheetId &&
        (!previous || (!used.has(events.sheetId) && !used.has(journal.sheetId))),
        'Reserved Sheet identifiers are unavailable. Use the original database tabs or a new spreadsheet.');
      const change = (tab, header, color) => [
        {addSheet:{properties:{...tab, gridProperties:{rowCount:1000,columnCount:header.length,frozenRowCount:1}, tabColorStyle:{rgbColor:color}}}},
        {updateCells:{start:{sheetId:tab.sheetId,rowIndex:0,columnIndex:0}, rows:[ffCells(header,true)], fields:'userEnteredValue,userEnteredFormat'}},
        {updateDimensionProperties:{range:{sheetId:tab.sheetId,dimension:'COLUMNS',startIndex:0,endIndex:header.length},properties:{pixelSize:160},fields:'pixelSize'}}
      ];
      // Keep the binding and signing key through a retry if Google commits the tabs but the
      // caller loses the response. Reserved names and numeric IDs are verified on every prepare.
      if (!previous) props.setProperties({FF_SHEET:sheetId, FF_EVENT_ID:String(events.sheetId), FF_JOURNAL_ID:String(journal.sheetId), FF_SECRET:ffRandom()});
      Sheets.Spreadsheets.batchUpdate({requests:[
        ...change(events,['Operation ID','Time (UTC)','User ID','Action','Request digest','Event data'],{red:0.32,green:0.54,blue:0.68}),
        ...change(journal,['Operation ID','Posting date','Type','Account code','Account name','Debit','Credit','Base currency','Entered by','Reference','Description'],{red:0.15,green:0.65,blue:0.51})
      ]}, sheetId);
    } else {
      ffNeed(events && journal && String(events.sheetId) === props.getProperty('FF_EVENT_ID') &&
        String(journal.sheetId) === props.getProperty('FF_JOURNAL_ID'),
      'The bound database tabs are missing. Recover the original tabs or start again in a new blank spreadsheet.');
    }
    const config = ffConfig();
    ffNeed(!ffRead(config).company, 'This company is already initialized. Sign in from the Windows app.');
    const key = ffRandom();
    props.setProperty('FF_SETUP', ffHmac('setup/' + key, config.secret));
    props.setProperty('FF_SETUP_EXPIRES',String(Date.now() + 30 * 60 * 1000));
    console.log('FAST Finance one-time setup key (copy into the Windows app): ' + key);
    return 'Copy the one-time setup key from the execution log.';
  });
}

function ffConfig() {
  const props = PropertiesService.getScriptProperties();
  const sheet = props.getProperty('FF_SHEET');
  const secret = props.getProperty('FF_SECRET');
  ffNeed(sheet && secret, 'Run prepareFastFinance in the spreadsheet’s Apps Script project first.');
  const eventId = Number(props.getProperty('FF_EVENT_ID'));
  const journalId = Number(props.getProperty('FF_JOURNAL_ID'));
  ffNeed(eventId > 0 && journalId > 0, 'The spreadsheet setup is incomplete.');
  const key = props.getProperty('FF_STATE_READY') === '1' ? props.getProperty('FF_STATE_KEY') : null;
  const stateId = key ? Number(props.getProperty('FF_STATE_ID')) : 0;
  return {props,sheet,secret,eventId,journalId,key,stateId};
}

function ffReadLegacy(config) {
  const state = ffEmpty();
  const range = "'" + FF_EVENT_TAB + "'!A2:F";
  const rows = Sheets.Spreadsheets.Values.get(config.sheet, range, {valueRenderOption:'UNFORMATTED_VALUE'}).values ?? [];
  for (const [id, stamp, actor, action, hash, payload] of rows) {
    if (typeof id !== 'string' || typeof payload !== 'string' || !payload.startsWith('[')) {
      throw new Error('Invalid finance event row.');
    }
    const changes = JSON.parse(payload);
    ffApply(state, {id, stamp, actor, action, hash, changes});
  }
  // Keep the former default when any posting or reconciliation refers to it.
  if (state.accounts.cash?.system && !Object.values(state.journals).some(j=>j.lines.some(line=>line.account === 'cash')) &&
    !Object.values(state.reconciliations).some(row=>row.account === 'cash')) delete state.accounts.cash;
  return state;
}

function ffAppend(config, event, state) {
  const journalRows = [];
  for (const j of ffNewJournals(event)) {
    const base = state.company.base;
    const divisor = 10 ** FF_CURRENCIES[base];
    const description = [j.operatingExpense?.label,j.operatingExpense?.detail,j.memo].filter(Boolean).join(' · ');
    for (const line of j.lines) {
      const a = state.accounts[line.account];
      journalRows.push(ffCells([j.id,j.date,j.kind,a.code,a.name,line.debit/divisor,line.credit/divisor,base,j.actor,j.reference,description]));
    }
  }
  ffCommit(config,state,event,journalRows);
}

function ffSessionKey(token, config) {
  return 'session:v2:' + ffHmac('session/' + token, config.key);
}

function ffStartSession(user, config, now, remembered = null) {
  const token = ffRandom();
  const seconds = 4 * 60 * 60;
  const session = {id:user.id, version:user.version, expires:now + seconds * 1000,
    device:remembered?.digest ?? '', generation:remembered?.generation ?? 0};
  CacheService.getScriptCache().put(ffSessionKey(token, config), JSON.stringify(session), seconds);
  return token;
}

function ffSession(request, config, now) {
  if (typeof request.token !== 'string' || !/^[a-f0-9]{64}$/.test(request.token)) return null;
  const raw = CacheService.getScriptCache().get(ffSessionKey(request.token, config));
  if (!raw) return null;
  const session = JSON.parse(raw);
  if (session.expires <= now) return null;
  if (session.device) {
    const entry = ffDeviceEntry(session.id, session.device, config, now);
    if (!entry || (entry.generation ?? 0) !== (session.generation ?? 0)) return null;
  }
  return session;
}

function ffRememberKey(userId) {
  return 'FF_REMEMBER_V2_' + userId;
}

function ffDeviceEntry(userId, digest, config, now) {
  const entries = JSON.parse(config.props.getProperty(ffRememberKey(userId)) ?? '[]');
  return entries.find(entry => entry.expires > now && ffEqual(entry.digest, digest));
}

function ffRememberIdentity(credential, config, now) {
  if (typeof credential !== 'string' || !/^[a-f0-9]{32,64}\.[a-f0-9]{64}$/.test(credential)) return null;
  const userId = credential.split('.')[0];
  const digest = ffHmac('remember/' + credential, config.key);
  const entry = ffDeviceEntry(userId, digest, config, now);
  return entry ? {...entry, userId} : null;
}

function ffIssueRemembered(user, config, now) {
  const key = ffRememberKey(user.id);
  const entries = JSON.parse(config.props.getProperty(key) ?? '[]')
    .filter(entry => entry.expires > now && entry.version === user.version);
  const credential = user.id + '.' + ffRandom();
  const digest = ffHmac('remember/' + credential, config.key);
  const expires = now + FF_REMEMBER_MS;
  // Keep the newest device credentials within the Script Properties value limit.
  entries.push({digest, version:user.version, expires});
  config.props.setProperty(key, JSON.stringify(entries.slice(-12)));
  return {credential, digest, expires};
}

function ffResumeRemembered(data, config, now) {
  const remembered = ffRememberIdentity(data.rememberCredential, config, now);
  if (!remembered) return {signInRequired:true};
  const head = ffStoredHead(config);
  const user = head.users.find(row=>row.id===remembered.userId);
  if (!user?.active || user.version !== remembered.version) return {signInRequired:true};
  return ffSignInReply(config,head,user,now,remembered,data.compact === true);
}

function ffLogout(request, data, config, now) {
  return ffLocked(() => {
    const session = ffSession(request, config, now);
    const proof = ffRememberIdentity(data.rememberCredential, config, now);
    const userId = proof?.userId ?? session?.id;
    const digest = proof?.digest ?? session?.device;
    const keep = data.keepRemembered === true && !!proof;
    if (userId && digest) {
      const key = ffRememberKey(userId);
      const entries = JSON.parse(config.props.getProperty(key) ?? '[]').filter(entry => entry.expires > now);
      if (keep) {
        const entry = entries.find(item => ffEqual(item.digest, digest));
        entry.generation = (entry.generation ?? 0) + 1;
        config.props.setProperty(key, JSON.stringify(entries));
      } else {
        const remaining = entries.filter(entry => !ffEqual(entry.digest, digest));
        if (remaining.length) config.props.setProperty(key, JSON.stringify(remaining));
        else config.props.deleteProperty(key);
      }
    }
    if (typeof request.token === 'string' && /^[a-f0-9]{64}$/.test(request.token)) {
      CacheService.getScriptCache().remove(ffSessionKey(request.token, config));
    }
    return {remembered:keep};
  });
}

function ffEmailHtml(value) {
  return value.replace(/[&<>"']/g, character => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[character]);
}

function ffSignInMail(email, companyName, code) {
  const displayedCode = code.match(/.{4}/g).join('-');
  const phone = '+93 794 86 4818';
  const body = 'Sign in to ' + companyName + ' in FAST Finance with this code:\n\n' +
    displayedCode + '\n\nUse it within 10 minutes in the app where you requested it. It works once.\n\n' +
    'If you did not request a code, you can ignore this email.\n\n' +
    'Support: ' + phone + '\nFAST Technologies©';
  const htmlBody = '<div style="margin:0;padding:24px 12px;background:#eef4f1;color:#153138;font-family:Arial,sans-serif">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:550px;margin:auto;background:#fff;border:1px solid #d9e5e1;border-radius:18px">' +
    '<tr><td style="padding:24px 27px 20px"><span style="display:inline-block;padding:8px 11px;background:#08644e;color:#fff;border-radius:9px;font-size:19px;font-weight:bold">F</span>' +
    '<span style="margin-left:10px;font-size:17px;font-weight:bold">FAST Finance</span>' +
    '<h1 style="margin:22px 0 8px;font-size:24px;line-height:1.2">Your sign-in code</h1>' +
    '<p style="margin:0 0 18px;line-height:1.5">Enter this code in FAST Finance to sign in to <strong>' +
    ffEmailHtml(companyName) + '</strong>.</p>' +
    '<div style="background:#e6f4ed;border:1px solid #cce6d9;border-radius:12px;padding:16px 10px;text-align:center;color:#00523f;' +
    'font-family:Consolas,monospace;font-size:24px;font-weight:bold;letter-spacing:1px;user-select:all"><code>' + displayedCode + '</code></div>' +
    '<p style="margin:12px 0 0;color:#50666a;font-size:13px">Select and copy the code above, then paste it into FAST Finance.</p>' +
    '<p style="margin:14px 0 0;color:#50666a;font-size:13px;line-height:1.55">Valid for 10 minutes and one use. ' +
    'If you did not request a code, you can ignore this email.</p></td></tr>' +
    '<tr><td style="border-top:1px solid #d9e5e1;padding:15px 27px 20px;color:#50666a;font-size:13px;line-height:1.7">' +
    'Support <a href="tel:+93794864818" style="color:#00654d">' + phone + '</a><br>' +
    '<strong>FAST Technologies<sup>©</sup></strong></td></tr></table></div>';
  return {to:email, subject:'FAST Finance sign-in code', name:'FAST Finance', body, htmlBody};
}

function ffRequestCode(data, config) {
  const email = ffEmail(data.email);
  const challenge = ffRandom();
  const cache = CacheService.getScriptCache();
  // Keep the challenge field for older desktop builds, even when there is no usable code.
  const reply = (outcome, retryAt) => ({
    outcome, challenge, retryAfterSeconds:Math.max(0, Math.ceil((retryAt - Date.now()) / 1000))
  });
  const pauseMail = () => {
    const retryAt = Date.now() + FF_CODE_COOLDOWN;
    cache.put(FF_MAIL_PAUSE, String(retryAt), FF_CODE_COOLDOWN / 1000);
    console.warn('FAST Finance could not submit sign-in mail. Check Apps Script mail authorization and quota.');
    return reply('unavailable', retryAt);
  };
  const pausedUntil = Number(cache.get(FF_MAIL_PAUSE));
  if (pausedUntil > Date.now()) return reply('unavailable', pausedUntil);
  let mailAvailable;
  try { mailAvailable = MailApp.getRemainingDailyQuota() > 0; }
  catch (_) { mailAvailable = false; }
  if (!mailAvailable) return pauseMail();
  const result = ffLocked(() => {
    const now = Date.now();
    const counterKey = 'login-workspace:' + Math.floor(now / 60000);
    const count = Number(cache.get(counterKey) ?? 0);
    if (count >= 24) return {outcome:'tooMany',retryAt:(Math.floor(now / 60000)+1)*60000};
    cache.put(counterKey,String(count+1),120);
    const head = ffStoredHead(config);
    const user = head.users.find(u=>u.email === email);
    // Unknown and inactive emails follow the same retry policy without storing their addresses.
    const digest = user ? '' : ffHmac(email, config.key);
    const key = user ? 'FF_LOGIN_V2_' + user.id : 'login-rate-v2:' + digest[0];
    const storedRates = user ? null : JSON.parse(cache.get(key) ?? '{}');
    const stored = user ? JSON.parse(config.props.getProperty(key) ?? '{}') : storedRates[digest] ?? {};
    const record = user && stored.version !== user.version ? {} : stored;
    const lastRequest = record.lastRequest ?? record.recent?.slice(-1)[0] ?? 0;
    // The previous gateway retained the hourly count after verification and emptied valid.
    const previousSignIn = record.lastRequest === undefined && record.valid?.length === 0;
    const recent = previousSignIn ? [] : (record.recent ?? []).filter(value => value > now - FF_ONE_HOUR);
    const cooldown = lastRequest + FF_CODE_COOLDOWN;
    if (recent.length >= 5) return {outcome:'tooMany',retryAt:Math.max(cooldown,recent[0] + FF_ONE_HOUR)};
    if (lastRequest && now < cooldown) return {outcome:'cooldown',retryAt:cooldown};

    const rate = {lastRequest:now, recent:[...recent, now]};
    const retryAt = now + FF_CODE_COOLDOWN;
    if (!user) {
      // Bound the cache keys so unknown addresses cannot crowd out session entries.
      const recentAddresses = Object.entries(storedRates)
        .filter(([address,entry]) => address !== digest && entry.lastRequest > now - FF_ONE_HOUR)
        .slice(-15);
      recentAddresses.push([digest,rate]);
      cache.put(key, JSON.stringify(Object.fromEntries(recentAddresses)), FF_ONE_HOUR / 1000);
      return {outcome:'requested',retryAt};
    }
    const code = ffRandom().slice(0, 12).toUpperCase();
    const valid = (record.valid ?? []).filter(value => value.expires > now && value.tries < 5);
    valid.push({
      challenge, digest:ffHmac('code/' + user.id + '/' + challenge + '/' + code, config.key),
      expires:now + 10 * 60 * 1000, version:user.version, tries:0
    });
    config.props.setProperty(key, JSON.stringify({version:user.version, ...rate, valid}));
    return {outcome:'requested',retryAt, mail:{company:head.company.name,code}};
  });
  if (result.mail) {
    try {
      MailApp.sendEmail(ffSignInMail(email,result.mail.company,result.mail.code));
    } catch (_) {
      return pauseMail();
    }
  }
  return reply(result.outcome, result.retryAt);
}

function ffVerifyCode(data, config, now) {
  const email = ffEmail(data.email);
  const code = typeof data.code === 'string' ? data.code.replace(/[\s-]/g, '').toUpperCase() : '';
  const challenge = data.challenge;
  const failure = 'That code is invalid, expired, or already used. Request another code if needed.';
  ffNeed(typeof challenge === 'string' && /^[a-f0-9]{64}$/.test(challenge) && /^[A-F0-9]{12}$/.test(code), failure);
  const verified = ffLocked(() => {
    const head = ffStoredHead(config);
    const user = head.users.find(u=>u.email === email);
    ffNeed(user, failure);
    const key = 'FF_LOGIN_V2_' + user.id;
    const record = JSON.parse(config.props.getProperty(key) ?? '{}');
    const match = (record.valid ?? []).find(value => value.challenge === challenge);
    ffNeed(match && match.version === user.version && match.expires > Date.now() && match.tries < 5, failure);
    if (!ffEqual(ffHmac('code/' + user.id + '/' + challenge + '/' + code, config.key), match.digest)) {
      match.tries++;
      config.props.setProperty(key, JSON.stringify(record));
      throw new FinanceError(failure);
    }
    // Successful sign-in clears the hourly count but keeps the short cooldown.
    const lastRequest = record.lastRequest ?? record.recent?.slice(-1)[0] ?? now;
    config.props.setProperty(key, JSON.stringify({version:user.version, lastRequest, recent:[], valid:[]}));
    const remembered = data.remember === true ? ffIssueRemembered(user, config, now) : null;
    return {head,user,remembered};
  });
  const {head,user,remembered} = verified;
  const response = ffSignInReply(config,head,user,now,remembered,data.compact === true);
  if (remembered) response.remembered = {credential:remembered.credential,expires:remembered.expires};
  return response;
}

function ffSignInReply(config, head, user, now, remembered, compact) {
  head = ffStoredHead(config);
  const state = ffRead(config,head);
  const full = state.users[user.id];
  if (!full?.active || full.version !== user.version) return {signInRequired:true};
  const day = ffBusinessDay(state.company,now);
  return {token:ffStartSession(full,config,now,remembered),
    snapshot:compact ? ffCompactSnapshot(state,full,day) : ffSnapshot(state,full,day)};
}

function ffReplacementEmail(config, target, data, send = false) {
  ffNeed(target?.role === 'admin' && !target.deleted && (target.revision ?? target.version) === data.revision,
    'Refresh and reopen the administrator’s account.');
  const email = ffEmail(data.email);
  ffNeed(email !== target.email,'Enter a different sign-in email.');
  const key = 'FF_EMAIL_CHANGE_' + target.id;
  const now = Date.now();
  const previous = JSON.parse(config.props.getProperty(key) ?? '{}');
  const prefix = 'email/' + target.id + '/' + data.revision + '/' + email + '/';
  if (send) {
    ffNeed(!previous.sent || now-previous.sent >= FF_CODE_COOLDOWN,'Wait one minute before sending another verification code.');
    const code = ffRandom().slice(0,12).toUpperCase();
    const displayed = code.match(/.{4}/g).join('-');
    config.props.setProperty(key,JSON.stringify({sent:now,tries:0,digest:ffHmac(prefix + code,config.key)}));
    MailApp.sendEmail({to:email,subject:'Verify your FAST Finance administrator email',
      body:'Confirm the new sign-in email in FAST Finance with this one-time code.\n\n' + displayed +
        '\n\nThe code expires in 10 minutes.'});
    return {sent:true};
  }
  const code = typeof data.emailCode === 'string' ? data.emailCode.replace(/[\s-]/g,'').toUpperCase() : '';
  ffNeed(previous.sent && now-previous.sent < 600000 && previous.tries < 5 && /^[A-F0-9]{12}$/.test(code),
    'Enter the verification code sent to the new administrator email.');
  if (!ffEqual(previous.digest,ffHmac(prefix + code,config.key))) {
    config.props.setProperty(key,JSON.stringify({...previous,tries:previous.tries+1}));
    throw new FinanceError('The administrator email verification code did not match.');
  }
  return key;
}

function ffRoute(request, config, now) {
  ffNeed(request && request.version === FF_PROTOCOL && typeof request.action === 'string', 'Update the Windows app or the Apps Script gateway.');
  const action = request.action;
  const data = request.data ?? {};
  ffNeed(data && typeof data === 'object' && !Array.isArray(data), 'Invalid request data.');
  const stamp = new Date(now).toISOString();
  const setupValid = proof => Number(config.props.getProperty('FF_SETUP_EXPIRES')) > now &&
    /^[a-f0-9]{64}$/.test(proof) && ffEqual(ffHmac('setup/' + proof, config.secret),config.props.getProperty('FF_SETUP'));
  if (action === 'status') {
    const ready = !!ffStoredHead(config).company;
    if (!ready && data.setupKey !== undefined) {
      const proof = String(data.setupKey).trim().toLowerCase();
      ffNeed(setupValid(proof),'The one-time setup key is invalid or expired. Run prepareFastFinance for a fresh key.');
    }
    return {ready,storage:'google-sheets',release:FF_GATEWAY_RELEASE,features:FF_GATEWAY_FEATURES};
  }
  if (action === 'initialize') {
    ffNeed(!ffStoredHead(config).company,'This workspace is already initialized. Choose Sign in.');
    const proof = typeof data.setupKey === 'string' ? data.setupKey.trim().toLowerCase() : '';
    ffNeed(setupValid(proof),'The one-time setup key is invalid or expired. Run prepareFastFinance for a fresh key.');
    return ffLocked(() => {
      const state = ffRead(config);
      ffNeed(!state.company, 'This workspace is already initialized. Choose Sign in.');
      ffNeed(setupValid(proof),'The one-time setup key is invalid or expired. Run prepareFastFinance for a fresh key.');
      const today = ffBusinessDay({...data.company,timeZone:ffTimeZone(data.company?.timeZone ?? (data.company?.country === 'AF' ? 'Asia/Kabul' : 'UTC'))},now);
      const changes = ffInitialize(data, today, ffRandom);
      ffAppend(config, {id:ffRandom(), actor:'setup', stamp, action, hash:'', changes}, state);
      config.props.setProperty('FF_INITIALIZED', 'yes');
      config.props.deleteProperty('FF_SETUP');
      config.props.deleteProperty('FF_SETUP_EXPIRES');
      return {ready:true};
    });
  }
  if (action === 'login.request') return ffRequestCode(data, config);
  if (action === 'login.verify') return ffVerifyCode(data, config, now);
  if (action === 'login.resume') return ffResumeRemembered(data, config, now);
  if (action === 'logout') return ffLogout(request, data, config, now);
  if (!ffSession(request, config, now)) return {signInRequired:true};
  if (action === 'connection') {
    const session = ffSession(request,config,now);
    const head = ffStoredHead(config);
    if (!head.users.some(user=>user.id === session.id && user.version === session.version)) return {signInRequired:true};
    return {connected:true,revision:head.count};
  }
  function authenticated() {
    const activeSession = ffSession(request, config, Date.now());
    if (!activeSession) return {signInRequired:true};
    const head = ffStoredHead(config);
    if (!head.users.some(user=>user.id === activeSession.id && user.version === activeSession.version)) return {signInRequired:true};
    if (action === 'snapshot' && data.revision === head.count && data.businessDate === ffBusinessDay(head.company,now)) {
      return {unchanged:true,revision:head.count};
    }
    const state = ffRead(config,head);
    const user = state.users[activeSession.id];
    if (!user?.active || user.version !== activeSession.version) return {signInRequired:true};
    const today = ffBusinessDay(state.company,now);
    if (action === 'snapshot') return data.compact === true ? ffCompactSnapshot(state,user,today) : ffSnapshot(state,user,today);
    if (action === 'snapshot.page') return ffSnapshotPage(state,user,today,data);
    if (action === 'ledger.page') return ffLedgerPage(state,user,data);
    if (action === 'report.summary') return ffReportSummary(state,user,data);
    if (action === 'operation.status') return {committed:state.keys.has(user.id + '/' + data.id)};
    if (['storage.verify','storage.checkpoint','storage.archive'].includes(action)) {
      ffNeed(user.role === 'admin','Only administrators can verify or checkpoint the workbook.');
      if (action === 'storage.verify') return ffVerifyStorage(config,head);
      if (action === 'storage.archive') return ffArchiveWorkbook(config,state,data,today);
      return ffSaveCheckpoint(config,state);
    }
    if (action === 'user.email.request') {
      ffNeed(user.role === 'admin','Only administrators can change administrator email addresses.');
      const email = ffEmail(data.email);
      ffNeed(!Object.values(state.users).some(row=>row.id!==data.id && row.email===email),'That email already has an account.');
      return ffReplacementEmail(config,state.users[data.id],data,true);
    }
    ffNeed(ffMayWrite(user, action), 'Your role does not have permission for this operation.');
    const id = request.requestId;
    ffNeed(typeof id === 'string' && /^[a-f0-9]{32,64}$/.test(id), 'The app needs a valid operation ID.');
    const hash = ffHmac(action + '\n' + JSON.stringify(data), config.secret);
    const existing = state.keys.get(user.id + '/' + id);
    if (existing) {
      ffNeed(ffEqual(hash, existing.hash), 'This operation ID was already used for different content.');
      return {id, repeated:true};
    }
    ffNeed(!state.ids.has(id), 'This operation ID already belongs to another entry.');
    const changes = ffRecord(action, data, state, user, id, today, stamp);
    const target = action === 'user.update' ? state.users[data.id] : null;
    const emailChange = target?.role === 'admin' && changes[0].record.email !== target.email ?
      ffReplacementEmail(config,target,data) : null;
    const previousVersion = state.users[changes[0]?.record?.id]?.version;
    ffAppend(config, {id, stamp, actor:user.id, action, hash, changes}, state);
    // A committed user version change already revokes access. Cleaning up
    // secrets here also frees space for future accounts in Script Properties.
    if (action === 'user.delete' || action === 'user.update') {
      const updated = changes[0].record;
      if (previousVersion !== updated.version) {
        try {
          config.props.deleteProperty(ffRememberKey(updated.id));
          config.props.deleteProperty('FF_LOGIN_V2_' + updated.id);
          if (emailChange) config.props.deleteProperty(emailChange);
        } catch (_) {
          console.warn('FAST Finance: obsolete sign-in state could not be removed.');
        }
      }
    }
    return {id};
  }
  return ['snapshot','snapshot.page','ledger.page','operation.status','report.summary'].includes(action) ? authenticated() : ffLocked(authenticated);
}

function ffJson(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ffJson({ok:true,service:'FAST Finance',version:FF_PROTOCOL,release:FF_GATEWAY_RELEASE});
}

function doPost(e) {
  try {
    const body = e?.postData?.contents;
    ffNeed(typeof body === 'string' && body.length <= 100000, 'The request is missing or too large.');
    let request;
    try { request = JSON.parse(body); }
    catch (_) { throw new FinanceError('The request format is invalid.'); }
    ffNeed(request?.version === FF_PROTOCOL,'Update the Windows app and Apps Script gateway together.');
    const data = ffRoute(request, ffUpgradeStorage(ffConfig()), Date.now());
    if (data?.signInRequired) return ffJson({ok:false, signInRequired:true, error:'Your session has expired. Sign in again.'});
    return ffJson({ok:true, data});
  } catch (error) {
    if (error instanceof FinanceError) return ffJson({ok:false,error:error.message});
    console.error('FAST Finance: an internal storage or gateway operation failed.');
    return ffJson({ok:false, retryable:true, error:'The workspace could not complete the request. Check the deployment and try again.'});
  }
}

return {get:doGet,post:doPost,prepare:prepareFastFinance};
})();

function doGet(event) { return FF_SERVER.get(event); }
function doPost(event) { return FF_SERVER.post(event); }
function prepareFastFinance() { return FF_SERVER.prepare(); }
