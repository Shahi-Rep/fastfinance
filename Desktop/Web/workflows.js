'use strict';

function modalPost(title, content, options) {
  const edit = options.edit;
  return showDialog(edit ? 'Edit '+edit.kind.toLowerCase() : title,content+(edit ? editReasonField() : ''),{
    wide:options.wide,subtitle:options.subtitle,submit:edit ? 'Save changes' : options.submit ?? 'Save',extra:options.extra,danger:options.danger,
    onSubmit:async form => {
      const data = options.read ? options.read(form) : values(form);
      if (edit) await saveEntryEdit(edit,form,data);
      else {
        await write(options.action,data);
        options.afterSave?.(data);
        toast(options.success ?? 'Saved.');
      }
    }
  });
}
const grid = content => '<div class="form-grid">' + content + '</div>';
const textarea = (name,value='',max=500) => `<textarea name="${esc(name)}" maxlength="${max}">${esc(value)}</textarea>`;
const reference = (required=false,value='') => field('Reference',input('reference',value,{max:80,required,placeholder:required ? '' : 'Optional'}));
const description = (label='Description',required=false,value='') =>
  field(label,`<textarea name="memo" maxlength="500" ${required ? 'required' : ''}>${esc(value)}</textarea>`,{className:'full'});
const postingDate = (day=today()) => field('Posting date',dateInput('date',day,'max="'+esc(today())+'"'));
const editReasonField = () => field('Reason for editing','<textarea name="editReason" maxlength="500" required></textarea>');
async function saveEntryEdit(edit, form, changes) {
  const reason = form.elements.editReason.value.trim();
  if (reason.length < 3) throw new Error('Enter a reason for editing this entry.');
  const {editReason, ...entry} = changes;
  await write('journal.edit',{id:edit.id,reason,entry});
  toast('Changes saved and sent for review.');
}
const chartOptions = filter => (ui.snapshot.accounts ?? []).filter(a=>ffAccountEnabled(a) && filter(a)).map(a=>[a.id,a.code+' · '+a.name]);
const cashAccounts = () => chartOptions(a=>a.kind==='cash' && ffCompanyCashAllowed(ui.snapshot.user,ui.snapshot.company,a.id));
const canPostStaffCash = () => ui.snapshot.custody?.enabled && ui.snapshot.custody.postingEnabled !== false;
function accountSelect(name, accounts, initial, required = true) {
  const selected = accounts.some(([id])=>id===initial) ? initial : '';
  return select(name,[['',accounts.length ? 'Select an account' : 'No eligible accounts available'],...accounts],
    selected,required ? 'required' : '');
}
const baseCode = () => ui.snapshot.company.base;
function entryCurrencyField(currency=baseCode()) {
  return feature('entryCurrencies')
    ? field('Currency',select('currency',ui.snapshot.company.currencies,currency)) : '';
}
function entryRateNotice() {
  return feature('entryCurrencies') ? '<p class="help full" data-entry-rate hidden></p>' : '';
}
function describeEntryCurrency(form) {
  const selected = form.querySelector('[name=currency]');
  const notice = form.querySelector('[data-entry-rate]');
  if (!selected) return;
  const date = form.querySelector('[name=date]') ?? form.querySelector('[name=openingDate]');
  const amountLabel = form.querySelector('[data-entry-amount]');
  function update() {
    const currency = selected.value;
    if (amountLabel) amountLabel.textContent = 'Amount · ' + currency;
    if (!notice) return;
    notice.hidden = currency === baseCode();
    if (notice.hidden) return;
    const quote = (ui.snapshot.rates ?? []).filter(row => row.currency === currency && row.date <= date.value)
      .sort((a,b)=>b.date.localeCompare(a.date))[0];
    notice.textContent = quote ? '1 ' + baseCode() + ' = ' + formatRate(ffRatePerBase(quote)) + ' ' + currency +
      ' · Rate effective ' + humanDate(quote.date) : 'A dated ' + currency + '-to-' + baseCode() +
      ' rate is needed in Settings → Exchange rates.';
  }
  selected.addEventListener('change',update);
  date.addEventListener('change',update);
  update();
}
function formatRate(rate) {
  return (rate / 1e8).toFixed(8).replace(/0+$/,'').replace(/\.$/,'');
}
function formatPostedRate(rate) {
  return formatRate(ffRatePerBase(typeof rate === 'number' ? {rate} : rate));
}
const cashField = (name='cash',caption='Cash or bank account',initial='bank') => field(caption,accountSelect(name,cashAccounts(),initial));
const projectField = (value='') => enabled('projects') && ui.snapshot.projects?.length ?
  field('Project',select('projectId',[['','No project'],...ui.snapshot.projects.map(p=>[p.id,p.code+' · '+p.name])],value)) : '';
const docFor = id => ui.snapshot.documents?.find(d=>d.id===id);
const journalFor = id => ui.snapshot.journals?.find(j=>j.id===id);

function switchDialog(action) {
  if (!dialog.open) { action(); return; }
  dialog.addEventListener('close',() => {
    try { action(); }
    catch (error) { toast(error.message,true); }
  },{once:true});
  closeDialog(true);
}

function chooseEntry() {
  showDialog('New entry',`<div class="flow">
    <div class="check-list">
    ${[['Income','Record money received','income'],['Expense','Record a payment or expense','expense'],['Transfer','Move money between accounts','cash']]
      .map(([kind,caption,icon])=>'<div class="entry-choice">'+button(kind,'cash.post',{value:kind,icon,
        disabled:kind === 'Transfer' && !transferLocations().sources.length}) + '<span class="sub">' + caption + '</span></div>').join('')}
    </div>
    <div class="actions">
    ${button('Journal entry','journal.post',{icon:'ledger'})}
    ${isAdmin() ? button('Opening balances','opening',{icon:'book'}) : ''}
    ${enabled('sales') ? button('Sales invoice','document',{value:'Invoice',icon:'sales'}) : ''}
    ${enabled('purchases') ? button('Supplier bill','document',{value:'Bill',icon:'purchases'}) : ''}
    </div></div>`);
}

function postCash(type, edit) {
  if (type === 'Transfer') { postTransfer(edit); return; }
  const initial = edit?.edit.fields ?? {};
  const choices = chartOptions(a => type==='Income'
    ? (a.id !== 'sales' || ffSellsProducts(ui.snapshot.company)) && (a.type==='Revenue' || a.type==='Equity' || a.type==='Liability' && a.kind!=='control')
    : a.kind==='' && ['Expense','Liability','Asset','Equity'].includes(a.type));
  const staffCash = canPostStaffCash();
  const locations = staffCash ? [[FF_STAFF_CASH,'My cash in hand'],...cashAccounts()] : cashAccounts();
  const expenseTypes = feature('operatingExpenseTypes') ? ui.snapshot.operatingExpenseTypes ?? [] : [];
  const updateGateway = 'Update the deployed Apps Script and reopen FAST Finance to choose an operating expense type.';
  const expenseField = type === 'Expense' ? `<div class="full flow" data-operating-expense hidden>
    ${expenseTypes.length ? field('Operating expense type',select('expenseType',
      [['','Select an expense type'],...expenseTypes.map(row=>[row.id,row.label])],initial.expenseType ?? '','disabled')) +
      `<div data-expense-detail hidden>
        ${field('Specify the expense type',input('expenseTypeDetail',initial.expenseTypeDetail,{max:120,attributes:'disabled'}))}
      </div>` : '<p class="help">'+esc(updateGateway)+'</p>'}
  </div>` : '';
  const currencyNotice = !feature('entryCurrencies') && ui.snapshot.company.currencies?.length > 1
    ? '<p class="help full">Update the deployed Apps Script to choose other currencies for new entries.</p>' : '';
  const form = modalPost(type==='Income' ? 'Record income' : 'Record payment',grid(
    postingDate(initial.date) + entryCurrencyField(initial.currency) +
    field('Amount · '+baseCode(),amountInput('amount',initial.amount)).replace('<span>', '<span data-entry-amount>') +
    field(type==='Income' ? 'Deposit to' : 'Pay from',
      accountSelect('cash',locations,initial.cash ?? (staffCash ? FF_STAFF_CASH : 'bank'))) +
    field(type==='Income' ? 'Income or offset account' : 'Expense or offset account',
      accountSelect('other',choices,initial.other ?? (type==='Income' ? 'services' : 'opex'))) +
    expenseField + reference(false,initial.reference) + projectField(initial.projectId) + entryRateNotice() + currencyNotice + description('Description',false,initial.memo)
  ),{action:'cash.post',edit,read:form=>{
    const data = values(form);
    if (type === 'Expense' && data.other === 'opex' && !expenseTypes.length) throw new Error(updateGateway);
    return {...data,type};
  },submit:'Post entry'});
  if (type === 'Expense') {
    const group = form.querySelector('[data-operating-expense]');
    const detail = form.querySelector('[data-expense-detail]');
    const {other,expenseType,expenseTypeDetail} = form.elements;
    function updateExpenseFields() {
      const operating = other.value === 'opex';
      group.hidden = !operating;
      if (!expenseType) return;
      expenseType.disabled = !operating;
      expenseType.required = operating;
      const describe = operating && expenseType.value === 'other';
      detail.hidden = !describe;
      expenseTypeDetail.disabled = !describe;
      expenseTypeDetail.required = describe;
    }
    other.addEventListener('change',updateExpenseFields);
    expenseType?.addEventListener('change',updateExpenseFields);
    updateExpenseFields();
  }
  describeEntryCurrency(form);
}

