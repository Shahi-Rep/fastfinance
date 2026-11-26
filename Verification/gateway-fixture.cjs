const assert = require('node:assert/strict');
const { createHmac, randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const { gzipSync, gunzipSync } = require('node:zlib');

const defaultGateway = join(__dirname, '../Desktop/Web/Gateway.gs');
const WORKBOOK = 'synthetic-workbook';
const COMPANY = {
  name: 'Recovery Test Company',
  country: 'AF',
  sector: 'consulting',
  timeZone: 'Asia/Kabul',
  booksStart: '2026-01-01',
  base: 'USD',
  currencies: ['USD', 'AFN'],
  activities: ['services', 'jobs'],
  modules: ['projects'],
  fiscalMonth: 1,
};
const OWNER = { name: 'Test Administrator', email: 'owner@example.test' };
const BUSINESS_DAY = '2026-11-24';

function columnIndex(letters) {
  return [...letters].reduce((column, letter) => column * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

function makeSpreadsheet() {
  const tabs = new Map([[1, { properties: { sheetId: 1, title: 'Sheet1' }, rows: [] }]]);
  function tabNamed(title) {
    const tab = [...tabs.values()].find(candidate => candidate.properties.title === title);
    assert.ok(tab, 'Expected test sheet ' + title);
    return tab;
  }
  function write(tab, entries, startRow = 0, startColumn = 0) {
    entries.forEach((entry, index) => {
      const row = tab.rows[startRow + index] ??= [];
      (entry.values ?? []).forEach((cell, column) => {
        const value = cell.userEnteredValue;
        row[startColumn + column] = value?.stringValue ?? value?.numberValue ?? value?.boolValue;
      });
    });
  }
  function batchUpdate({ requests }, id) {
    assert.equal(id, WORKBOOK);
    for (const item of requests) {
      if (item.addSheet) {
        const properties = item.addSheet.properties;
        tabs.set(properties.sheetId, { properties: { ...properties }, rows: [] });
      } else if (item.updateCells) {
        const { start, rows } = item.updateCells;
        write(tabs.get(start.sheetId), rows, start.rowIndex, start.columnIndex);
      } else if (item.appendCells) {
        const tab = tabs.get(item.appendCells.sheetId);
        write(tab, item.appendCells.rows, tab.rows.length);
      } else if (item.updateSheetProperties) {
        const { properties } = item.updateSheetProperties;
        Object.assign(tabs.get(properties.sheetId).properties, properties);
      } else {
        assert.ok(item.updateDimensionProperties, 'Unsupported test Sheets update');
      }
    }
    return {};
  }
  function getValues(id, range) {
    assert.equal(id, WORKBOOK);
    const [title, startColumn, startRow, endColumn, endRow] =
      /^'([^']+)'!([A-Z]+)(\d+)(?::([A-Z]+)(\d*))?$/.exec(range).slice(1);
    const { rows } = tabNamed(title);
    const first = columnIndex(startColumn);
    const last = columnIndex(endColumn || startColumn);
    const from = Number(startRow) - 1;
    const through = Math.min(Number(endRow || (endColumn ? rows.length : startRow)), rows.length);
    const values = [];
    for (let index = from; index < through; ++index) {
      const row = Array.from({ length: last - first + 1 }, (_, offset) => rows[index]?.[first + offset]);
      while (row.length && (row.at(-1) === undefined || row.at(-1) === '')) row.pop();
      values.push(row);
    }
    while (values.length && values.at(-1).length === 0) values.pop();
    return { values };
  }
  return {
    tabNamed,
    api: {
      Values: { get: getValues },
      batchUpdate,
      get(id) {
        assert.equal(id, WORKBOOK);
        return { sheets: [...tabs.values()].map(({ properties }) => ({ properties })) };
      },
    },
  };
}

function blob(value, type) {
  const bytes = Buffer.from(value);
  return { type, getBytes: () => [...bytes], getDataAsString: () => bytes.toString('utf8') };
}

function createGateway(gatewayPath = defaultGateway) {
  const sheet = makeSpreadsheet();
  const properties = new Map();
  const cache = new Map();
  const logs = [];
  const mail = [];
  const restoredTypes = [];
  let clock = Date.parse(BUSINESS_DAY + 'T08:00:00Z');
  let locked = false;
  const scriptProperties = {
    getProperty: key => properties.get(key) ?? null,
    setProperty: (key, value) => properties.set(key, String(value)),
    setProperties: values => Object.entries(values).forEach(([key, value]) => properties.set(key, String(value))),
    deleteProperty: key => properties.delete(key),
  };
  const scriptCache = {
    get: key => cache.get(key)?.expires > clock ? cache.get(key).value : null,
    put: (key, value, seconds) => cache.set(key, { value, expires: clock + seconds * 1000 }),
    remove: key => cache.delete(key),
  };
  const context = vm.createContext({
    Date: class extends Date {
      constructor(...args) {
        super(...(args.length ? args : [clock]));
      }
      static now() { return clock; }
    },
    Utilities: {
      getUuid: randomUUID,
      computeHmacSha256Signature: (message, key) => [...createHmac('sha256', key).update(message).digest()],
      formatDate: (date, timeZone) => new Intl.DateTimeFormat('en-CA', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      }).format(date),
      base64EncodeWebSafe: bytes => Buffer.from(bytes).toString('base64url'),
      base64DecodeWebSafe: text => [...Buffer.from(text, 'base64url')],
      newBlob: blob,
      gzip: input => blob(gzipSync(Buffer.from(input.getBytes())), 'application/x-gzip'),
      ungzip: input => {
        restoredTypes.push(input.type);
        if (!input.type) throw new Error('Blob object must have non-null content type for this operation.');
        return blob(gunzipSync(Buffer.from(input.getBytes())), 'application/json');
      },
    },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getId: () => WORKBOOK }) },
    Sheets: { Spreadsheets: sheet.api },
    PropertiesService: { getScriptProperties: () => scriptProperties },
    CacheService: { getScriptCache: () => scriptCache },
    LockService: { getScriptLock: () => ({
      tryLock() {
        if (locked) return false;
        locked = true;
        return true;
      },
      releaseLock() { locked = false; },
    }) },
    MailApp: { sendEmail: value => mail.push(value), getRemainingDailyQuota: () => 100 },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: text => ({ text, setMimeType() { return this; } }),
    },
    console: { log: text => logs.push(text), warn: text => logs.push(text), error: text => logs.push(text) },
  });
  vm.runInContext(readFileSync(gatewayPath, 'utf8'), context, { filename: gatewayPath });

  function send(request) {
    const response = context.doPost({ postData: { contents: JSON.stringify(request) } });
    return JSON.parse(response.text);
  }
  function request(action, data = {}, options = {}) {
    return send({ version: 2, action, data, ...options });
  }
  function success(action, data, options) {
    const response = request(action, data, options);
    assert.equal(response.ok, true, action + ' failed. ' + (response.error ?? ''));
    return response.data;
  }
  function prepare() {
    context.prepareFastFinance();
    return logs.at(-1).match(/[a-f0-9]{64}$/)[0];
  }
  function initialize(company = {}, team = []) {
    const setupKey = prepare();
    return success('initialize', { setupKey, company: { ...COMPANY, ...company }, owner: OWNER, team });
  }
  function signIn(email = OWNER.email, remember = false) {
    const { challenge } = success('login.request', { email });
    const code = mail.at(-1)?.body.match(/[A-F0-9]{4}(?:-[A-F0-9]{4}){2}/)?.[0];
    assert.ok(code, 'Expected a test sign-in code');
    return success('login.verify', { email, challenge, code, remember, compact: true });
  }
  return {
    send, request, success, prepare, initialize, signIn,
    advance: seconds => { clock += seconds * 1000; },
    get: () => JSON.parse(context.doGet().text),
    sheet, mail, logs, restoredTypes,
  };
}

module.exports = { createGateway, COMPANY, OWNER, BUSINESS_DAY };
