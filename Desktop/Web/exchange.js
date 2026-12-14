'use strict';

function exchangeAmounts(trade, reversal = false) {
  const sold = {number:trade.fromAmount,currency:trade.fromCurrency};
  const bought = {number:trade.toAmount,currency:trade.toCurrency};
  return reversal ? [bought,sold] : [sold,bought];
}

function exchangeRateText(trade) {
  return trade.transactionRate ? '1 '+trade.fromCurrency+' = '+formatRate(trade.transactionRate)+' '+trade.toCurrency : '';
}

function gatewayAllowsTransactionRates(status) {
  return status?.ready === true && Array.isArray(status.features) && status.features.includes('transactionExchangeRate');
}

async function checkExchangeDeployment() {
  const session = ui.workspace;
  const content = dialog.querySelector('[data-exchange-deployment]') ??
    showDialog('Exchange deployment','<div class="flow" data-exchange-deployment></div>',{wide:true})
      .querySelector('[data-exchange-deployment]');
  const url = field('Active workspace URL',input('',session.endpoint,{readonly:true}));
  const actions = '<div class="actions">'+button('Copy workspace URL','copyWorkspace',{icon:'copy'})+
    (isAdmin() ? button('Copy gateway script','copyScript',{icon:'book'}) : '')+'</div>';
  content.hidden = false;
  content.innerHTML = url+alert('Checking the active deployment…')+actions;
  try {
    const status = await api(session.endpoint,'status');
    if (ui.workspace !== session || !content.isConnected) return;
    const release = status.release ? 'Gateway '+status.release+' · ' : '';
    const supported = gatewayAllowsTransactionRates(status);
    const message = status.ready !== true ? 'This URL points to a workspace awaiting setup.' :
      supported ? 'Manual transaction rates are available.' : 'The active deployment supports dated rates only.';
    const help = isAdmin()
      ? 'In Apps Script, open Deploy → Manage deployments and match the Web app URL above. Save the bundled Code.gs, edit that deployment and choose New version.'
      : 'Give your workspace administrator the active URL above so they can update that deployment.';
    content.innerHTML = url+alert(release+message,supported ? '' : 'warn')+
      (!supported && status.ready ? '<p class="help">'+esc(help)+'</p>' : '')+actions;
  } catch (error) {
    if (ui.workspace === session && content.isConnected) content.innerHTML = url+alert(error.message,'error')+actions;
  }
}

function currencyExchangePage() {
  const view = ui.snapshot.exchange;
  const funded = view.accounts.some(account=>account.balances.some(row=>row.amount > 0));
  const canExchange = view.currencies.length > 1 && funded;
  let notice = '';
  if (!view.accounts.length) notice = isAdmin() ? 'Enable a cash or bank account in Chart of accounts to record an exchange.' :
    'You can exchange your balance when staff cash custody and its account are enabled.';
  else if (view.currencies.length < 2) notice = 'Add a second currency in Settings → Company to record an exchange.';
  else if (!funded) notice = 'Add funds to an available cash balance before recording an exchange.';
  const rows = sortDate(view.history);
  return pageHead('Currency exchange',button('Check deployment','exchange.checkDeployment')+
    button('Record exchange','exchange.new',{kind:'primary',icon:'plus',disabled:!canExchange})) +
    '<div class="flow">'+alert(notice)+
    (view.residuals?.length ? `<section class="panel">${section('Prior currency balances','Review book values left on foreign currency holdings that are now zero.')}
      ${view.residuals.map(row=>`<div class="list-line"><div><strong>${esc(row.name)}</strong><span class="sub">${esc(row.currency)} · ${esc(money(row.book))}</span></div>
        ${button('Clear residual','cash.residual',{value:row.account+'/'+row.currency,small:true})}</div>`).join('')}</section>` : '')+
    (view.accounts.length ? `<section class="panel">${section('Available balances','As of ' + humanDate(today()))}
      ${view.accounts.map(account=>`<div class="list-line custody-holder"><strong>${esc(account.name)}</strong>
        <div class="custody-amounts">${account.balances.map(row=>cellMoney(row.amount,row.currency)).join('')}</div></div>`).join('')}</section>` : '')+
    `<section class="panel">${section('Exchange history','')}
      ${rows.length ? table(['Date','Account','Sold','Received','Reference',''],rows.map(row=>{
        const amounts = exchangeAmounts(row.trade,!!row.reversalOf);
        const status = row.canReverse ? button('Reverse','exchange.reverse',{value:row.id,small:true}) :
          row.reversedBy ? tag('Reversed') : row.reversalOf ? tag('Reversal') : '';
        const rate = exchangeRateText(row.trade);
        return [humanDate(row.date),esc(row.accountName),...amounts.map(amount=>cellMoney(amount.number,amount.currency)),
          esc(row.reference || '—')+'<span class="help">'+esc(row.memo)+'</span>'+
          (rate ? '<span class="help">'+esc(rate)+'</span>' : ''),status];
      })) : '<p class="muted">No exchanges recorded.</p>'}</section></div>`;
}