function transferLocations() {
  const office = cashAccounts().map(([id,name])=>({id,name}));
  const staff = canPostStaffCash() ? ui.snapshot.custody.holders.map(person=>({
    id:'staff/' + person.id,person:person.id,active:person.active,
    name:'Cash on hand ('+(person.role === 'admin' ? 'Admin' : FF_ROLE_NAMES[person.role])+') · '+person.name
  })) : [];
  const self = ui.snapshot.user.id;
  const recipients = new Set(ui.snapshot.custody?.recipients.map(person=>person.id));
  function targets(source) {
    if (!source) return [];
    if (!source.person) return [...office.filter(row=>row.id!==source.id),...staff.filter(row=>isAdmin() && row.active)];
    const handoffs = source.person === self ? staff.filter(row=>recipients.has(row.person)) : [];
    return [...(isAdmin() ? office : []),...handoffs];
  }
  const sources = [...office,...staff.filter(row=>isAdmin() || row.person === self)].filter(row=>targets(row).length);
  return {sources,targets};
}

function postTransfer(edit) {
  const {sources,targets} = transferLocations();
  const initial = edit?.edit.fields ?? {};
  const choices = sources.filter(row=>!edit || !row.person).map(row=>[row.id,row.name]);
  const form = showDialog(edit ? 'Edit transfer' : 'Transfer funds',grid(postingDate(initial.date) + entryCurrencyField(initial.currency) +
    field('From account',accountSelect('cash',choices,initial.cash ?? 'bank')) +
    field('To account',select('other',[['','Select destination account']],'','required')) +
    field('Amount · '+baseCode(),amountInput('amount',initial.amount)).replace('<span>','<span data-entry-amount>') +
    reference(false,initial.reference) + projectField(initial.projectId) + entryRateNotice() + description('Description',false,initial.memo))+
    (edit ? editReasonField() : ''),{submit:edit ? 'Save changes' : 'Post transfer',onSubmit:async current=>{
      const data=values(current);
      const source=sources.find(row=>row.id===data.cash);
      const target=targets(source).find(row=>row.id===data.other);
      if (!source || !target) throw new Error('Choose eligible source and destination cash accounts.');
      if (edit) { await saveEntryEdit(edit,current,data); return; }
      if (source.person && target.person) await write('custody.move',{...data,type:'Handoff',person:target.person});
      else if (source.person) await write('custody.move',{...data,type:'Return',person:source.person,cash:target.id});
      else if (target.person) await write('custody.move',{...data,type:'Allocate',person:target.person,cash:source.id});
      else await write('cash.post',{...data,type:'Transfer'});
      toast('Transfer saved.');
    }});
  const {cash,other,reference:ref} = form.elements;
  const source = () => sources.find(row=>row.id===cash.value);
  function updateReference() {
    ref.required = !!(source()?.person || targets(source()).find(row=>row.id===other.value)?.person);
    ref.placeholder = ref.required ? 'Required for staff transfers' : 'Optional';
  }
  function setDestinations() {
    const previous = other.value;
    const choices = targets(source());
    other.replaceChildren(new Option(cash.value ? 'Select destination account' : 'Select source account first',''),
      ...choices.map(row=>new Option(row.name,row.id)));
    other.value = choices.some(row=>row.id === previous) ? previous : '';
    updateReference();
  }
  cash.addEventListener('change',setDestinations);
  other.addEventListener('change',updateReference);
  setDestinations();
  if (initial.other) other.value = initial.other;
  describeEntryCurrency(form);
}

function lineRows(form, markup, min, max, initial) {
  const container = form.querySelector('[data-lines]');
  const append = defaults => {
    if (container.children.length >= max) { toast('This entry allows up to '+max+' rows.',true); return; }
    container.insertAdjacentHTML('beforeend',markup(defaults));
    steps();
  };
  const steps = () => {
    for (const btn of container.querySelectorAll('[data-remove-line]')) btn.disabled = container.children.length <= min;
  };
  for (const defaults of initial) append(defaults);
  form.querySelector('[data-add-line]').addEventListener('click',()=>append({}));
  container.addEventListener('click',event => {
    const target=event.target.closest('[data-remove-line]');
    if (!target || container.children.length<=min) return;
    target.closest('[data-entry-row]').remove();
    steps();
  });
}
function removeLine() {
  return '<button type="button" class="btn small icon" data-remove-line aria-label="Remove row">×</button>';
}
function lineData(form) {
  return [...form.querySelectorAll('[data-entry-row]')].map(row=>
    Object.fromEntries([...row.querySelectorAll('[name]')].map(input=>[input.name,input.value])));
}

function postJournal(opening = false, edit) {
  const initial = edit?.edit.fields ?? {};
  const accounts = chartOptions(a=>ffManualAccount(a) && (a.kind!=='cash' || ffCompanyCashAllowed(ui.snapshot.user,ui.snapshot.company,a.id)));
  const body = grid((opening ? field('Start of the books',input('openingDate',ui.snapshot.company.booksStart,{readonly:true})) : postingDate(initial.date)) +
    entryCurrencyField(initial.currency) + reference(false,initial.reference) + projectField(initial.projectId) + entryRateNotice() + description('Description',false,initial.memo)) +
    `<div><h3>Debit and credit lines</h3><p class="sub">Enter line amounts in the selected currency. Match the totals on both sides.</p>
    <div data-lines></div><button class="btn small" type="button" data-add-line>Add line</button></div>`;
  const form = modalPost(opening ? 'Post opening balances' : 'Post journal entry',body,{
    wide:true,edit,submit:'Post balanced journal',action:opening ? 'opening.post' : 'journal.post',
    subtitle:opening ? 'Record beginning balances against opening equity or other accounts in a balanced journal.' : '',
    read:f=>({...values(f),lines:lineData(f)})
  });
  lineRows(form, defaults => `<div class="row-wrap" data-entry-row>
    ${field('Account',accountSelect('account',accounts,defaults.account),{className:'grow'})}
    ${field('Side',select('side',['Debit','Credit'],defaults.side ?? 'Debit'))}
    ${field('Amount',amountInput('amount',defaults.amount))}${removeLine()}</div>`,2,30,
    initial.lines ?? [{side:'Debit',account:'bank'},{side:'Credit',account:opening?'opening':'opex'}]);
  describeEntryCurrency(form);
}

