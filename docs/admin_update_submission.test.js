/**
 * Small check for adminUpdateSubmission / adminDeleteSubmission.
 * Run: node tests/admin_update_submission.test.js
 *
 * It loads code.gs in a VM with small mocks for Apps Script services,
 * then tests blank LS/Durga edits, the row timestamp check, and
 * Date-vs-text timestamp conversion between adminSearchSubmissions
 * (server) and the client value.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const CODE = fs.readFileSync(path.join(__dirname, '..', 'code.gs'), 'utf8');

function makeFakeSheet(rows) {
  const data = rows.map(function (r) { return r.slice(); });
  function cell(r, c) {
    while (data.length < r) data.push([]);
    const row = data[r - 1];
    while (row.length < c) row.push('');
    return { get r() { return r; }, get c() { return c; } };
  }
  return {
    data: data,
    getLastRow() { return data.length; },
    getLastColumn() { return data.reduce(function (m, r) { return Math.max(m, r.length); }, 0); },
    getRange(r, c, nr, nc) {
      const rowCount = nr || 1;
      const colCount = nc || 1;
      return {
        getValue() {
          const row = data[r - 1] || [];
          return row[c - 1] === undefined ? '' : row[c - 1];
        },
        getValues() {
          const out = [];
          for (let i = 0; i < rowCount; i++) {
            const row = data[r - 1 + i] || [];
            const line = [];
            for (let j = 0; j < colCount; j++) {
              line.push(row[c - 1 + j] === undefined ? '' : row[c - 1 + j]);
            }
            out.push(line);
          }
          return out;
        },
        setValue(v) {
          while (data.length < r) data.push([]);
          while (data[r - 1].length < c) data[r - 1].push('');
          data[r - 1][c - 1] = v;
          return this;
        },
        setValues(vals) {
          for (let i = 0; i < vals.length; i++) {
            for (let j = 0; j < vals[i].length; j++) {
              while (data.length < r + i) data.push([]);
              while (data[r - 1 + i].length < c + j) data[r - 1 + i].push('');
              data[r - 1 + i][c - 1 + j] = vals[i][j];
            }
          }
          return this;
        },
        setNumberFormat() { return this; },
        setFontWeight() { return this; },
        setBackground() { return this; },
        setFontColor() { return this; }
      };
    },
    deleteRow(r) { data.splice(r - 1, 1); },
    setFrozenRows() {},
    autoResizeColumns() {}
  };
}

function formatIst(date) {
  // Minimal 'yyyy-MM-dd HH:mm:ss' formatter in Asia/Kolkata (+05:30)
  const d = new Date(date.getTime() + 330 * 60000);
  const p = function (n) { return String(n).padStart(2, '0'); };
  return (
    d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' +
    p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds())
  );
}

function setup(rows, masterRows) {
  const sheet = makeFakeSheet(rows);
  const masterSheet = makeFakeSheet(masterRows || [['नाव / Name', 'मोबाईल / Mobile']]);
  const logSheet = makeFakeSheet([]);
  const sheets = { Submissions: sheet, Participants: masterSheet, _AdminLog: logSheet };
  const cacheStore = {};
  const cacheApi = {
    get(k) { return Object.prototype.hasOwnProperty.call(cacheStore, k) ? cacheStore[k] : null; },
    put(k, v) { cacheStore[k] = String(v); },
    remove(k) { delete cacheStore[k]; },
    removeAll() {}
  };
  const ss = {
    getId() { return 'sheet-id'; },
    getSpreadsheetTimeZone() { return 'Asia/Kolkata'; },
    getSheetByName(name) { return sheets[name] || null; },
    insertSheet(name) { const s = makeFakeSheet([]); sheets[name] = s; return s; },
    getSheets() { return Object.keys(sheets).map(function (k) { return sheets[k]; }); }
  };
  const sandbox = {
    console: console,
    SpreadsheetApp: { openByUrl() { return ss; }, openById() { return ss; }, getActiveSpreadsheet() { return ss; } },
    Utilities: { formatDate(date, tz, fmt) { if (fmt === 'yyyy-MM-dd HH:mm:ss') return formatIst(date); throw new Error('unexpected fmt ' + fmt); } },
    LockService: { getScriptLock() { return { tryLock() { return true; }, releaseLock() {} }; } },
    CacheService: { getScriptCache() { return cacheApi; } },
    Logger: { log() {} }
  };
  vm.createContext(sandbox);
  vm.runInContext(
    CODE + '\n;globalThis.__api = { verifyAdminPin, adminUpdateSubmission, adminDeleteSubmission, adminSearchSubmissions, adminCleanupBadRows, getSubmittedMapForMobile_, cellToTimestamp_ };',
    sandbox
  );
  return { api: sandbox.__api, sheet: sheet, masterSheet: masterSheet, logSheet: logSheet, cacheStore: cacheStore };
}

const PIN = '444505';
const HEADER = ['नोंद वेळ / Timestamp', 'मोबाईल क्रमांक / Mobile Number', 'साधकाचे नाव / Participant Name', 'पारायण दिनांक / Entry Date', 'LS', 'Durga', 'Mahamantra'];

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('ok - ' + name);
}

test('blank LS and Durga clear the cells (empty-string guard)', function () {
  const { api, sheet } = setup([
    HEADER.slice(),
    ['2026-12-17 10:00:00', '9876543210', 'सीता', '2026-12-17', 5, 6, 'Yes']
  ]);
  const res = api.adminUpdateSubmission(2, '2026-12-17 10:00:00', { lsCount: '', durgaCount: '', mahamantra: 'Yes' }, PIN);
  assert.strictEqual(res.success, true, res.message);
  assert.strictEqual(sheet.data[1][4], '');
  assert.strictEqual(sheet.data[1][5], '');
  assert.strictEqual(sheet.data[1][6], 'Yes');
});

test('whitespace-only counts also count as blank', function () {
  const { api, sheet } = setup([
    HEADER.slice(),
    ['2026-12-17 10:00:00', '9876543210', 'सीता', '2026-12-17', 5, 6, 'Yes']
  ]);
  const res = api.adminUpdateSubmission(2, '2026-12-17 10:00:00', { lsCount: '   ', durgaCount: '  ', mahamantra: 'No' }, PIN);
  assert.strictEqual(res.success, true, res.message);
  assert.strictEqual(sheet.data[1][4], '');
  assert.strictEqual(sheet.data[1][5], '');
  assert.strictEqual(sheet.data[1][6], 'No');
});

test('blank one count and set the other to 0', function () {
  const { api, sheet } = setup([
    HEADER.slice(),
    ['2026-12-17 10:00:00', '9876543210', 'सीता', '2026-12-17', 5, 6, 'Yes']
  ]);
  const res = api.adminUpdateSubmission(2, '2026-12-17 10:00:00', { lsCount: '0', durgaCount: '', mahamantra: 'No' }, PIN);
  assert.strictEqual(res.success, true, res.message);
  assert.strictEqual(sheet.data[1][4], 0);
  assert.strictEqual(sheet.data[1][5], '');
});

test('wrong timestamp is rejected and row stays unchanged', function () {
  const { api, sheet } = setup([
    HEADER.slice(),
    ['2026-12-17 10:00:00', '9876543210', 'सीता', '2026-12-17', 5, 6, 'Yes']
  ]);
  const res = api.adminUpdateSubmission(2, '2026-12-17 09:59:59', { lsCount: '', durgaCount: '', mahamantra: 'No' }, PIN);
  assert.strictEqual(res.success, false);
  assert.strictEqual(sheet.data[1][4], 5);
  assert.strictEqual(sheet.data[1][5], 6);
  assert.strictEqual(sheet.data[1][6], 'Yes');
});

test('empty timestamp check never matches, even if the row timestamp is blank', function () {
  const { api } = setup([
    HEADER.slice(),
    ['', '9876543210', 'सीता', '2026-12-17', 5, 6, 'Yes']
  ]);
  const res = api.adminUpdateSubmission(2, '', { lsCount: '', durgaCount: '', mahamantra: 'No' }, PIN);
  assert.strictEqual(res.success, false);
});

test('Date cell timestamp matches the string returned by adminSearchSubmissions', function () {
  // 04:30 UTC = 10:00 IST
  const dateCell = new Date(Date.UTC(2026, 11, 17, 4, 30, 0));
  const { api, sheet } = setup([
    HEADER.slice(),
    [dateCell, '9876543210', 'सीता', '2026-12-17', 5, 6, 'Yes']
  ]);
  const found = api.adminSearchSubmissions('', '2026-12-17', PIN);
  assert.strictEqual(found.success, true, found.message);
  assert.strictEqual(found.rows.length, 1);
  assert.strictEqual(found.rows[0].timestamp, '2026-12-17 10:00:00');

  // Client sends back exactly what search returned (a string), row cell is a Date object
  const res = api.adminUpdateSubmission(
    found.rows[0].rowNumber,
    found.rows[0].timestamp,
    { lsCount: '', durgaCount: '3', mahamantra: 'No' },
    PIN
  );
  assert.strictEqual(res.success, true, res.message);
  assert.strictEqual(sheet.data[1][4], '');
  assert.strictEqual(sheet.data[1][5], 3);
});

test('delete accepts the converted Date timestamp and rejects a wrong one', function () {
  const dateCell = new Date(Date.UTC(2026, 11, 17, 4, 30, 0));
  const { api, sheet } = setup([
    HEADER.slice(),
    [dateCell, '9876543210', 'सीता', '2026-12-17', 5, 6, 'Yes']
  ]);
  const bad = api.adminDeleteSubmission(2, '2026-12-17 10:00:01', PIN);
  assert.strictEqual(bad.success, false);
  assert.strictEqual(sheet.data.length, 2);

  const ok = api.adminDeleteSubmission(2, '2026-12-17 10:00:00', PIN);
  assert.strictEqual(ok.success, true, ok.message);
  assert.strictEqual(sheet.data.length, 1);
});

test('count above 30 and bad PIN are rejected', function () {
  const { api } = setup([
    HEADER.slice(),
    ['2026-12-17 10:00:00', '9876543210', 'सीता', '2026-12-17', 5, 6, 'Yes']
  ]);
  const tooBig = api.adminUpdateSubmission(2, '2026-12-17 10:00:00', { lsCount: '31', durgaCount: '', mahamantra: 'Yes' }, PIN);
  assert.strictEqual(tooBig.success, false);
  const badPin = api.adminUpdateSubmission(2, '2026-12-17 10:00:00', { lsCount: '', durgaCount: '', mahamantra: 'Yes' }, '000000');
  assert.strictEqual(badPin.success, false);
});

test('wrong PIN lockout blocks repeated tries and returns an English message', function () {
  const { api, cacheStore } = setup([
    HEADER.slice(),
    ['2026-12-17 10:00:00', '9876543210', 'सीता', '2026-12-17', 5, 6, 'Yes']
  ]);
  for (let i = 1; i <= 4; i++) {
    const res = api.verifyAdminPin('000000');
    assert.strictEqual(res.success, false);
    assert.ok(res.message.indexOf((5 - i) + ' attempt(s) left') !== -1, res.message);
  }
  const fifth = api.verifyAdminPin('000000');
  assert.strictEqual(fifth.success, false);
  assert.ok(fifth.message.indexOf('minute(s)') !== -1, fifth.message);
  assert.ok(fifth.message.indexOf('temporarily locked') !== -1, fifth.message);

  // Even the correct PIN is blocked while the lock is active
  const blocked = api.verifyAdminPin(PIN);
  assert.strictEqual(blocked.success, false);
  assert.ok(blocked.message.indexOf('minute(s)') !== -1, blocked.message);

  // Other admin calls are blocked too
  const blockedUpdate = api.adminUpdateSubmission(2, '2026-12-17 10:00:00', { lsCount: '', durgaCount: '', mahamantra: 'Yes' }, PIN);
  assert.strictEqual(blockedUpdate.success, false);
  assert.ok(blockedUpdate.message.indexOf('minute(s)') !== -1, blockedUpdate.message);

  // After the lock expires in cache, the correct PIN works
  delete cacheStore.cvp_admin_pin_lock;
  const ok = api.verifyAdminPin(PIN);
  assert.strictEqual(ok.success, true, ok.message);
});

test('a correct PIN clears the wrong-try counter', function () {
  const { api } = setup([HEADER.slice()]);
  assert.strictEqual(api.verifyAdminPin('111111').success, false);
  assert.strictEqual(api.verifyAdminPin('222222').success, false);
  assert.strictEqual(api.verifyAdminPin(PIN).success, true);
  const again = api.verifyAdminPin('333333');
  assert.strictEqual(again.success, false);
  assert.ok(again.message.indexOf('4 attempt(s) left') !== -1, again.message);
});

test('admin update and delete write who, what and when to the admin log tab', function () {
  const { api, logSheet } = setup([
    HEADER.slice(),
    ['2026-12-17 10:00:00', '9876543210', 'सीता', '2026-12-17', 5, 6, 'Yes']
  ]);
  const update = api.adminUpdateSubmission(2, '2026-12-17 10:00:00', { lsCount: '7', durgaCount: '', mahamantra: 'No' }, PIN, 'अनिल');
  assert.strictEqual(update.success, true, update.message);
  assert.strictEqual(logSheet.data[0][2], 'क्रिया / Action');
  assert.strictEqual(logSheet.data.length, 2);
  assert.strictEqual(logSheet.data[1][1], 'अनिल');
  assert.strictEqual(logSheet.data[1][2], 'Updated Submission');
  assert.ok(logSheet.data[1][3].indexOf('सीता') !== -1, logSheet.data[1][3]);
  assert.ok(logSheet.data[1][3].indexOf('5 → 7') !== -1, logSheet.data[1][3]);

  const del = api.adminDeleteSubmission(2, '2026-12-17 10:00:00', PIN, 'अनिल');
  assert.strictEqual(del.success, true, del.message);
  assert.strictEqual(logSheet.data.length, 3);
  assert.strictEqual(logSheet.data[2][2], 'Deleted Submission');
  assert.strictEqual(logSheet.data[2][1], 'अनिल');
});

test('cleanup fills blank names and renames stale names, and reports unknown rows', function () {
  const { api, sheet, logSheet } = setup(
    [
      HEADER.slice(),
      ['2026-12-17 10:00:00', '9876543210', '', '2026-12-17', 5, 6, 'Yes'],
      ['2026-12-16 10:00:00', '9876543210', 'जुने नाव', '2026-12-16', 2, 3, 'No'],
      ['2026-12-15 10:00:00', '8888888888', '', '2026-12-15', 1, 1, 'Yes']
    ],
    [
      ['नाव / Name', 'मोबाईल / Mobile'],
      ['सीता', '9876543210']
    ]
  );
  const res = api.adminCleanupBadRows(PIN, 'अनिल');
  assert.strictEqual(res.success, true, res.message);
  assert.strictEqual(res.fixed, 2);
  assert.strictEqual(res.unresolvedCount, 1);
  assert.strictEqual(sheet.data[1][2], 'सीता');
  assert.strictEqual(sheet.data[2][2], 'सीता');
  assert.strictEqual(sheet.data[3][2], '');
  assert.ok(logSheet.data.length >= 2);
  assert.strictEqual(logSheet.data[1][2], 'Cleaned Up Rows');
});

test('a blank-name row does not hide sadhaks for that mobile and date', function () {
  const { api } = setup([
    HEADER.slice(),
    ['2026-12-17 10:00:00', '9876543210', '', '2026-12-17', 5, 6, 'Yes'],
    ['2026-12-17 11:00:00', '9876543210', 'सीता', '2026-12-17', 1, 1, 'No']
  ]);
  const map = api.getSubmittedMapForMobile_(
    { getLastRow() { return 3; }, getRange() { return { getValues() { return [['9876543210', '', '2026-12-17'], ['9876543210', 'सीता', '2026-12-17']]; } }; } },
    '9876543210',
    'Asia/Kolkata'
  );
  assert.strictEqual(JSON.stringify(map['2026-12-17']), JSON.stringify(['सीता']));
});

console.log('\n' + passed + ' checks passed.');
