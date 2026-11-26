'use strict';

function logoMark(logo) {
  return typeof logo === 'string' && /^data:image\/(png|jpeg);base64,/.test(logo)
    ? `<img src="${esc(logo)}" alt="Company logo">` : '<span>Company logo</span>';
}

function logoField(logo) {
  return `<div class="company-branding full">
    <div class="logo-mark" data-logo-preview>${logoMark(logo)}</div>
    <div class="flow">
      ${field('Company logo',input('companyLogo','',{type:'file',attributes:'accept="image/png,image/jpeg,image/webp"'}),{help:'PNG, JPEG or WebP. Saved to your company’s Google Sheet.'})}
      <div class="actions"><button class="btn quiet small" type="button" data-remove-logo ${logo ? '' : 'hidden'}>Remove logo</button></div>
    </div></div>`;
}

async function encodeCompanyLogo(file) {
  ffNeed(['image/png','image/jpeg','image/webp'].includes(file.type) && file.size <= 8 * 1024 * 1024,
    'Choose a PNG, JPEG or WebP image up to 8 MB.');
  let bitmap;
  try { bitmap = await createImageBitmap(file); }
  catch (_) { throw new Error('This company logo could not be opened.'); }
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    function draw(width, height, background = false) {
      const scale = Math.min(1,width / bitmap.width,height / bitmap.height);
      canvas.width = Math.max(1,Math.round(bitmap.width * scale));
      canvas.height = Math.max(1,Math.round(bitmap.height * scale));
      if (background) {
        context.fillStyle = '#ffffff';
        context.fillRect(0,0,canvas.width,canvas.height);
      }
      context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    }
    draw(480,200);
    const png = canvas.toDataURL('image/png');
    if (png.length <= FF_MAX_LOGO_CHARS) return png;
    for (const size of [480,360,240,160]) {
      draw(size,Math.round(size * 0.42),true);
      const jpeg = canvas.toDataURL('image/jpeg',0.8);
      if (jpeg.length <= FF_MAX_LOGO_CHARS) return jpeg;
    }
    throw new Error('Choose a smaller company logo.');
  } finally { bitmap.close(); }
}

function attachLogoPicker(form, onChange) {
  const picker = form?.elements.companyLogo;
  if (!picker) return;
  const preview = form.querySelector('[data-logo-preview]');
  const remove = form.querySelector('[data-remove-logo]');
  const submit = form.querySelector('button[type=submit]');
  function setLogo(logo) {
    onChange(logo);
    preview.innerHTML = logoMark(logo);
    remove.hidden = !logo;
  }
  remove.addEventListener('click',() => { picker.value = ''; setLogo(''); });
  picker.addEventListener('change',async () => {
    const file = picker.files[0];
    if (!file) return;
    form.dataset.readingLogo = 'true';
    for (const control of [picker,remove,submit]) control.disabled = true;
    try {
      const logo = await encodeCompanyLogo(file);
      if (form.isConnected) setLogo(logo);
    } catch (error) {
      picker.value = '';
      toast(error.message,true);
    } finally {
      delete form.dataset.readingLogo;
      for (const control of [picker,remove,submit]) control.disabled = false;
    }
  });
}

function reportDates(period, month, company) {
  ffNeed(/^\d{4}-\d{2}$/.test(month ?? ''),'Choose a month in the reporting period.');
  const day = ffDate(month + '-01');
  if (period === 'month') return {from:day,through:ffMonthEnd(month)};
  const fiscal = fiscalStart(day,company.fiscalMonth);
  if (period === 'year') return {from:fiscal,through:utcDays(dateMonthOffset(fiscal,12),-1)};
  const monthOfYear = (Number(month.slice(5)) - company.fiscalMonth + 12) % 12;
  const first = dateMonthOffset(fiscal,Math.floor(monthOfYear/3)*3);
  return {from:first,through:utcDays(dateMonthOffset(first,3),-1)};
}

function reportCellMarkup(cell, print = false) {
  if (cell?.label) return '<strong class="report-account">'+esc(cell.label)+'</strong>'+
    cell.details.map(detail=>'<span class="report-cell-detail">'+esc(detail)+'</span>').join('');
  if (cell?.currency) return print ? esc(money(cell.number,cell.currency)) : cellMoney(cell.number,cell.currency);
  return esc(cell);
}

function reportPrintTable(headers, rows) {
  const numeric = headers.map((_,index)=>rows.some(row=>row[index]?.currency));
  const head = headers.map((text,index)=>`<th scope="col" ${numeric[index] ? 'class="amount"' : ''}>${esc(text)}</th>`).join('');
  const body = rows.map(row=>'<tr>'+row.map((cell,index)=>
    `<td${numeric[index] ? ' class="amount"' : ''}>${reportCellMarkup(cell,true)}</td>`).join('')+'</tr>').join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function reportSections(report) {
  return [...(report.sections ?? []),...(report.balances?.rows.length ? [report.balances] : [])];
}

function reportMarkup(report) {
  const {company,user,logo} = ui.snapshot;
  const metadata = [['Period',report.periodLabel],['Project',report.projectLabel],['Scope',report.scope],
    ['Prepared by',user.name + ' · ' + FF_ROLE_NAMES[user.role]],['Generated',humanDate(today())]];
  return `<header class="pdf-heading"><div><strong>${esc(company.name)}</strong>
    <h1>${esc(report.heading)}</h1><p>${esc(report.summary)}</p></div><div class="logo-mark">${logoMark(logo)}</div></header>
    <dl class="pdf-meta">${metadata.filter(([,value])=>value).map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join('')}</dl>
    ${reportSections(report).map(group=>`<section><h2>${esc(group.heading)}</h2>
      ${group.rows.length ? reportPrintTable(group.headers,group.rows) : '<p>'+esc(group.emptyMessage)+'</p>'}</section>`).join('')}
    <section>${report.detailHeading ? '<h2>'+esc(report.detailHeading)+'</h2>' :
      report.balances?.rows.length && report.heading === 'Cash custody' ? '<h2>Activity in the period</h2>' : ''}
      ${report.rows.length ? reportPrintTable(report.headers,report.rows) : '<p>No matching activity in the selected period.</p>'}</section>
    <footer>FAST Finance · ${esc(company.name)}</footer>`;
}

async function exportReportPdf(report) {
  const print = document.getElementById('financial-report-print');
  if (print.hasChildNodes()) return;
  print.innerHTML = reportMarkup(report);
  try {
    const logo = print.querySelector('img');
    if (logo) {
      try { await logo.decode(); } catch (_) { logo.parentElement.innerHTML = logoMark(''); }
    }
    const name = report.exportName.replace(/\.csv$/,'.pdf');
    if (await native('reportPdf',{name,landscape:report.headers.length >= 6})) toast('PDF saved.');
  } finally { print.replaceChildren(); }
}