function chartAccounts(manage = false) {
  const canManage = isAdmin() && feature('accountManagement');
  const managing = manage && canManage;
  const columns = ['Code','Name','Type','Use','Status'];
  if (managing) columns.push('');
  const rows = [...ui.snapshot.accounts].sort((a,b)=>a.code.localeCompare(b.code)).map(a=>{
    const use = a.kind==='custody' ? tag('Staff cash control') : a.kind==='control' ? tag('Linked to a module') :
      a.kind==='cash' ? tag(ffCashLocation(a) === 'bank' ? 'Bank' : 'Physical cash','good') : '—';
    const status = ffAccountEnabled(a) ? tag('Active','good') : tag('Disabled','warn');
    const row = [esc(a.code),esc(a.name),esc(a.type),use,status];
    if (managing) row.push(button('Edit','account.edit',{value:a.id,small:true}));
    return row;
  });
  const updateNotice = isAdmin() && !canManage ? alert('Update the workspace Apps Script to rename or disable accounts.','warn') : '';
  const create = isAdmin() ? button('Create account','account.add',{kind:'primary',icon:'plus'}) : '';
  const manageButton = canManage ? managing ? button('Back to chart','accounts') : button('Manage accounts','account.manage') : '';
  showDialog(managing ? 'Manage accounts' : 'Chart of accounts',updateNotice+table(columns,rows),{
    wide:true,extra:manageButton+create,
    subtitle:managing ? 'Rename accounts or disable them once all balances are zero. Their history stays in the books.' : ''
  });
}
function cashPolicyFields(account = {id:''}) {
  return `<div class="full flow" data-cash-policy>${field('Cash location',select('location',
    [['safe','Physical cash · safe or custodian'],['bank','Bank account']],ffCashLocation(account)))}
    ${checkbox('overdraft','yes','Allow bank overdrafts','Enable only if this account can hold a negative bank balance.',ffCashOverdraft(account))}</div>`;
}
function attachCashPolicy(form) {
  const group=form.querySelector('[data-cash-policy]');
  if (!group) return;
  const fields=form.elements;
  const update=()=>{
    group.hidden=!!fields.cash && !fields.cash.checked;
    fields.overdraft.closest('label').hidden=fields.location.value!=='bank';
  };
  fields.cash?.addEventListener('change',update);
  fields.location.addEventListener('change',update);
  update();
}
function accountForm() {
  const form=modalPost('Create account',grid(
    field('Account code',input('code','',{required:true,max:16}))+
    field('Account name',input('name','',{required:true,max:100,placeholder:'Office safe or Owner cash'}))+
    field('Account type',select('type',FF_TYPES,'Asset'))+
    checkbox('cash','yes','Cash or bank account','Choose this for a safe, bank account or company cash held by an owner.',false)+cashPolicyFields()
  ),{action:'account.create',submit:'Create account',read:form=>{
    const data=values(form); return {...data,cash:data.cash==='yes',overdraft:data.overdraft==='yes'};
  }});
  attachCashPolicy(form);
}
function editAccount(id) {
  const account = ui.snapshot.accounts.find(row=>row.id===id);
  if (!account || !isAdmin() || !feature('accountManagement')) return;
  const form=modalPost('Edit account',grid(
    field('Account name',input('name',account.name,{required:true,max:100}))+
    checkbox('active','yes','Available for new entries','Bring every balance to zero before disabling.',ffAccountEnabled(account))+
    (account.kind==='cash' ? cashPolicyFields(account) : '')
  ),{
    subtitle:account.code+' · '+account.type,action:'account.update',submit:'Save account',
    extra:button('Back to accounts','account.manage'),
    read:form=>({...values(form),id,version:account.version ?? '',active:form.elements.active.checked,
      overdraft:form.elements.overdraft?.checked ?? false})
  });
  attachCashPolicy(form);
}

function reviewableJournal(id) {
  if (!feature('adminReviewExemption')) return false;
  return journalFor(id)?.reviewable ?? ui.snapshot.journalIndex.find(entry=>entry.id===id)?.reviewable ?? false;
}

function journalDetailContent(j) {
  const note=journalDescription(j);
  const project=ui.snapshot.projects?.find(p=>p.id===j.projectId);
  const transactionRate = j.conversion && exchangeRateText(j.conversion);
  const foreign = j.exchange && j.exchange.currency !== baseCode() ? j.exchange : null;
  const columns = ['Account', 'Debit ('+baseCode()+')','Credit ('+baseCode()+')'];
  if (j.conversion) columns.push('Original amount');
  else if (foreign) columns.push('Original ('+foreign.currency+')');
  const editedAt = j.correction && new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short',
    timeZone:ui.snapshot.company.timeZone || 'UTC'}).format(new Date(j.stamp));
  return `<div class="flow">
    <div class="actions">${tag(humanDate(j.date))}${tag('Entered by '+j.actor)}${project ? tag(project.name) : ''}
      ${j.replacedBy ? tag('Superseded','warn') : j.reversedBy ? tag('Reversed','warn') : ''}
      ${j.reversalOf ? tag('Reversal') : ''}${editedAt ? tag('Edited '+editedAt,'warn') : ''}</div>
    ${j.correction ? '<p><strong>Reason for editing</strong><br>'+esc(j.correction.reason)+'</p>' : ''}
    ${j.reference ? '<strong>'+esc(j.reference)+'</strong>' : ''}${note ? '<p>'+esc(note)+'</p>' : ''}
    ${j.conversion ? '<p class="help">'+esc(exchangeAmounts(j.conversion,!!j.reversalOf).map(amount=>money(amount.number,amount.currency)).join(' → '))+'</p>' : ''}
    ${transactionRate ? '<p class="help">'+esc('Exchange rate · '+transactionRate)+'</p>' : ''}
    ${foreign ? '<p class="help">' + esc('Posted rate 1 '+baseCode()+' = '+formatPostedRate(foreign)+' '+foreign.currency) + '</p>' : ''}
    ${table(columns,j.lines.map(l=>[esc(accountName(l.account)),cellMoney(l.debit),cellMoney(l.credit),
      ...(j.conversion || foreign ? [l.original === undefined ? '—' : cellMoney(l.original,l.currency ?? foreign?.currency)] : [])]))}</div>`;
}

function reviewHistory(id) {
  const rows=ui.snapshot.reviews?.filter(row=>row.journalId===id).reverse() ?? [];
  return rows.length ? '<h3>Review history</h3>'+table(['Status','User','Date','Note'],rows.map(r=>[
      statusTag(r.status),esc(r.author),humanDate(r.stamp),esc(r.memo || '—')
    ])) : '';
}