function clearCashResidual(value) {
  const row = ui.snapshot.exchange.residuals.find(item=>item.account+'/'+item.currency === value);
  if (!row) return;
  modalPost('Clear currency residual',grid(postingDate()+description('Reason for the adjustment',true)),
    {action:'cash.clearResidual',submit:'Post valuation adjustment',subtitle:row.name+' · '+row.currency+' · '+money(row.book),
      read:form=>({...values(form),account:row.account,currency:row.currency})});
}

function currencyExchangeForm(edit) {
  const view = ui.snapshot.exchange;
  const initial = edit?.edit.fields ?? {};
  const trade = edit?.conversion;
  const accounts = view.accounts.map(row=>!trade || trade.account !== row.id ? row : {...row,
    balances:row.balances.map(balance=>({...balance,amount:balance.amount +
      (balance.currency === trade.fromCurrency ? trade.fromAmount : balance.currency === trade.toCurrency ? -trade.toAmount : 0)}))
  }).filter(row=>row.balances.some(balance=>balance.amount > 0));
  if (!accounts.length || view.currencies.length < 2) return;
  const base = baseCode();
  const rateSourceField = field('Rate source',
    select('rateSource',[['manual','Enter a transaction rate'],['dated','Use dated rates']],edit && !initial.transactionRate ? 'dated' : 'manual'));
  const transactionRateField = field('Exchange rate',
    input('transactionRate',initial.transactionRate,{max:22,attributes:'inputmode="decimal"'}),{help:'Enter a rate for this transaction.'});
  const form = modalPost('Record currency exchange',grid(postingDate(initial.date)+
    field('Account',select('account',accounts.map(account=>[account.id,account.name]),initial.account ?? accounts[0].id,'required'))+
    field('From currency',select('fromCurrency',view.currencies,initial.fromCurrency ?? baseCode(),'required'))+
    field('To currency',select('toCurrency',view.currencies,initial.toCurrency ?? '','required'))+
    field('Amount to exchange',amountInput('amount',initial.amount))+reference(false,initial.reference)+rateSourceField+transactionRateField+
    (edit ? projectField(initial.projectId) : '')+
    '<div class="exchange-preview full" data-exchange-preview aria-live="polite"></div>'+
    '<div class="flow full" data-exchange-deployment hidden></div>'+description('Description',false,initial.memo)),
    {action:'currency.exchange',edit,submit:'Post exchange',extra:button('Check deployment','exchange.checkDeployment'),read:current=>{
      const {rateSource,...entry} = values(current);
      if (rateSource === 'dated') delete entry.transactionRate;
      return entry;
    }});
  const fields = form.elements;
  const rateInput = fields.transactionRate;
  const rateHelp = rateInput.closest('label').querySelector('.help');
  const preview = form.querySelector('[data-exchange-preview]');
  const submit = form.querySelector('[type=submit]');
  const rates = [...view.rates].sort((a,b)=>b.date.localeCompare(a.date));
  const rateAt = code => code === base ? {rate:1e8} :
    rates.find(row=>row.currency===code && row.date<=fields.date.value);
  let previousPair = edit ? initial.fromCurrency+'/'+initial.toCurrency : '';
  function chooseCurrencies() {
    const account = accounts.find(row=>row.id===fields.account.value);
    const available = account.balances.filter(row=>row.amount>0).map(row=>row.currency);
    const current = fields.fromCurrency.value;
    fields.fromCurrency.replaceChildren(...available.map(code=>new Option(code,code)));
    fields.fromCurrency.value = available.includes(current) ? current : available[0];
    chooseDestination();
  }
  function chooseDestination() {
    const current = fields.toCurrency.value;
    const currencies = view.currencies.filter(code=>code!==fields.fromCurrency.value);
    fields.toCurrency.replaceChildren(...currencies.map(code=>new Option(code,code)));
    fields.toCurrency.value = currencies.includes(current) ? current : currencies[0];
    updateQuote();
  }
  function updateQuote() {
    const from = fields.fromCurrency.value;
    const to = fields.toCurrency.value;
    const available = accounts.find(row=>row.id===fields.account.value).balances.find(row=>row.currency===from).amount;
    const pair = from+'/'+to;
    if (previousPair !== pair) rateInput.value = '';
    previousPair = pair;
    const manual = fields.rateSource.value === 'manual';
    rateInput.disabled = !manual;
    rateInput.required = manual;
    rateHelp.textContent = manual ? 'Enter how many '+to+' you receive for 1 '+from+'.' :
      'Using the saved rates effective on the posting date.';
    const balance = '<span class="sub">Available today · '+esc(money(available,from))+'</span>';
    if (manual && !rateInput.value) {
      submit.disabled = true;
      preview.innerHTML = balance;
      return;
    }
    let receiving = '';
    let error = '';
    try {
      const transactionRate = manual ? ffMoney(rateInput.value,8,'Exchange rate') : 0;
      const fromRate = transactionRate && to === base ? {rate:transactionRate} : rateAt(from);
      const toRate = transactionRate && from === base ? {perBase:transactionRate} : rateAt(to);
      const missing = !fromRate ? from : !toRate ? to : '';
      if (missing) throw new Error('Add a dated '+missing+' rate in Settings → Exchange rates.');
      if (fields.amount.value) {
        const amount = ffMoney(fields.amount.value,FF_CURRENCIES[from],'Amount to exchange');
        ffNeed(amount <= available,'The amount exceeds the available balance.');
        const total = transactionRate ? ffAmountAtExchangeRate(amount,from,to,transactionRate) :
          ffExchangeAmount(amount,from,to,fromRate,toRate);
        const value = transactionRate && from === base ? amount : ffConvert(total,to,base,toRate);
        ffNeed(total > 0 && value > 0,'This exchange rounds to zero. Enter a larger amount.');
        receiving = money(total,to);
      }
    } catch (failure) { error = failure.message; }
    submit.disabled = !receiving || !!error;
    preview.innerHTML = balance+
      (receiving ? '<strong>Receive '+esc(receiving)+'</strong>' : '')+
      (error ? '<span class="negative">'+esc(error)+'</span>' : '');
  }
  fields.account.addEventListener('change',chooseCurrencies);
  fields.fromCurrency.addEventListener('change',chooseDestination);
  fields.toCurrency.addEventListener('change',updateQuote);
  fields.date.addEventListener('change',updateQuote);
  fields.amount.addEventListener('input',updateQuote);
  fields.rateSource.addEventListener('change',updateQuote);
  rateInput.addEventListener('input',updateQuote);
  chooseCurrencies();
}

function currencyExchangeReverse(id) {
  const row = ui.snapshot.exchange.history.find(item=>item.id===id && item.canReverse);
  if (!row) return;
  modalPost('Reverse currency exchange',grid(postingDate()+description('Reason for reversal',true)),
    {action:'currency.reverse',submit:'Post reversal',danger:true,read:form=>({id,...values(form)})});
}
