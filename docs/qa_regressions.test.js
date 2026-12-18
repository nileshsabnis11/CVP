/**
 * Regression checks for server (code.gs) and client/template (Index.html) fixes.
 * Run: node tests/qa_regressions.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const CODE = fs.readFileSync(path.join(__dirname, '..', 'code.gs'), 'utf8');
const HTML = fs.readFileSync(path.join(__dirname, '..', 'Index.html'), 'utf8');

function makeFakeSheet(rows) {
  const data = (rows || []).map(function (r) { return r.slice(); });
  return {
    data: data,
    hidden: false,
    getLastRow() { return data.length; },
    getLastColumn() { return data.reduce(function (m, r) { return Math.max(m, r.length); }, 0); },
    getRange(r, c, nr, nc) {
      if (typeof r === 'string') {
        return { setNumberFormat() { return this; } };
      }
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
    clear() { data.length = 0; },
    hideSheet() { this.hidden = true; },
    setFrozenRows() {},
    setColumnWidth() {},
    autoResizeColumns() {},
    deleteRow(r) { data.splice(r - 1, 1); }
  };
}

function setupServer(masterRows, subRows, cfgRows, fixedDateIso) {
  const fixedMs = Date.parse((fixedDateIso || '2026-12-18') + 'T10:00:00+05:30');
  const sheets = {
    Participants: makeFakeSheet(masterRows || [['नाव', 'मोबाईल']]),
    Submissions: makeFakeSheet(subRows || [['Ts', 'Mob', 'Name', 'Date', 'LS', 'Durga', 'MM']]),
    _AppConfig: makeFakeSheet(cfgRows || [])
  };
  const cacheStore = {};
  const ss = {
    getId() { return 'test-sheet'; },
    getSpreadsheetTimeZone() { return 'Asia/Kolkata'; },
    getSheetByName(n) { return sheets[n] || null; },
    insertSheet(n) { const s = makeFakeSheet([]); sheets[n] = s; return s; },
    getSheets() { return Object.keys(sheets).map(function (k) { return sheets[k]; }); }
  };
  const FakeDate = class extends Date {
    constructor(...args) {
      super(args.length ? (args.length === 1 ? args[0] : Date.UTC.apply(null, args)) : fixedMs);
    }
    static now() { return fixedMs; }
    static UTC() { return Date.UTC.apply(null, arguments); }
  };
  const sandbox = {
    console: console,
    Date: FakeDate,
    SpreadsheetApp: { openByUrl() { return ss; }, openById() { return ss; }, getActiveSpreadsheet() { return ss; } },
    LockService: { getScriptLock() { return { tryLock() { return true; }, releaseLock() {} }; } },
    CacheService: {
      getScriptCache() {
        return {
          get(k) { return Object.prototype.hasOwnProperty.call(cacheStore, k) ? cacheStore[k] : null; },
          put(k, v) { cacheStore[k] = String(v); },
          remove(k) { delete cacheStore[k]; },
          removeAll(ks) { ks.forEach(function (k) { delete cacheStore[k]; }); }
        };
      }
    },
    DriveApp: { getFileById() { return { getLastUpdated() { return new Date(fixedMs); } }; } },
    Utilities: {
      formatDate(d, tz, fmt) {
        const ist = new Date(d.getTime() + 330 * 60000);
        const p = function (n) { return String(n).padStart(2, '0'); };
        const ymd = ist.getUTCFullYear() + '-' + p(ist.getUTCMonth() + 1) + '-' + p(ist.getUTCDate());
        if (fmt === 'yyyy-MM-dd') return ymd;
        if (fmt === 'yyyy-MM-dd HH:mm:ss') return ymd + ' ' + p(ist.getUTCHours()) + ':' + p(ist.getUTCMinutes()) + ':' + p(ist.getUTCSeconds());
        if (fmt === 'dd/MM/yyyy hh:mm a') return p(ist.getUTCDate()) + '/' + p(ist.getUTCMonth() + 1) + '/' + ist.getUTCFullYear() + ' 10:00 AM';
        throw new Error('Unexpected format: ' + fmt);
      }
    },
    Logger: { log() {} }
  };
  vm.createContext(sandbox);
  vm.runInContext(
    CODE + '\n;globalThis.__api = { lookupParticipant, submitPracticeEntry, getProgressData, verifyAdminPin, adminAddParticipant, adminGetMonthlyReport, ADMIN_PIN };',
    sandbox
  );
  return { api: sandbox.__api, sheets: sheets };
}

function setupClient(serverApi, todayIso, opts) {
  opts = opts || {};
  const scriptMatch = HTML.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'Index.html should contain a script block');
  const clientScript = scriptMatch[1]
    .replace(/String\(<\?=\s*openAdmin[\s\S]*?\?>\)\s*===\s*'true'/, 'false')
    .replace(/<\?!=\s*bootJson\s*\?>/, JSON.stringify({
      announcementText: '',
      lsTarget: 10000,
      durgaTarget: 10000,
      backdateLimitDays: 15,
      todayIso: todayIso
    }));

  function makeEl(tag, id) {
    const classes = new Set();
    const children = [];
    const listeners = {};
    return {
      tagName: (tag || 'DIV').toUpperCase(),
      id: id || '',
      value: '',
      textContent: '',
      _innerHTML: '',
      checked: false,
      disabled: false,
      type: '',
      name: '',
      dataset: {},
      style: {},
      classList: {
        add() { for (let i = 0; i < arguments.length; i++) classes.add(arguments[i]); },
        remove() { for (let i = 0; i < arguments.length; i++) classes.delete(arguments[i]); },
        toggle(c, force) {
          if (force === undefined ? !classes.has(c) : force) classes.add(c);
          else classes.delete(c);
        },
        contains(c) { return classes.has(c); }
      },
      set className(v) {
        classes.clear();
        String(v).split(/\s+/).filter(Boolean).forEach(function (c) { classes.add(c); });
      },
      get className() { return Array.from(classes).join(' '); },
      set innerHTML(v) { this._innerHTML = v; if (v === '') children.length = 0; },
      get innerHTML() { return this._innerHTML; },
      appendChild(ch) { children.push(ch); return ch; },
      addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
      dispatch(ev, extra) {
        const list = listeners[ev] || [];
        for (let i = 0; i < list.length; i++) {
          list[i](Object.assign({ preventDefault() {}, target: this }, extra));
        }
      },
      focus() {},
      removeAttribute() {},
      setAttribute() {},
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const walk = function (node) {
          const kids = node._children || [];
          for (let i = 0; i < kids.length; i++) {
            const ch = kids[i];
            if (sel === '.sadhak-option' && ch.classList.contains('sadhak-option')) out.push(ch);
            else if (sel === 'input[type="radio"]' && ch.tagName === 'INPUT' && ch.type === 'radio') out.push(ch);
            else if (sel === 'input[name="selectedSadhak"]:checked' && ch.tagName === 'INPUT' && ch.name === 'selectedSadhak' && ch.checked) out.push(ch);
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
      _children: children
    };
  }

  const byId = {};
  Array.from(HTML.matchAll(/id="([^"]+)"/g)).forEach(function (m) {
    byId[m[1]] = makeEl('div', m[1]);
  });
  byId['step-mobile'].classList.remove('hidden');
  byId['step-entry'].classList.add('hidden');
  byId['edit-today-btn'].classList.add('hidden');
  byId['cancel-edit-btn'].classList.add('hidden');
  byId['mm-yes'].tagName = 'INPUT'; byId['mm-yes'].type = 'radio'; byId['mm-yes'].name = 'mahamantra'; byId['mm-yes'].value = 'Yes';
  byId['mm-no'].tagName = 'INPUT'; byId['mm-no'].type = 'radio'; byId['mm-no'].name = 'mahamantra'; byId['mm-no'].value = 'No';

  const doc = {
    getElementById(id) { return byId[id] || (byId[id] = makeEl('div', id)); },
    createElement(t) { return makeEl(t); },
    createElementNS(ns, t) { return makeEl(t); },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      if (sel === 'input[name="mahamantra"]') return [byId['mm-yes'], byId['mm-no']];
      if (sel === 'input[name="mahamantra"]:checked') return [byId['mm-yes'], byId['mm-no']].filter(function (r) { return r.checked; });
      if (sel === '.radio-option') return [];
      return [];
    },
    body: makeEl('body')
  };

  const sentPayloads = [];
  const runner = function () {
    let ok = function () {};
    const chain = {
      withSuccessHandler(fn) { ok = fn; return chain; },
      withFailureHandler() { return chain; },
      lookupParticipant(m) { ok(serverApi.lookupParticipant(m)); },
      verifyAdminPin(p) { ok(serverApi.verifyAdminPin(p)); },
      adminAddParticipant(n, m, p, a) { ok(serverApi.adminAddParticipant(n, m, p, a)); },
      submitPracticeEntry(p) {
        sentPayloads.push(p);
        if (opts.onSubmit) ok(opts.onSubmit(p, serverApi));
        else ok(serverApi.submitPracticeEntry(p));
      }
    };
    return chain;
  };

  const win = {
    document: doc,
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    navigator: { onLine: true },
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    google: { script: { get run() { return runner(); } } },
    addEventListener() {},
    removeEventListener() {},
    open() {},
    confirm() { return true; }
  };
  win.window = win;
  vm.runInNewContext(clientScript, win);
  return { byId: byId, sentPayloads: sentPayloads };
}

const M_HDR = ['नाव', 'मोबाईल'];
const S_HDR = ['Ts', 'Mob', 'Name', 'Date', 'LS', 'Durga', 'MM'];
const TODAY = '2026-12-18';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('ok - ' + name);
}

test('ISSUE-001: getHistoryBySadhak_ preserves blank optional counts instead of turning them into 0', function () {
  const { api } = setupServer(
    [M_HDR, ['सीता', '9876543210']],
    [
      S_HDR,
      ['2026-12-18 09:00:00', '9876543210', 'सीता', TODAY, '', '', 'Yes'],
      ['2026-12-17 09:00:00', '9876543210', 'सीता', '2026-12-17', 0, 2, 'No']
    ],
    [],
    TODAY
  );
  const res = api.lookupParticipant('9876543210');
  assert.strictEqual(res.success, true);
  const entries = res.historyBySadhak['सीता'].recentEntries;
  assert.strictEqual(entries[0].lsCount, '');
  assert.strictEqual(entries[0].durgaCount, '');
  assert.strictEqual(entries[1].lsCount, 0);
  assert.strictEqual(entries[1].durgaCount, 2);
  assert.strictEqual(res.historyBySadhak['सीता'].totalLs, 0);
  assert.strictEqual(res.historyBySadhak['सीता'].totalDurga, 2);
});

test('ISSUE-002: shared mobile keeps आजची नोंद सुधारा accessible when one sadhak submitted and another did not', function () {
  const { api } = setupServer(
    [M_HDR, ['कुटुंब अ', '9876500001'], ['कुटुंब ब', '9876500001'], ['कुटुंब क', '9876500001']],
    [
      S_HDR,
      ['2026-12-18 08:00:00', '9876500001', 'कुटुंब अ', TODAY, '', 4, 'Yes'],
      ['2026-12-18 08:30:00', '9876500001', 'कुटुंब ब', TODAY, 2, '', 'No']
    ],
    [],
    TODAY
  );
  const { byId, sentPayloads } = setupClient(api, TODAY);
  byId['mobile-input'].value = '9876500001';
  byId['mobile-form'].dispatch('submit');

  assert.ok(HTML.indexOf('id="edit-today-btn"') > HTML.indexOf('id="submit-btn"'), 'edit-today-btn must appear below submit-btn');
  assert.strictEqual(byId['edit-today-btn'].classList.contains('hidden'), false);
  const pendingNames = byId['sadhak-list']._children.map(function (l) { return l._children[1].textContent; });
  assert.deepStrictEqual(pendingNames, ['कुटुंब क']);

  byId['edit-today-btn'].dispatch('click');
  assert.strictEqual(byId['cancel-edit-btn'].classList.contains('hidden'), false);
  assert.strictEqual(byId['submit-btn'].textContent, 'नोंद अद्ययावत करा');
  assert.strictEqual(byId['ls-count'].value, '');
  assert.strictEqual(byId['durga-count'].value, '4');

  const editOptions = byId['sadhak-list']._children.map(function (l) { return l._children[1].textContent; });
  assert.deepStrictEqual(editOptions, ['कुटुंब अ', 'कुटुंब ब']);

  // Switch radio to कुटुंब ब and verify form pre-fills कुटुंब ब's entry
  let radioB = byId['sadhak-list']._children[1]._children[0];
  radioB.checked = true;
  radioB.dispatch('change');
  assert.strictEqual(byId['ls-count'].value, '2');
  assert.strictEqual(byId['durga-count'].value, '');
  assert.strictEqual(byId['mm-no'].checked, true);

  // Canceling edit mode restores pending sadhak list and keeps edit button available
  byId['cancel-edit-btn'].dispatch('click');
  assert.strictEqual(byId['cancel-edit-btn'].classList.contains('hidden'), true);
  assert.strictEqual(byId['edit-today-btn'].classList.contains('hidden'), false);
  assert.strictEqual(byId['submit-btn'].textContent, 'नोंद जतन करा');

  // Re-enter edit mode, pick कुटुंब ब, and submit update
  byId['edit-today-btn'].dispatch('click');
  radioB = byId['sadhak-list']._children[1]._children[0];
  radioB.checked = true;
  radioB.dispatch('change');

  byId['entry-form'].dispatch('submit');
  assert.strictEqual(sentPayloads.length, 1);
  assert.strictEqual(sentPayloads[0].name, 'कुटुंब ब');
  assert.strictEqual(sentPayloads[0].allowTodayUpdate, true);
});

test('ISSUE-003: blank or unmapped submission row on shared mobile does not block family members', function () {
  const { api, sheets } = setupServer(
    [M_HDR, ['कुटुंब अ', '9876500001'], ['कुटुंब ब', '9876500001']],
    [
      S_HDR,
      ['2026-12-18 08:00:00', '9876500001', '', TODAY, 1, 1, 'Yes'],
      ['2026-12-18 08:05:00', '9876500001', 'जुना सदस्य', TODAY, 1, 1, 'Yes']
    ],
    [],
    TODAY
  );
  const lookup = api.lookupParticipant('9876500001');
  assert.strictEqual(lookup.success, true);
  assert.strictEqual(JSON.stringify(lookup.submittedByDate[TODAY]), JSON.stringify(['जुना सदस्य']));

  const subA = api.submitPracticeEntry({
    mobile: '9876500001', name: 'कुटुंब अ', entryDate: TODAY, lsCount: '2', durgaCount: '3', mahamantra: 'Yes'
  });
  assert.strictEqual(subA.success, true, subA.message);
  assert.strictEqual(sheets.Submissions.data.length, 4);
});

test('ISSUE-004: renamed single sadhak maps prior-name today submission to current name for edit', function () {
  const { api, sheets } = setupServer(
    [M_HDR, ['सीता नवीन', '9876500002']],
    [S_HDR, ['2026-12-18 08:00:00', '9876500002', 'सीता जुनी', TODAY, 3, '', 'Yes']],
    [],
    TODAY
  );
  const lookup = api.lookupParticipant('9876500002');
  assert.strictEqual(lookup.success, true);
  assert.strictEqual(JSON.stringify(lookup.submittedByDate[TODAY]), JSON.stringify(['सीता नवीन']));
  assert.strictEqual(lookup.historyBySadhak['सीता नवीन'].recentEntries[0].lsCount, 3);

  const upd = api.submitPracticeEntry({
    mobile: '9876500002', name: 'सीता नवीन', entryDate: TODAY, lsCount: '4', durgaCount: '', mahamantra: 'No', allowTodayUpdate: true
  });
  assert.strictEqual(upd.success, true, upd.message);
  assert.strictEqual(upd.updated, true);
  assert.strictEqual(sheets.Submissions.data.length, 2);
  assert.strictEqual(sheets.Submissions.data[1][2], 'सीता नवीन');
  assert.strictEqual(sheets.Submissions.data[1][4], 4);
});

test('ISSUE-005: client preserves editMode and allowTodayUpdate when server returns success=false', function () {
  const { api } = setupServer(
    [M_HDR, ['सीता', '9876543210']],
    [S_HDR, ['2026-12-18 08:00:00', '9876543210', 'सीता', TODAY, 2, 1, 'Yes']],
    [],
    TODAY
  );
  let failOnce = true;
  const { byId, sentPayloads } = setupClient(api, TODAY, {
    onSubmit(p, srv) {
      if (failOnce) {
        failOnce = false;
        return { success: false, message: 'सध्या इतर नोंदणी सुरू आहे.' };
      }
      return srv.submitPracticeEntry(p);
    }
  });
  byId['mobile-input'].value = '9876543210';
  byId['mobile-form'].dispatch('submit');
  byId['edit-today-btn'].dispatch('click');

  byId['entry-form'].dispatch('submit');
  assert.strictEqual(byId['submit-btn'].textContent, 'नोंद अद्ययावत करा');

  byId['entry-form'].dispatch('submit');
  assert.strictEqual(sentPayloads.length, 2);
  assert.strictEqual(sentPayloads[0].allowTodayUpdate, true);
  assert.strictEqual(sentPayloads[1].allowTodayUpdate, true);
  assert.strictEqual(byId['step-success'].classList.contains('hidden'), false);
});

test('ISSUE-006: getProgressData counts unique dates per sadhak consistently with adminGetMonthlyReport', function () {
  const { api } = setupServer(
    [M_HDR, ['राम', '9876500001']],
    [
      S_HDR,
      ['2026-12-17 09:00:00', '9876500001', 'राम', '2026-12-17', 4, 1, 'No'],
      ['2026-12-17 11:00:00', '9876500001', 'राम', '2026-12-17', 1, 1, 'Yes']
    ],
    [],
    TODAY
  );
  const prog = api.getProgressData('month');
  const monthly = api.adminGetMonthlyReport('2026-12', api.ADMIN_PIN);
  assert.strictEqual(prog.items[0].daysCount, 1);
  assert.strictEqual(monthly.items[0].daysCount, 1);
});

test('ISSUE-007: adminAddParticipant and client admin form accept 10 to 15 digit mobiles matching isValidMobile_', function () {
  const { api } = setupServer([M_HDR], [S_HDR], [], TODAY);
  const res11 = api.adminAddParticipant('परदेशी', '+1 234-567-8901', api.ADMIN_PIN, 'समन्वयक');
  assert.strictEqual(res11.success, true, res11.message);
  const res9 = api.adminAddParticipant('अवैध', '123456789', api.ADMIN_PIN, 'समन्वयक');
  assert.strictEqual(res9.success, false);
  const res16 = api.adminAddParticipant('मोठा', '1234567890123456', api.ADMIN_PIN, 'समन्वयक');
  assert.strictEqual(res16.success, false);

  const { byId } = setupClient(api, TODAY);
  byId['admin-pin-input'].value = api.ADMIN_PIN;
  byId['admin-pin-form'].dispatch('submit');
  byId['admin-add-name'].value = 'परदेशी २';
  byId['admin-add-mobile'].value = '12345678901';
  byId['admin-add-form'].dispatch('submit');
  assert.strictEqual(byId['admin-alert'].classList.contains('alert-success'), true, byId['admin-alert'].textContent);
});

test('ISSUE-008 & ISSUE-009: announcement prefix and IST date in certificate modal', function () {
  assert.ok(HTML.includes('📢 सूचना:'), 'Announcement strip must include 📢 सूचना: prefix');
  assert.ok(!/cert-date[\s\S]{0,120}getTodayLocalISO/.test(HTML), 'Certificate modal must not use local clock');
  assert.ok(/cert-date[\s\S]{0,120}getEffectiveTodayIso/.test(HTML), 'Certificate modal must use getEffectiveTodayIso()');
});

console.log('\n' + passed + ' regression checks passed.');