function journalDetails(id) {
  const j=journalFor(id);
  if (!j) throw new Error('This entry is unavailable.');
  const reverse=['Income','Payment','Transfer','Journal','Opening balance','Payroll','Currency valuation'].includes(j.kind) &&
    !j.custody && !j.reversedBy && !j.reversalOf && canEnter();
  showDialog(j.kind,journalDetailContent(j)+reviewHistory(id),{wide:true,extra:
    (j.documentId && docFor(j.documentId) ? button('View document','document.details',{value:j.documentId}) : '') +
    (j.edit && feature('entryCorrections') ? button('Edit','journal.edit',{value:id,icon:'edit',kind:'primary'}) : '') +
    (j.correction ? button('Previous posting','journal.details',{value:j.correction.originalId}) : '') +
    (reviewableJournal(id) ? button('Review','journal.review',{value:id}) : '') +
    (reverse ? button('Reverse','journal.reverse',{value:id,kind:'danger'}) : '')});
}
function journalReview(id) {
  if (!reviewableJournal(id)) throw new Error('This entry is outside your review access.');
  const journal=journalFor(id);
  const entry=journal ?? ui.snapshot.journalIndex.find(j=>j.id===id);
  const details=journal ? journalDetailContent(journal) : `<div class="actions">${tag(humanDate(entry.date))}${tag('Entered by '+entry.actor)}</div>`;
  modalPost('Review '+entry.kind,details+reviewHistory(id)+grid(
    field('Review status',select('status',[['','Pending review'],['Reviewed','Approved'],['Flagged','Flagged'],['Resolved','Resolved']],''))+
    field('Review notes',textarea('memo'),{className:'full',help:'Required when flagging or resolving.'})),{
    wide:true,action:'journal.review',submit:'Save review',read:form=>{
      const data=values(form);
      if (!data.status) throw new Error('Choose a review status.');
      if (data.status !== 'Reviewed' && data.memo.trim().length < 3) {
        throw new Error(data.status === 'Flagged' ? 'Add a reason when flagging an entry.' : 'Add a reason when resolving an entry.');
      }
      return {...data,id};
    }
  });
}
function editJournal(id) {
  const j = journalFor(id);
  if (!j?.edit || !feature('entryCorrections')) throw new Error('This entry cannot be edited.');
  const {action,fields} = j.edit;
  const forms = {
    'cash.post':()=>postCash(fields.type,j),
    'journal.post':()=>postJournal(false,j),
    'payroll.post':()=>postPayroll(j),
    'currency.exchange':()=>currencyExchangeForm(j),
    'document.post':()=>addDocument(fields.type,j),
    'document.pay':()=>settleDocument(fields.id,j)
  };
  forms[action]();
}
function journalReverse(id) {
  const row=journalFor(id);
  modalPost('Reverse posting',grid(postingDate(row.date>today()?row.date:today())+reference()+description('Reversal reason',true)),{
    action:'journal.reverse',subtitle:'A new journal will offset the original debit and credit lines.',
    read:form=>({...values(form),id}),submit:'Post reversal'});
}

function contactForm(id) {
  ffNeed(ui.snapshot.company.contactsEnabled !== false, 'Enable the contact directory in Company settings.');
  const newType = id === 'new-supplier' ? 'Supplier' : 'Customer';
  if (id === 'new-supplier' || id === 'new-customer') id = undefined;
  const current=ui.snapshot.contacts.find(c=>c.id===id) ?? {};
  modalPost(id ? 'Edit contact' : 'Add contact',grid(
    field('Name',input('name',current.name,{required:true,max:120}))+
    field('Type',select('type',['Customer','Supplier','Both'],current.type ?? newType))+
    field('Email',input('email',current.email,{type:'email',max:160}))+
    field('Phone',input('phone',current.phone,{type:'tel',max:45}))+
    field('Tax ID',input('taxId',current.taxId,{max:60}))+
    field('Billing address',textarea('address',current.address,250),{className:'full'})
  ),{action:'contact.save',read:form=>({...values(form),id:id ?? ''})});
}
function addDocument(type, edit) {
  const initial = edit?.edit.fields ?? {};
  const invoice=type==='Invoice';
  const useDirectory = ui.snapshot.company.contactsEnabled !== false;
  const partyType = invoice ? 'Customer' : 'Supplier';
  const contacts=(ui.snapshot.contacts ?? []).filter(row=>row.type==='Both'||row.type===partyType);
  if (useDirectory && !contacts.length) {
    showDialog(invoice ? 'New sales invoice' : 'New supplier bill',empty('Add a billing contact first',
      invoice ? 'Create a customer or a contact that is both a customer and supplier.' : 'Create a supplier or a contact that is both a customer and supplier.'),
      {extra:button('Add contact','contact',{kind:'primary',icon:'plus',value:invoice?'new-customer':'new-supplier'})});
    return;
  }
  const products=enabled('inventory') ? ui.snapshot.products.map(p=>[p.id,p.sku+' · '+p.name+(invoice?' · '+p.qty+' on hand':'')]) : [];
  const accounts=chartOptions(a=>a.type===(invoice?'Revenue':'Expense') && a.kind==='');
  const tax=enabled('tax');
  const content=grid(
    field('Document number',input('number',initial.number,{required:true,max:40}))+
    (useDirectory ? field(partyType,select('contactId',contacts.map(c=>[c.id,c.name]),initial.contactId ?? null,'required')) :
      field(partyType+' name',input('partyName',initial.partyName,{required:true,max:120})))+
    field('Document date',dateInput('date',initial.date))+field('Due date',dateInput('due',initial.due ?? utcDays(today(),30)))+
    field('Currency',select('currency',ui.snapshot.company.currencies,initial.currency ?? baseCode()))+
    projectField(initial.projectId)+description('Notes for this document',false,initial.memo)
  )+`<div><h3>Line items</h3><p class="sub">${products.length ? 'Choose a stock item or enter a non-stock line.' : 'Enter the quantity and unit price for each description.'}</p>
  <div data-lines></div><button type="button" data-add-line class="btn small">Add item</button></div>`;
  const form=modalPost(invoice?'New sales invoice':'New supplier bill',content,{
    action:'document.post',edit,wide:true,submit:invoice?'Post invoice':'Post bill',
    read:f=>({...values(f),type,lines:lineData(f)})
  });
  lineRows(form,line=>`<div class="row-wrap line-items" data-entry-row>
    ${products.length ? field('Stock item',select('productId',[['','Non-stock'],...products],line.productId ?? '', 'data-stock-item'),{className:'grow'}) : ''}
    ${field('Description',input('description',line.description,{required:!products.length,max:200}),{className:'grow'})}
    ${field('Account',accountSelect('account',accounts,line.account ?? (invoice?'services':'opex')),{className:'grow line-account'})}
    ${field('Quantity',input('quantity',line.quantity ?? '1',{required:true,attributes:'inputmode="numeric"'}),{className:'compact'})}
    ${field('Unit price',amountInput('unitPrice',line.unitPrice),{className:'compact'})}
    ${tax ? field('Tax %',amountInput('taxRate',line.taxRate ?? '0'),{className:'compact'}) : ''}${removeLine()}</div>`,1,20,initial.lines ?? [{}]);
  form.addEventListener('change',event=>{
    if (!event.target.matches('[data-stock-item]')) return;
    const row=event.target.closest('[data-entry-row]');
    row.querySelector('.line-account').classList.toggle('hidden',!!event.target.value);
    row.querySelector('[name=account]').disabled=!!event.target.value;
    row.querySelector('[name=description]').required=!event.target.value;
  });
  for (const item of form.querySelectorAll('[data-stock-item]')) item.dispatchEvent(new Event('change',{bubbles:true}));
}

