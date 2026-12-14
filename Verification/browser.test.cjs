const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
const http = require('node:http');
const { extname, resolve, sep } = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright');
const { createGateway, BUSINESS_DAY, COMPANY, OWNER } = require('./gateway-fixture.cjs');

const web = resolve(process.env.FAST_FINANCE_TEST_WEB_ROOT ?? resolve(__dirname, '../Desktop/Web'));
const mime = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.gs': 'text/plain', '.ico': 'image/vnd.microsoft.icon', '.png': 'image/png',
};
const companyLogo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGNkSA36z8DAwMDEAAUAGUYBukE4iQUAAAAASUVORK5CYII=';

test('The packaged UI handles workspace loading, finance workflows, and app updates', { timeout: 60000 }, async t => {
  const gateway = createGateway(resolve(web, 'Gateway.gs'));
  const finance = { name: 'Test Finance Manager', email: 'test.finance@example.test', role: 'finance',
    access: { visibility: 'own', postEntries: true } };
  gateway.initialize({ logo: companyLogo, cashCustody: true, contactsEnabled: false, modules: ['projects', 'purchases'] }, [finance]);
  const session = gateway.signIn();
  const postEntry = (action, data, token = session.token) => gateway.success(action, { date: BUSINESS_DAY, currency: 'USD', ...data },
    { token, requestId: randomUUID().replaceAll('-', '') });
  postEntry('rate.add', { currency: 'AFN', perBase: '60' });
  const bill = { type: 'Bill', partyName: 'Test supplier', due: BUSINESS_DAY,
    lines: [{ account: 'opex', description: 'Equipment repairs', quantity: 1, unitPrice: '18' }] };
  postEntry('document.post', { ...bill, date: '2026-10-31', number: 'TEST-OCT' });
  postEntry('cash.post', { type: 'Income', amount: '100', cash: 'bank', other: 'services' });
  const manager = session.snapshot.users.find(user => user.email === finance.email);
  postEntry('custody.move', { type: 'Allocate', amount: '25', cash: 'bank', person: manager.id, reference: 'Funds to manager' });
  const payable = postEntry('document.post', { ...bill, number: 'TEST-NOV' });
  postEntry('document.pay', { id: payable.id, amount: '18', cash: 'bank' });
  const staff = gateway.signIn(finance.email);
  postEntry('cash.post', { type: 'Income', amount: '30', cash: 'staffCash', other: 'services' }, staff.token);
  postEntry('cash.post', { type: 'Expense', amount: '5', cash: 'staffCash', other: 'opex', expenseType: 'phone-communications', reference: 'MGR-EXP' }, staff.token);
  gateway.advance(61);

  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    const path = resolve(web, '.' + pathname);
    try {
      assert.ok(path.startsWith(web + sep));
      const bytes = readFileSync(path);
      response.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream' });
      response.end(bytes);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections();
    return new Promise(resolve => server.close(resolve));
  });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: 'en-US' });
  page.setDefaultTimeout(10000);
  await page.clock.setFixedTime(new Date(BUSINESS_DAY + 'T08:00:00Z'));
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const operations = [];
  let olderGateway = true;
  let firstRestore = true;
  let showWelcome;
  let holdLedger = false;
  let showLedger;
  let githubConnected = false;
  let completeDownload;
  const nextVersion = '9.8.7';
  await page.exposeFunction('testDesktopBridge', async (message, reportHtml) => {
    const operation = { ...message, reportHtml };
    operations.push(operation);
    if (message.type === 'gateway') {
      const request = message.payload.request;
      if (request.action === 'ledger.page' && holdLedger) {
        holdLedger = false;
        await new Promise(resolve=>{ showLedger=resolve; });
      }
      if (olderGateway) {
        assert.notEqual(request.data.report, 'incomeExpenses');
        if (request.action === 'currency.exchange') assert.equal(request.data.transactionRate, undefined);
      }
      const reply = gateway.send(request);
      if (olderGateway) {
        const snapshot = reply.data?.snapshot ?? reply.data;
        if (snapshot?.features) {
          snapshot.features = snapshot.features.filter(name=>!['incomeExpenseReport','transactionExchangeRate'].includes(name));
          delete snapshot.release;
        }
      }
      return reply;
    }
    if (message.type === 'restoreSignIn') {
      if (firstRestore) {
        firstRestore = false;
        await new Promise(resolve=>{ showWelcome=resolve; });
      }
      return null;
    }
    if (message.type === 'updates.check') return githubConnected
      ? {state:'available',connected:true,version:nextVersion,repository:'Shahi-Rep/fastfinance'} : {state:'connect',connected:false};
    if (message.type === 'updates.connect') {
      githubConnected = !!message.payload;
      return true;
    }
    if (message.type === 'updates.download') {
      await new Promise(resolve=>{ completeDownload=resolve; });
      return {state:'ready',connected:true,version:nextVersion,repository:'Shahi-Rep/fastfinance'};
    }
    if (message.type === 'updates.restart') return true;
    if (message.type === 'updates.installFailure') return false;
    if (message.type === 'signOut') {
      gateway.success('logout', {}, {token:message.payload.token});
      return {revoked:true};
    }
    if (message.type === 'reportPdf') {
      await page.emulateMedia({ media: 'print' });
      try {
        operation.printStyle = await page.locator('#financial-report-print').evaluate(report => {
          const mark = report.querySelector('.logo-mark');
          const logo = getComputedStyle(mark);
          const type = report.querySelector('td .report-cell-detail');
          return {
            borderWidth: logo.borderWidth,
            borderRadius: logo.borderRadius,
            imageWidth: mark.querySelector('img')?.naturalWidth,
            pageBackground: getComputedStyle(document.documentElement).backgroundColor,
            bodyBackground: getComputedStyle(document.body).backgroundColor,
            reportBackground: getComputedStyle(report).backgroundColor,
            metadataBackground: getComputedStyle(report.querySelector('.pdf-meta')).backgroundColor,
            typeFont: type ? parseFloat(getComputedStyle(type).fontSize) : null,
            accountFont: type ? parseFloat(getComputedStyle(type.previousElementSibling).fontSize) : null,
          };
        });
        const pdf = await page.pdf({ format: 'A4', landscape: message.payload.landscape, printBackground: false,
          margin: { top: '0.52in', bottom: '0.52in', left: '0.55in', right: '0.55in' } });
        assert.match(pdf.toString('ascii',0,8), /^%PDF-/);
      } finally { await page.emulateMedia({ media: 'screen' }); }
    }
    assert.ok(['copy', 'theme', 'export', 'reportPdf'].includes(message.type), message.type);
    return true;
  });
  await page.addInitScript(() => {
    const listeners = [];
    window.chrome ??= {};
    window.chrome.webview = {
      addEventListener(name, listener) {
        if (name === 'message') listeners.push(listener);
      },
      async postMessage(message) {
        const html = message.type === 'reportPdf' ? document.getElementById('financial-report-print').innerHTML : null;
        try {
          if (message.type === 'updates.download')
            listeners.forEach(listener => listener({ data: { type:'updateProgress',percent:43 } }));
          const data = await window.testDesktopBridge(message, html);
          listeners.forEach(listener => listener({ data: { id: message.id, data } }));
        } catch (error) {
          listeners.forEach(listener => listener({ data: { id: message.id, error: error.message } }));
        }
      },
    };
  });

  const url = 'http://127.0.0.1:' + server.address().port + '/index.html';
  await page.goto(url);
  await page.locator('.startup-preview .preview-cards').waitFor();
  assert.equal(await page.locator('.startup-preview .preview-card').count(),3);
  await page.getByRole('status').getByText('Opening your workspace…').waitFor({state:'attached'});
  showWelcome();
  await page.getByRole('heading', { name: 'Welcome' }).waitFor();
  assert.equal(await page.locator('.start-top .brand-mark, .cover-art').count(), 0);
  assert.equal(await page.locator('.cover .brand-mark').count(), 1);
  await page.getByText('Record transactions, manage incoming and outgoing payments, and review your financial flow.').waitFor();
  assert.equal(await page.getByText('Company data stays in your private Google Sheet.').count(),0);
  await page.getByRole('button', { name: 'Theme', exact: true }).click();
  const appearance = page.getByRole('dialog');
  assert.equal(await appearance.getByLabel('Transparent windows').isChecked(),false);
  await appearance.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: /Set up a company/ }).click();
  assert.equal(await page.locator('.start-top .brand-mark').count(),0);
  await page.getByRole('button', { name: 'Copy gateway script' }).click();
  await page.getByText('Gateway script copied.', { exact: true }).waitFor();
  const copied = operations.find(operation => operation.type === 'copy').payload;
  assert.equal(createHash('sha256').update(copied).digest('hex'),
    createHash('sha256').update(readFileSync(resolve(web, 'Gateway.gs'))).digest('hex'));

  await page.reload();
  await page.getByRole('button', { name: /^Sign in/ }).click();
  const endpoint = 'https://script.google.com/macros/s/synthetic-workspace-123/exec';
  await page.getByLabel('Workspace URL').fill(endpoint);
  await page.getByLabel('Your email').fill(OWNER.email);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const otp = page.getByLabel('Sign-in code');
  await otp.waitFor();
  await page.getByText(/Sent to .* Check your spam folder/).waitFor();
  assert.equal(await page.getByText('Enter the most recent sign-in code from your email.').count(),0);
  assert.equal(await page.getByText('Skip codes for up to 30 days on a trusted PC.').count(),1);
  const timer = page.locator('[data-resend-time]');
  const resend = page.getByRole('button',{name:'Send again'});
  assert.equal(await resend.isDisabled(),true);
  gateway.advance(61);
  await page.clock.setFixedTime(new Date(BUSINESS_DAY + 'T08:01:01Z'));
  await timer.waitFor({state:'hidden'});
  assert.equal(await timer.textContent(),'');
  assert.equal(await resend.isEnabled(),true);
  await resend.click();
  await page.getByText(/Sent to .* Check your spam folder/).waitFor();
  await timer.waitFor({state:'visible'});
  assert.equal(await resend.isDisabled(),true);
  const code = gateway.mail.at(-1).body.match(/[A-F0-9]{4}(?:-[A-F0-9]{4}){2}/)[0];
  await otp.fill(code);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByText(COMPANY.name, { exact: true }).first().waitFor();
  assert.equal(await page.locator('.page-head p').count(), 0);
  assert.equal(await page.getByText('Posted records awaiting review or resolution.').count(),0);
  assert.equal(await page.locator('[data-connection]').getAttribute('title'),'Workspace connection');

  await page.getByRole('button', { name: 'New entry', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Expense', exact: true }).click();
  const expenseType = dialog.locator('select[name=expenseType]');
  const otherDetail = dialog.getByLabel('Specify the expense type', { exact: true });
  const account = dialog.getByRole('combobox', { name: 'Expense or offset account', exact: true });
  const amount = dialog.getByLabel(/^Amount/);
  const post = dialog.getByRole('button', { name: 'Post entry' });
  await dialog.getByRole('combobox', { name: 'Operating expense type', exact: true }).waitFor();
  const labels = await expenseType.locator('option').allTextContents();
  assert.ok(labels.includes('Phone and communications'));
  assert.ok(labels.includes('Food and refreshments'));
  assert.ok(labels.includes('Internet and connectivity'));
  assert.ok(labels.includes('Subcontracted consultants and specialists'));
  assert.ok(!labels.includes('Fleet and freight vehicle operating costs'));
  await dialog.getByLabel('Posting date').fill(BUSINESS_DAY);
  await dialog.getByRole('combobox', { name: 'Pay from', exact: true }).selectOption('bank');
  await amount.fill('12.50');
  await account.selectOption('cogs');
  assert.equal(await expenseType.isVisible(), false);
  assert.equal(await expenseType.isDisabled(), true);
  await account.selectOption('opex');
  assert.equal(await amount.inputValue(), '12.50');
  await post.click();
  assert.equal(await expenseType.evaluate(select => select.validity.valueMissing), true);
  await expenseType.selectOption('other');
  assert.equal(await otherDetail.isVisible(), true);
  assert.equal(await otherDetail.evaluate(input => input.validity.valueMissing), true);
  assert.ok(!operations.some(operation => operation.payload?.request?.action === 'cash.post'));
  await expenseType.selectOption('internet');
  assert.equal(await otherDetail.isDisabled(), true);
  await dialog.getByLabel('Description', { exact: true }).fill('November subscription');
  await post.click();
  await page.getByText('Saved.', { exact: true }).waitFor();
  assert.equal(operations.find(operation => operation.payload?.request?.action === 'cash.post').payload.request.data.expenseType, 'internet');

  await page.getByRole('button', { name: 'Reports', exact: true }).first().click();
  await page.getByRole('heading', { name: 'Reports' }).waitFor();
  assert.equal(await page.locator('.page-head p').count(), 0);
  await page.getByText(/Accrual basis in USD using the amounts recorded/).waitFor();
  await page.getByRole('button', { name: 'Account activity', exact: true }).click();
  await page.getByText('Internet and connectivity · November subscription', { exact: true }).first().waitFor();
  assert.equal(await page.getByText('Individual debit and credit lines').count(),0);
  await page.getByRole('button', { name: 'Export CSV', exact: true }).click();
  await page.getByRole('button', { name: 'Export PDF', exact: true }).click();
  await page.getByText('PDF saved.', { exact: true }).waitFor();
  const csv = operations.find(operation => operation.type === 'export');
  const pdf = operations.find(operation => operation.type === 'reportPdf');
  assert.match(csv.payload.name, /\.csv$/);
  assert.match(pdf.payload.name, /\.pdf$/);
  assert.match(pdf.reportHtml, new RegExp(COMPANY.name));
  assert.match(pdf.reportHtml, /Internet and connectivity · November subscription/);
  const white = 'rgb(255, 255, 255)';
  assert.deepEqual({ borderWidth: pdf.printStyle.borderWidth, borderRadius: pdf.printStyle.borderRadius, imageWidth: pdf.printStyle.imageWidth },
    { borderWidth: '0px', borderRadius: '0px', imageWidth: 2 });
  assert.equal(pdf.printStyle.pageBackground, white);
  assert.equal(pdf.printStyle.reportBackground, white);
  assert.equal(pdf.printStyle.bodyBackground, white);
  assert.equal(pdf.printStyle.metadataBackground, 'rgba(0, 0, 0, 0)');

  await page.getByRole('button', { name: 'Income & expenses', exact: true }).click();
  await page.getByRole('heading', { name: 'Expense details', exact: true }).waitFor();
  assert.equal(await page.getByText('Cash received by finance managers and posted expenses for the selected dates.').count(),0);
  assert.equal(await page.getByRole('combobox', { name: 'Reporting period', exact: true }).inputValue(), 'month');
  const receipts = page.getByRole('row').filter({ hasText: finance.name }).filter({ hasText: 'USD' }).first();
  assert.match(await receipts.innerText(), /30\.00/);
  assert.match(await receipts.innerText(), /25\.00/);
  assert.match(await page.getByRole('row').filter({ hasText: 'Total expenses' }).innerText(), /35\.50/);
  assert.equal(await page.getByText('Recorded revenue', { exact: true }).count(), 0);
  assert.ok(operations.some(operation => operation.payload?.request?.data?.dataset === 'custody.activities'));
  const detail = page.locator('[data-report-rows]');
  await detail.getByText(/TEST-NOV/).waitFor();
  assert.equal(await detail.getByText(/TEST-OCT/).count(), 0);
  const type = detail.getByText('Internet and connectivity', { exact: true });
  await type.waitFor();
  assert.equal(await type.evaluate(node => node.previousElementSibling.textContent), '5100 · Operating expenses');
  await page.getByRole('button', { name: 'Export CSV', exact: true }).click();
  await page.getByRole('button', { name: 'Export PDF', exact: true }).click();
  await page.waitForFunction(() => !document.getElementById('financial-report-print').hasChildNodes());
  const monthlyPdf = operations.find(operation => operation.payload?.name === 'fast-finance-income-expenses.pdf');
  const monthlyCsv = operations.find(operation => operation.payload?.name === 'fast-finance-income-expenses.csv');
  assert.match(monthlyPdf.reportHtml, /Finance manager cash receipts.*Expense details/s);
  assert.doesNotMatch(monthlyPdf.reportHtml, /Recorded revenue/);
  assert.match(monthlyPdf.reportHtml, /5100 · Operating expenses<\/strong><span class="report-cell-detail">Internet and connectivity/);
  assert.ok(monthlyPdf.printStyle.typeFont < monthlyPdf.printStyle.accountFont);
  assert.match(monthlyCsv.payload.text, /Transfers received/);
  assert.match(monthlyCsv.payload.text, /Internet and connectivity/);
  assert.match(monthlyCsv.payload.text, /Total expenses.*35\.50/);
  assert.doesNotMatch(monthlyCsv.payload.text, /Recorded revenue/);

  await page.getByRole('button', { name: 'Review queue', exact: true }).click();
  const queue = page.getByRole('table');
  await queue.getByText(finance.name, { exact: true }).first().waitFor();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  assert.equal(await queue.getByText(OWNER.name, { exact: true }).count(), 0);
  const pending = queue.getByRole('row').filter({ hasText: 'Payment' });
  assert.equal(await pending.getByRole('button',{name:'Details'}).count(),0);
  await pending.getByRole('button',{name:'Review',exact:true}).click();
  await dialog.getByText('MGR-EXP',{exact:true}).waitFor();
  const reviewStatus = dialog.getByLabel('Review status');
  assert.equal(await reviewStatus.inputValue(),'');
  assert.deepEqual(await reviewStatus.locator('option').allTextContents(),['Pending review','Approved','Flagged','Resolved']);
  const submitReview = dialog.getByRole('button',{name:'Save review'});
  await reviewStatus.selectOption('Flagged');
  await submitReview.click();
  await dialog.getByRole('alert').getByText('Add a reason when flagging an entry.').waitFor();
  await reviewStatus.selectOption('Resolved');
  await submitReview.click();
  await dialog.getByRole('alert').getByText('Add a reason when resolving an entry.').waitFor();
  await reviewStatus.selectOption({label:'Approved'});
  await submitReview.click();
  await pending.getByText('Approved',{exact:true}).waitFor();

  holdLedger = true;
  await page.getByRole('button', { name: 'General ledger', exact: true }).click();
  const preview = page.locator('[data-loading-preview="ledger"]');
  await preview.waitFor();
  assert.equal(await preview.locator('.preview-row').count(),6);
  assert.equal(await preview.getAttribute('aria-hidden'),'true');
  assert.equal(await page.getByText('Loading…',{exact:true}).count(),0);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await preview.locator('.preview-bar').first().evaluate(node=>getComputedStyle(node).animationName),'none');
  showLedger();
  await preview.waitFor({state:'hidden'});
  const adminExpense = page.getByRole('row').filter({ hasText: 'November subscription' });
  await adminExpense.getByText('Exempt', { exact: true }).waitFor();
  assert.equal(await page.locator('.page-head p').count(), 0);
  await adminExpense.getByRole('button', { name: 'Details' }).click();
  await dialog.getByRole('heading', { name: 'Payment', exact: true }).waitFor();
  assert.equal(await dialog.getByRole('button', { name: 'Review', exact: true }).count(), 0);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();

  await page.getByRole('button', { name: 'Cash in hand', exact: true }).click();
  await page.getByRole('heading', { name: 'Cash in hand', exact: true }).waitFor();
  assert.equal(await page.locator('.page-head p').count(), 0);
  assert.equal(await page.getByText('All staff cash movements',{exact:true}).count(),0);
  await page.getByRole('button', { name: 'Exchange', exact: true }).click();
  await page.getByRole('button', { name: 'Check deployment', exact: true }).click();
  await dialog.getByText('The active deployment supports dated rates only.', { exact: true }).waitFor();
  assert.equal(await dialog.getByLabel('Active workspace URL').inputValue(), endpoint);
  await dialog.getByRole('button', { name: 'Copy gateway script', exact: true }).click();
  await page.getByText('Gateway script copied.', { exact: true }).waitFor();
  assert.deepEqual(operations.filter(operation => operation.type === 'copy').map(operation => operation.payload), [copied,copied]);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();

  assert.equal(await page.locator('.page-head p').count(), 0);
  await page.getByRole('button', { name: 'Record exchange', exact: true }).click();
  await dialog.getByLabel('Posting date').fill(BUSINESS_DAY);
  await dialog.getByLabel('Amount to exchange').fill('10');
  const source = dialog.getByRole('combobox', { name: 'Rate source', exact: true });
  const rate = dialog.getByRole('textbox', { name: /^Exchange rate/ });
  assert.equal(await source.inputValue(), 'manual');
  assert.equal(await dialog.getByRole('button', { name: 'Post exchange' }).isDisabled(), true);
  await source.selectOption('dated');
  assert.equal(await rate.isDisabled(), true);
  assert.match(await dialog.getByText(/^Receive /).innerText(), /600\.00/);
  await source.selectOption('manual');
  await rate.fill('65.5');
  assert.match(await dialog.getByText(/^Receive /).innerText(), /655\.00/);
  await dialog.getByRole('button', { name: 'Post exchange' }).click();
  await dialog.getByRole('alert').getByText(/The active Apps Script deployment supports dated rates only/).waitFor();
  assert.equal(await rate.inputValue(), '65.5');
  assert.ok(!operations.some(operation=>operation.payload?.request?.action === 'currency.exchange'));
  assert.ok(operations.some(operation=>operation.payload?.request?.action === 'status' && operation.payload.request.token === ''));

  olderGateway = false;
  await dialog.getByRole('button', { name: 'Check deployment', exact: true }).click();
  await dialog.getByText('Gateway 2.5.6 · Manual transaction rates are available.', { exact: true }).waitFor();
  assert.equal(await rate.inputValue(), '65.5');
  await dialog.getByRole('button', { name: 'Post exchange' }).click();
  await page.getByText('1 USD = 65.5 AFN', { exact: true }).waitFor();
  const posted = operations.find(operation => operation.payload?.request?.action === 'currency.exchange').payload.request.data;
  assert.equal(posted.transactionRate, '65.5');
  assert.equal(Object.values(posted).includes(endpoint), false);
  await page.getByRole('button', { name: 'Reports', exact: true }).click();
  await page.getByRole('heading', { name: 'Expense details', exact: true }).waitFor();
  assert.match(await page.getByRole('row').filter({ hasText: finance.name }).filter({ hasText: 'USD' }).first().innerText(), /30\.00/);
  assert.ok(operations.some(operation => operation.payload?.request?.data?.report === 'incomeExpenses'));

  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  assert.equal(await page.getByText('This PC remembers your account. Select Sign in to return.').count(),0);
  await page.getByLabel('Your email').fill(finance.email);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByText(/Sent to .* Check your spam folder/).waitFor();
  await otp.fill(gateway.mail.at(-1).body.match(/[A-F0-9]{4}(?:-[A-F0-9]{4}){2}/)[0]);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:'My entries',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Help',exact:true}).count(),0);
  const staffEntry=page.getByRole('row').filter({hasText:'MGR-EXP'});
  await staffEntry.getByRole('button',{name:'Details'}).click();
  await dialog.getByRole('button',{name:'Edit',exact:true}).click();
  await dialog.getByRole('heading',{name:'Edit payment'}).waitFor();
  assert.equal(await expenseType.inputValue(),'phone-communications');
  assert.equal(await amount.inputValue(),'5.00');
  await amount.fill('7.50');
  await expenseType.selectOption('internet');
  await dialog.getByLabel('Reference',{exact:true}).fill('MGR-EDIT');
  await dialog.getByLabel('Reason for editing').fill('Corrected amount after checking the receipt');
  await dialog.getByRole('button',{name:'Save changes'}).click();
  await page.getByText('Changes saved and sent for review.').waitFor();
  const revised=page.getByRole('row').filter({hasText:'MGR-EDIT'});
  await revised.getByText('Pending review',{exact:true}).waitFor();
  await revised.getByRole('button',{name:'Details'}).click();
  await dialog.getByText(/Corrected amount after checking the receipt/).waitFor();
  await dialog.getByText(/^Edited /).waitFor();
  await dialog.getByRole('button',{name:'Done',exact:true}).click();

  await page.getByRole('button',{name:'Appearance',exact:true}).click();
  await dialog.getByRole('button',{name:'Connect GitHub',exact:true}).click();
  const token = 'github_pat_synthetic_test_access_key_123';
  await dialog.getByLabel('GitHub access token').fill(token);
  await dialog.getByRole('button',{name:'Connect',exact:true}).click();
  await dialog.getByText(`Version ${nextVersion} · Shahi-Rep/fastfinance`,{exact:true}).waitFor();
  assert.equal(await page.evaluate(value=>Object.values(localStorage).some(item=>item.includes(value)),token),false);
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.getByRole('button',{name:'Update',exact:true}).click();
  await page.getByRole('button',{name:'Downloading 43%'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Downloading 43%'}).isDisabled(),true);
  completeDownload();
  await page.getByRole('button',{name:'Restart app',exact:true}).click();
  await page.getByRole('button',{name:'Restarting…',exact:true}).waitFor();
  assert.equal(operations.filter(operation=>operation.type === 'updates.restart').length,1);
  assert.deepEqual(pageErrors, []);
});