function invoiceMarkup(d) {
  const c=d.issuer ?? ui.snapshot.company;
  return `<article class="invoice-page"><h1>Invoice ${esc(d.number)}</h1><br>
  <strong>${esc(c.legalName || c.name)}</strong><p>${esc(c.address)}</p><p>${esc([c.contact,c.phone].filter(Boolean).join(' · '))}</p>
  ${c.registration ? '<p>Registration '+esc(c.registration)+'</p>' : ''}${c.taxId ? '<p>Tax ID '+esc(c.taxId)+'</p>' : ''}
  <br><p><strong>Bill to</strong> ${esc(d.party.name)}</p><p>${esc(d.party.address)}</p><p>${esc([d.party.email,d.party.taxId ? 'Tax ID '+d.party.taxId : ''].filter(Boolean).join(' · '))}</p>
  <br><p>Issued ${humanDate(d.date)} · Due ${humanDate(d.due)} · ${esc(d.currency)}</p><br>
  ${table(['Item','Qty','Unit price','Net','Tax'],d.lines.map(l=>[
    esc(l.description),esc(l.quantity),esc(money(l.unitPrice,d.currency)),esc(money(l.net,d.currency)),esc(money(l.tax,d.currency))
  ]))}<br><p><strong>Total ${esc(money(d.total,d.currency))}</strong> · Outstanding ${esc(money(d.open,d.currency))}</p>
  ${d.voidedDate ? '<p><strong>Voided '+humanDate(d.voidedDate)+'</strong></p>' : ''}
  ${d.memo ? '<p>'+esc(d.memo)+'</p>' : ''}</article>`;
}
function documentDetails(id) {
  const d=docFor(id);
  if (!d) throw new Error('This document is unavailable.');
  const invoice=d.type==='Invoice';
  const module=invoice?'sales':'purchases';
  const open=canEnter() && enabled(module) && !d.voidedDate && d.open>0;
  const payment = d.payments.findLast(p=>!p.reversedDate);
  showDialog(d.type+' '+d.number,`<div class="flow">
    <div class="actions">${statusTag(documentStatus(d))}${tag('Issued '+humanDate(d.date))}${tag('Due '+humanDate(d.due))}</div>
    <strong>${esc(d.party.name)}</strong><p>${esc(d.memo || '')}</p>
    ${table(['Description','Quantity','Unit price','Tax','Total'],d.lines.map(l=>[
      esc(l.description),esc(l.quantity),cellMoney(l.unitPrice,d.currency),cellMoney(l.tax,d.currency),cellMoney(l.net+l.tax,d.currency)
    ]))}
    <div class="list-line"><strong>Document total</strong><b>${cellMoney(d.total,d.currency)}</b></div>
    <div class="list-line"><strong>Outstanding</strong><b>${cellMoney(d.open,d.currency)}</b></div>
    ${d.payments.length ? '<h3>Settlement history</h3>'+table(['Date','Amount','Base amount','Status'],d.payments.map(p=>[
      humanDate(p.date),cellMoney(p.amount,d.currency),cellMoney(p.actualBase),p.reversedDate ? tag('Reversed '+humanDate(p.reversedDate),'warn') : statusTag('Paid')
    ])) : ''}</div>`,{wide:true,extra:
    (invoice ? button('Print invoice','document.print',{value:id,icon:'export'}) : '')+
    (open && !payment ? button('Void','document.void',{value:id,kind:'danger'}) : '')+
    (canEnter() && enabled(module) && payment && !d.voidedDate ? button('Reverse latest payment','document.unpay',{value:id,kind:'danger'}) : '')+
    (open ? button(invoice?'Apply receipt':'Record payment','document.pay',{value:id,kind:'primary'}) : '')});
  if (invoice) {
    dialog.insertAdjacentHTML('beforeend',invoiceMarkup(d));
    dialog.classList.add('printing');
  }
}
function settleDocument(id, edit) {
  const doc=docFor(id);
  const initial=edit?.edit.fields ?? {};
  const currency=initial.currency ?? doc.currency;
  const amount=initial.amount ?? decimal(doc.open,currency);
  modalPost(edit ? edit.kind : doc.type==='Invoice'?'Apply customer receipt':'Record supplier payment',grid(
    postingDate(initial.date)+cashField('cash','Cash or bank account',initial.cash)+field('Amount · '+currency,amountInput('amount',amount))+
    reference(false,initial.reference)+description('Description',false,initial.memo)
  ),{action:'document.pay',edit,read:form=>({...values(form),id}),submit:'Post settlement',
    subtitle:edit?.edit.documentNumber ?? doc.number+' · '+doc.party.name});
}
function voidDocument(id,undoPayment=false) {
  const doc=docFor(id);
  modalPost(undoPayment?'Reverse latest settlement':'Void document',grid(
    postingDate()+reference()+description('Reason',true)
  ),{action:undoPayment?'document.unpay':'document.void',read:form=>({...values(form),id}),submit:undoPayment?'Post settlement reversal':'Post void reversal',
    subtitle:doc.number+' · '+doc.party.name});
}

function productForm() {
  modalPost('Add product',grid(
    field('SKU',input('sku','',{required:true,max:32}))+field('Product name',input('name','',{required:true,max:100}))+
    field('Unit of measure',input('unit','unit',{required:true,max:25}))
  ),{action:'product.add',submit:'Add product'});
}
function adjustStock(id) {
  const p=ui.snapshot.products.find(row=>row.id===id);
  const offsets=chartOptions(a=>a.kind==='' && ['Equity','Revenue','Expense'].includes(a.type));
  const form=modalPost('Adjust stock',grid(
    field('Adjustment',select('type',[['Add','Add stock'],['Remove','Remove stock']],'Add'))+
    field('Quantity in whole units',input('quantity','',{required:true,attributes:'inputmode="numeric"'}))+
    postingDate()+
    field('Total stock value · '+baseCode(), amountInput('value','0'),{className:'add-stock'})+
    field('Offset account',accountSelect('offset',offsets,'opening'),{className:'add-stock'})+
    projectField()+description('Reason',true)
  ),{action:'stock.adjust',subtitle:p.name+' · '+p.qty+' '+p.unit+' currently on hand',
    read:f=>({...values(f),id}),submit:'Post adjustment'});
  form.querySelector('[name=type]').addEventListener('change',event=>{
    for (const label of form.querySelectorAll('.add-stock')) label.hidden=event.target.value==='Remove';
    form.querySelector('[name=value]').required=event.target.value==='Add';
    form.querySelector('[name=offset]').disabled=event.target.value==='Remove';
  });
}
function buildStock() {
  const items=ui.snapshot.products;
  if (items.length<2) { showDialog('New assembly build',empty('Add components and a finished product','Create at least two products in Inventory to record a build.')); return; }
  const choices=items.map(p=>[p.id,p.sku+' · '+p.name+' · '+p.qty+' on hand']);
  const form=modalPost('Build finished stock',grid(
    field('Finished product',select('id',choices,null,'required'))+
    field('Finished quantity',input('quantity','1',{required:true,attributes:'inputmode="numeric"'}))+
    postingDate()+description('Build note')
  )+`<div><h3>Components consumed</h3><div data-lines></div>
    <button type="button" class="btn small" data-add-line>Add component</button></div>`,
  {action:'stock.build',wide:true,submit:'Post assembly',read:f=>{
    const top=Object.fromEntries([...f.querySelectorAll('input[name],select[name],textarea[name]')].filter(node=>!node.closest('[data-entry-row]')).map(node=>[node.name,node.value]));
    return {...top,components:lineData(f)};
  }});
  lineRows(form,()=>`<div class="row-wrap" data-entry-row>${field('Component',select('id',choices,choices[1][0],'required'),{className:'grow'})}
    ${field('Used quantity',input('quantity','1',{required:true,attributes:'inputmode="numeric"'}))}${removeLine()}</div>`,1,20,[{}]);
}

function reconcile(id) {
  const s=ui.snapshot;
  const history=s.reconciliations.filter(r=>r.account===id).sort((a,b)=>b.through.localeCompare(a.through));
  const cleared=new Set(history.flatMap(r=>r.lines));
  const previous=history[0]?.balance ?? 0;
  const lines=sortDate(s.journals).flatMap(j=>j.lines.map((l,i)=>({...l,j,key:j.id+':'+i})))
    .filter(l=>l.account===id && !cleared.has(l.key));
  const from=history[0]?.through ? utcDays(history[0].through,1) : s.company.booksStart;
  const form=modalPost('Reconcile statement',grid(
    field('Statement date',dateInput('through',today(),'min="'+esc(from)+'" max="'+esc(today())+'"'))+
    field('Ending balance · '+baseCode(),amountInput('balance','0'))+reference()+description('Statement note')
  )+`<div class="alert" data-match>${esc('Previous reconciled balance: '+money(previous))}</div>
    <div data-uncleared></div>`,
  {action:'reconciliation.post',wide:true,submit:'Complete reconciliation',subtitle:accountName(id),read:f=>({
    ...values(f),account:id,lines:getAll(f,'matched')
  })});
  const selected=new Set();
  const linesByKey=new Map(lines.map(l=>[l.key,l]));
  const date=form.querySelector('[name=through]');
  const ending=form.querySelector('[name=balance]');
  const drawer=form.querySelector('[data-uncleared]');
  function tally() {
    let expected=previous;
    for (const key of selected) expected+=linesByKey.get(key).debit-linesByKey.get(key).credit;
    let delta='';
    try { delta=' · Difference '+money(ffMoney(ending.value,FF_CURRENCIES[baseCode()],'Ending balance',true,true)-expected); } catch (_) {}
    form.querySelector('[data-match]').textContent='Previous balance '+money(previous)+' · Matched balance '+money(expected)+delta;
  }
  function showLines() {
    const included=lines.filter(l=>l.j.date<=date.value);
    for (const key of selected) if (linesByKey.get(key).j.date>date.value) selected.delete(key);
    drawer.innerHTML = included.length ? table(['Match','Date','Entry','Amount'],included.map(l=>[
      `<input type="checkbox" name="matched" value="${esc(l.key)}" aria-label="${esc('Match '+l.j.kind+' on '+l.j.date)}" ${selected.has(l.key)?'checked':''}>`,
      humanDate(l.j.date),'<strong>'+esc(l.j.reference || l.j.kind)+'</strong><span class="help">'+esc(l.j.memo)+'</span>',
      cellMoney(l.debit-l.credit)
    ])) : empty('No unmatched entries for this date','You can close a statement with the same balance as the previous reconciliation.');
    tally();
  }
  drawer.addEventListener('change',event=>{
    if (event.target.name!=='matched') return;
    if (event.target.checked) selected.add(event.target.value);
    else selected.delete(event.target.value);
    tally();
  });
  date.addEventListener('change',showLines);
  ending.addEventListener('input',tally);
  showLines();
}
function projectForm() {
  modalPost('New project',grid(field('Project code',input('code','',{required:true,max:24}))+
    field('Project name',input('name','',{required:true,max:100}))+description()),{action:'project.add',submit:'Create project'});
}
function budgetForm(id) {
  const row=ui.snapshot.budgets.find(b=>b.id===id);
  modalPost('Set monthly expense budget',grid(
    field('Month',input('month',row?.month ?? filtersFor('budgets').month ?? today().slice(0,7),{type:'month',required:true}))+
    field('Expense account',accountSelect('account',chartOptions(a=>a.type==='Expense'),row?.account ?? 'opex'))+
    field('Budget · '+baseCode(),amountInput('amount',row ? decimal(row.amount) : ''))+
    projectField(row?.projectId)+field('Note',textarea('memo',row?.memo),{className:'full'})
  ),{action:'budget.save',submit:'Save budget'});
}
function assetAcquire() {
  modalPost('Record asset acquisition',grid(
    field('Asset name',input('name','',{required:true,max:120}))+postingDate()+cashField()+
    field('Purchase cost · '+baseCode(),amountInput('cost'))+
    field('Residual value · '+baseCode(),amountInput('salvage','0'))+
    field('Useful life in months',input('months','36',{required:true,attributes:'inputmode="numeric"'}))+
    projectField()+reference()
  ),{action:'asset.buy',submit:'Post acquisition'});
}
function assetChange(id,dispose) {
  const asset=ui.snapshot.assets.find(a=>a.id===id);
  if (dispose) {
    modalPost('Dispose of asset',grid(postingDate()+field('Deposit proceeds to',accountSelect('cash',cashAccounts(),'bank',false))+
      field('Proceeds · '+baseCode(),amountInput('proceeds','0'))+reference()+description('Disposal reason',true)),
    {action:'asset.dispose',read:f=>({...values(f),id}),submit:'Post disposal',subtitle:asset.name});
    return;
  }
  const month = dateMonthOffset(today(), -1).slice(0,7);
  modalPost('Post straight-line depreciation',grid(
    field('Depreciate through',input('month',month,{type:'month',required:true}))+
    reference()
  ),{action:'asset.depreciate',submit:'Post depreciation',subtitle:asset.name+' · catches up any unposted depreciation through the selected month.',
    read:f=>{const data=values(f);return {id,date:ffMonthEnd(data.month),reference:data.reference};}});
}
function postPayroll(edit) {
  const initial = edit?.edit.fields ?? {};
  modalPost('Record payroll journal',grid(postingDate(initial.date)+reference(true,initial.reference)+
    field('Gross pay · '+baseCode(),amountInput('gross',initial.gross))+field('Withheld deductions · '+baseCode(),amountInput('deductions',initial.deductions ?? '0'))+
    cashField('cash','Pay net amounts from',initial.cash)+projectField(initial.projectId)+description('Payroll note',false,initial.memo)),{
    action:'payroll.post',edit,submit:'Post payroll journal',subtitle:'Enter the aggregate figures from your payroll calculation.'});
}
function userForm(id) {
  const s=ui.snapshot;
  const row=s.users.find(u=>u.id===id);
  const allowed=FF_ROLES.filter(role=>s.users.filter(u=>u.role===role && u.active).length<2);
  if (!row && !allowed.length) {
    showDialog('Add user',empty('All six active seats are in use','Deactivate or delete an account to make a seat available.'));
    return;
  }
  const role=row?.role ?? (allowed.includes('finance') ? 'finance' : allowed[0]);
  const access=ffUserAccess(row ?? {role});
  const customize=feature('staffAccess');
  const lastAdmin = row?.active && role === 'admin' && s.users.filter(u=>u.active && u.role==='admin').length === 1;
  const projectChoices = s.projects.map(p=>checkbox('projectAccess',p.id,p.name,p.code,access.projectIds.includes(p.id))).join('');
  const cashChoices = s.accounts.filter(a=>a.kind === 'cash').map(a=>
    checkbox('cashAccess',a.id,a.code+' · '+a.name,'',access.cashAccountIds?.includes(a.id))).join('');
  const controls = customize ? `<div class="full flow user-access">
      ${field('Financial visibility',select('visibility',[
        ['company','Company books and reports'],['own','Own entries only'],['projects','Assigned project results']
      ],access.visibility),{help:'Company access includes the profit dashboard and company-wide reports.'})}
      <div class="flow assigned-projects">
        <p class="help">Choose the projects whose results this user can see.</p>
        ${projectChoices || '<p class="help">Add a project before assigning project access.</p>'}</div>
      ${checkbox('postEntries','yes','Allow posting financial entries',
        'Allow entries within this user’s account and project permissions.',access.postEntries)}
      <div data-review-permission>${checkbox('reviewEntries','yes','Review entries within financial access','',access.reviewEntries)}</div>
      ${checkbox('exchangeOwnCash','yes','Allow exchanges from own cash balance','This applies even when posting financial entries is off.',access.exchangeOwnCash)}
      ${checkbox('cashExplicit','yes','Choose company cash accounts','When selected, this user can post only to the company cash accounts checked below.',access.cashAccountIds !== null)}
      <div class="flow" data-cash-access>${cashChoices || '<p class="help">No company cash accounts available.</p>'}</div>
    </div>` : '<div class="full supervisor-access">'+checkbox('seeProfit','yes','Allow this supervisor to see financial results',
      'Includes amounts, document and journal details, financial reports and exports.',row?.seeProfit===true)+'</div>';
  const form=modalPost(row?'Manage account':'Add team member',grid(
    field('Full name',input('name',row?.name,{required:true,max:100}))+
    field('Sign-in email',input('email',row?.email,{type:'email',required:true,max:160,readonly:!!row && !s.userAccountManagement}))+
    (row?.role === 'admin' ? '<div class="full flow" data-email-verification hidden>'+
      field('Verification code',input('emailCode','',{max:20,autocomplete:'one-time-code'}))+
      '<div><button class="btn" type="button" data-send-verification>Send verification code</button></div><div data-verification-status></div></div>' : '')+
    field('Role',row ? input('role',FF_ROLE_NAMES[role],{readonly:true}) : select('role',allowed.map(r=>[r,FF_ROLE_NAMES[r]]),role))+
    (row ? checkbox('active','yes','Active sign-in',lastAdmin ? 'The workspace needs one active administrator.' : 'Allow this person to request sign-in codes.',row.active,lastAdmin) : '')+
    controls
  ),{action:row?'user.update':'user.create',submit:row?'Save user':'Create user',
    extra:row && s.userAccountManagement ? button('Delete user','user.delete',{kind:'danger',value:row.id,disabled:lastAdmin}) : '',
    read:f=>{
      const data=values(f);
      const proposed = {...data,id:row?.id,revision:row?.revision,active:lastAdmin || data.active==='yes',seeProfit:data.seeProfit==='yes'};
      if (customize && (row?.role ?? data.role) !== 'admin') {
        proposed.access = {visibility:data.visibility,postEntries:data.postEntries==='yes',reviewEntries:data.reviewEntries==='yes',
          exchangeOwnCash:data.exchangeOwnCash==='yes',cashAccountIds:data.cashExplicit==='yes' ? getAll(f,'cashAccess') : null,
          projectIds:data.visibility==='projects' ? [...f.querySelectorAll('[name=projectAccess]:checked')].map(node=>node.value) : []};
      }
      delete proposed.visibility;
      delete proposed.postEntries;
      delete proposed.projectAccess;
      delete proposed.exchangeOwnCash;
      delete proposed.reviewEntries;
      delete proposed.cashExplicit;
      delete proposed.cashAccess;
      return proposed;
    },
    afterSave:data=>{
      if (row?.id === s.user.id && ffEmail(data.email) !== row.email) {
        ui.login.email = ffEmail(data.email);
        local.set('connection',{endpoint:ui.login.endpoint,email:ui.login.email});
        if (!ui.workspace) render();
      }
    },
    subtitle:row ? 'Changing an email or access revokes the user’s active and remembered sign-ins.' : 'Give the new user the workspace URL. Their sign-in code is sent to this email.'});
  if (customize) {
    const visibility=form.querySelector('[name=visibility]');
    const posting=form.querySelector('[name=postEntries]');
    const accountRole=form.querySelector('[name=role]');
    const sync = selected => {
      form.querySelector('.user-access').hidden = selected === 'admin';
      form.querySelector('.assigned-projects').hidden = visibility.value !== 'projects';
      form.querySelector('[data-review-permission]').hidden = selected !== 'supervisor';
      form.querySelector('[data-cash-access]').hidden = !form.elements.cashExplicit.checked;
    };
    sync(role);
    visibility.addEventListener('change',()=>sync(row?.role ?? accountRole.value));
    form.elements.cashExplicit.addEventListener('change',()=>sync(row?.role ?? accountRole.value));
    if (!row) accountRole.addEventListener('change',()=>{
      const defaults = ffUserAccess({role:accountRole.value});
      visibility.value = defaults.visibility;
      posting.checked = defaults.postEntries;
      form.elements.reviewEntries.checked = defaults.reviewEntries;
      sync(accountRole.value);
    });
  } else {
    const disclosure=form.querySelector('.supervisor-access');
    disclosure.classList.toggle('hidden',role!=='supervisor');
    if (!row) form.querySelector('[name=role]').addEventListener('change',e=>disclosure.classList.toggle('hidden',e.target.value!=='supervisor'));
  }
  if (row?.role === 'admin') {
    const email=form.elements.email;
    const verification=form.querySelector('[data-email-verification]');
    const status=form.querySelector('[data-verification-status]');
    email.addEventListener('input',()=>{
      verification.hidden=email.value.trim().toLowerCase()===row.email;
      form.elements.emailCode.required=!verification.hidden;
      form.elements.emailCode.value='';
      status.replaceChildren();
    });
    form.querySelector('[data-send-verification]').addEventListener('click',async event=>{
      const button=event.currentTarget;
      button.disabled=true;
      try {
        await api(ui.workspace.endpoint,'user.email.request',{id:row.id,revision:row.revision,email:ffEmail(email.value)},ui.workspace.token);
        status.innerHTML=alert('Verification code sent to the new email.');
      } catch (error) { status.innerHTML=alert(error.message,'error'); }
      finally { button.disabled=false; }
    });
  }
}

function deleteUser(id) {
  const row = ui.snapshot.users.find(user => user.id === id);
  if (!row) throw new Error('This user account is unavailable.');
  modalPost('Delete user account',
    alert('Delete sign-in access for ' + row.name + ' (' + row.email + '). Their financial entries and audit history are kept.', 'warn'),
    {action:'user.delete',submit:'Delete account',danger:true,read:()=>({id,revision:row.revision}),success:'User deleted. Financial records were kept.'});
}

function rateForm() {
  const currencies=ui.snapshot.company.currencies.filter(code=>code!==baseCode());
  const form=modalPost('Record exchange rate',grid(field('Second currency',select('currency',currencies,null,'required'))+
    field('Effective date',dateInput('date'))+
    field('1 '+baseCode()+' equals',amountInput('perBase'),{className:'full',help:'Use up to eight decimal places.'})
  ),{action:'rate.add',submit:'Save rate'});
  const currency=form.elements.currency;
  const label=form.elements.perBase.closest('label').querySelector('span');
  const update=()=>{label.textContent='1 '+baseCode()+' equals how many '+currency.value+'?';};
  currency.addEventListener('change',update);
  update();
}
function periodForm() {
  modalPost('Close accounting periods',grid(
    field('Close through',input('month',dateMonthOffset(today(),-1).slice(0,7),{type:'month',required:true}))+
    reference(true)
  ),{action:'period.close',submit:'Lock period',subtitle:'This will lock postings through the last day of the selected month.',
    read:f=>{const data=values(f);return {through:ffMonthEnd(data.month),reference:data.reference};}});
}

function reopenPeriod() {
  modalPost('Reopen accounting periods',grid(
    field('Keep closed through',input('month','',{type:'month'}),{help:'Leave blank to reopen all periods.'})+
    reference(true)
  ),{action:'period.reopen',submit:'Reopen periods',subtitle:'This change will be recorded in the audit log.',
    read:f=>{const data=values(f);return {through:data.month ? ffMonthEnd(data.month) : '',reference:data.reference};}});
}

function periodDashboard() {
  const pref=dashboardPrefs();
  showDialog('Dashboard date range',field('Key figures period',select('period',[
    ['month','This month'],['quarter','Last three months'],['year','This fiscal year']
  ],pref.period)),{submit:'Apply',onSubmit:async form=>{
    local.set(dashboardKey(),{...pref,period:values(form).period});
  }});
}
function customizeDashboard() {
  const prefs=dashboardPrefs();
  let order=[...prefs.order];
  const hidden=new Set(prefs.hidden);
  const form=showDialog('Customize dashboard','<div class="flow" data-widgets></div>',{
    subtitle:'Choose which cards appear and the order they appear in on this computer.',
    submit:'Save layout',
    extra:'<button type="button" class="btn quiet" data-reset-widgets>Restore default</button>',
    onSubmit:async ()=>{
      local.set(dashboardKey(),{...prefs,order,hidden:[...hidden]});
    }
  });
  const list=form.querySelector('[data-widgets]');
  function draw() {
    list.innerHTML=order.map((key,i)=>`<div class="widget-option">
      ${checkbox('widget',key,DASH_WIDGETS[key],'',!hidden.has(key))}
      <div class="actions"><button type="button" class="btn small icon" data-move="-1" data-key="${key}" aria-label="Move ${DASH_WIDGETS[key]} up" ${i===0?'disabled':''}>↑</button>
      <button type="button" class="btn small icon" data-move="1" data-key="${key}" aria-label="Move ${DASH_WIDGETS[key]} down" ${i+1===order.length?'disabled':''}>↓</button></div></div>`).join('');
  }
  list.addEventListener('change',event=>{
    if(event.target.checked) hidden.delete(event.target.value);
    else hidden.add(event.target.value);
  });
  list.addEventListener('click',event=>{
    const btn=event.target.closest('[data-move]');
    if (!btn) return;
    const index=order.indexOf(btn.dataset.key);
    const other=index+Number(btn.dataset.move);
    if (other<0 || other>=order.length) return;
    [order[index],order[other]]=[order[other],order[index]];
    draw();
  });
  form.querySelector('[data-reset-widgets]').addEventListener('click',()=>{
    order=widgetChoices();hidden.clear();draw();
  });
  draw();
}

function csvCell(value) {
  if (value?.currency) return decimal(value.number,value.currency);
  if (value?.label) value = [value.label,...value.details].join(' | ');
  if (typeof value==='number') return String(value);
  let text=String(value ?? '');
  // Spreadsheet applications can evaluate formulas even when the CSV field is quoted.
  if (/^[\s\ufeff]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
async function exportCsv(name,headers,rows) {
  const text=[headers,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
  if (await native('export',{name,text})) toast('CSV saved.');
}
async function workflow(action,value) {
  if (action==='dashboard.custom') return customizeDashboard();
  if (action==='dashboard.period') return periodDashboard();
  if (action==='entry.menu') return chooseEntry();
  if (action==='exchange.checkDeployment') return checkExchangeDeployment();
  if (action==='storage.verify' || action==='storage.checkpoint') {
    const result=await api(ui.workspace.endpoint,action,{},ui.workspace.token);
    toast(action==='storage.verify' ? result.events+' events verified.' : 'Checkpoint saved through event '+result.checkpoint+'.');
    return;
  }
  if (action==='storage.archive') {
    showDialog('Create workbook copy',
      field('Fiscal year end',input('through','',{type:'date'}),{help:'Leave blank to create a verified backup of the current workbook.'}),
      {submit:'Create copy',onSubmit:async form=>{
        const result=await api(ui.workspace.endpoint,'storage.archive',values(form),ui.workspace.token);
        dialog.addEventListener('close',()=>showDialog('Workbook copy created',
          field('Google Sheets address',input('address',result.url,{readonly:true}))+
          '<p class="help">The workbook owner can open this address in Google Sheets.</p>',
          {extra:button('Copy address','storage.copy',{value:result.url,icon:'copy'})}),{once:true});
      }});
    return;
  }
  if (action==='storage.copy') { await native('copy',value); toast('Workbook address copied.'); return; }
  if (action==='ledger.page') { filtersFor('ledger').page=Number(value); await loadWorkspaceView(); return; }
  if (action==='documents.filter') { filtersFor(ui.page).status=value; render(); return; }
  if (action==='review.filter') { filtersFor('review').status=value; render(); return; }
  if (action==='document.print') { await native('print'); return; }
  if (action==='reports.custody' && ui.snapshot.custody) {
    ui.page = 'reports';
    ui.report = 'custody';
    await loadWorkspaceView(true);
    return;
  }
  if (action==='export.report.pdf') { await exportReportPdf(reportData()); return; }
  if (action==='export.report') {
    const report=reportData();
    if (ui.report === 'incomeExpenses') return exportIncomeExpenseCsv(report);
    if (ui.report === 'custody') {
      await exportCsv(report.exportName,[...report.headers,'Currency'],report.rows.map(row=>[...row,row[row.length-1].currency]));
      return;
    }
    const header=report.headers.map((name,index)=>{
      const currency=report.rows.find(row=>row[index]?.currency)?.[index].currency;
      return currency && name!=='Open in document currency' ? name+' ('+currency+')' : name;
    });
    if (['receivables','payables'].includes(ui.report)) {
      header.push('Document currency');
      report.rows=report.rows.map(row=>[...row,row[4]?.currency ?? '']);
    }
    await exportCsv(report.exportName,header,report.rows);
    return;
  }
  if (action==='export.projects' || action==='export.projects.pdf') {
    const base=baseCode();
    const exportName='fast-finance-project-results.csv';
    const headers=['Code','Project','Revenue ('+base+')','Expenses ('+base+')','Net result ('+base+')'];
    const rows=projectSummaries().map(p=>[p.code,p.name,...[p.revenue,p.expenses,p.profit].map(number=>({number,currency:base}))]);
    if (action==='export.projects.pdf') await exportReportPdf({exportName,headers,rows,heading:'Project results',
      summary:'Revenue, expenses and net result by project.',
      periodLabel:humanDate(ui.snapshot.company.booksStart)+' – '+humanDate(ui.snapshot.projectResultsThrough ?? today()),
      scope:ui.snapshot.seeFinancials ? 'All projects' : 'Assigned projects'});
    else await exportCsv(exportName,headers,rows);
    return;
  }
  if (action==='export.ledger') {
    const base=baseCode();
    const filters=filtersFor('ledger');
    const journals=await workspaceRows({dataset:'journals',...filters}) ?? filteredJournals();
    const lines=ledgerReportRows(journals,filters);
    await exportCsv('fast-finance-ledger.csv',['Date','Account','Entry','Reference','Description','Debit ('+base+')','Credit ('+base+')','Entry currency','Original amount','1 '+base+' in entry currency','Operation ID'],
      lines.map(l=>{
        const currency = l.currency ?? l.exchange?.currency ?? base;
        const rate = l.conversion && l.currency ? (currency === l.conversion.fromCurrency ? l.conversion.fromRate : l.conversion.toRate) :
          l.exchange ?? 1e8;
        const original = (l.exchange || l.conversion) && l.original === undefined ? '' :
          {number:l.original ?? (l.debit || l.credit),currency};
        return [l.date,accountName(l.account),l.kind,l.reference,l.memo,{number:l.debit,currency:base},{number:l.credit,currency:base},
          currency,original,formatPostedRate(rate),l.id];
      }));
    return;
  }
  if (action==='export.audit') {
    await exportCsv('fast-finance-audit.csv',['Time (UTC)','Action','User','Operation ID','Detail'],
      ui.snapshot.audit.map(events=>[events.stamp,events.action,events.actor,events.id,events.detail]));
    return;
  }
  if (ui.snapshot.datasets && action==='reconcile') {
    ui.snapshot.journals = await workspaceRows({dataset:'journals',account:value});
  }
  if (ui.snapshot.datasets && ['journal.details','journal.review'].includes(action)) {
    const [entry,reviews] = await Promise.all([workspaceRows({dataset:'journals',id:value}),workspaceRows({dataset:'reviews',id:value})]);
    if (entry[0]) ui.snapshot.journals = [...(ui.snapshot.journals ?? []).filter(journal=>journal.id!==value),entry[0]];
    ui.snapshot.reviews=reviews;
  }
  const routes={
    'exchange.new':currencyExchangeForm,'exchange.reverse':()=>currencyExchangeReverse(value),
    'cash.residual':()=>clearCashResidual(value),
    'custody.move':()=>custodyMove(value),'custody.reverse':()=>custodyReverse(value),
    accounts:chartAccounts,'account.add':accountForm,'account.manage':()=>chartAccounts(true),'account.edit':()=>editAccount(value),
    'cash.post':()=>postCash(value),'journal.post':()=>postJournal(),
    opening:()=>postJournal(true),'journal.details':()=>journalDetails(value),'journal.review':()=>journalReview(value),'journal.edit':()=>editJournal(value),
    'journal.reverse':()=>journalReverse(value),contact:()=>contactForm(value),document:()=>addDocument(value),
    'document.details':()=>documentDetails(value),'document.pay':()=>settleDocument(value),'document.void':()=>voidDocument(value),
    'document.unpay':()=>voidDocument(value,true),product:productForm,'stock.adjust':()=>adjustStock(value), 'stock.build':buildStock,
    reconcile:()=>reconcile(value),project:projectForm,budget:()=>budgetForm(value),'asset.buy':assetAcquire,
    'asset.depreciate':()=>assetChange(value,false),'asset.dispose':()=>assetChange(value,true),payroll:postPayroll,
    'user.create':()=>userForm(),'user.update':()=>userForm(value),'user.delete':()=>deleteUser(value),rate:rateForm,period:periodForm,'period.reopen':reopenPeriod
  };
  if (ffHas(routes,action)) switchDialog(routes[action]);
}
