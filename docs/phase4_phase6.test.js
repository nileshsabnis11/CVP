/**
 * Tests for Phase 4 (repeat last counts, 30-day habit calendar & bestStreak,
 * offline localStorage queue) and Phase 6 (ScriptProperties Admin PIN, full
 * audit logging, bulk/directory participant CRUD, paginated date-range search,
 * audit log viewer, and nightly digest/trigger controls).
 *
 * Run: node tests/phase4_phase6.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const assert = require('assert');

const CODE = fs.readFileSync(path.join(__dirname, '..', 'code.gs'), 'utf8');
const HTML = fs.readFileSync(path.join(__dirname, '..', 'Index.html'), 'utf8');

function makeFakeSheet(rows, initialMaxCols) {
  const data = (rows || []).map(function (r) { return r.slice(); });
  let maxCols = initialMaxCols || 26;
  let maxRows = Math.max(100, data.length);
  let rangeReadCount = 0;
  return {
    data: data,
    hidden: false,
    getRangeReadCount() { return rangeReadCount; },
    resetRangeReadCount() { rangeReadCount = 0; },
    getMaxColumns() { return maxCols; },
    deleteColumns(pos, count) {
      if (pos <= maxCols) maxCols = Math.max(1, maxCols - count);
      for (let i = 0; i < data.length; i++) data[i].splice(pos - 1, count);
    },
    getMaxRows() { return Math.max(maxRows, data.length); },
    deleteRows(pos, count) {
      data.splice(pos - 1, count);
      maxRows = Math.max(data.length, maxRows - count);
    },
    getLastRow() {
      for (let i = data.length - 1; i >= 0; i--) {
        if (data[i] && data[i].some(function (cell) { return cell !== '' && cell !== null && cell !== undefined; })) {
          return i + 1;
        }
      }
      return 0;
    },
    getLastColumn() { return data.reduce(function (m, r) { return Math.max(m, r.length); }, 0); },
    getRange(r, c, nr, nc) {
      if (typeof r === 'string') return { setNumberFormat() { return this; } };
      const rowCount = nr || 1;
      const colCount = nc || 1;
      return {
        getValue() {
          rangeReadCount += 1;
          const row = data[r - 1] || [];
          return row[c - 1] === undefined ? '' : row[c - 1];
        },
        getValues() {
          rangeReadCount += 1;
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
        clearContent() {
          for (let i = 0; i < rowCount; i++) {
            if (!data[r - 1 + i]) continue;
            for (let j = 0; j < colCount; j++) {
              if (c - 1 + j < data[r - 1 + i].length) data[r - 1 + i][c - 1 + j] = '';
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

function makeFakeSpreadsheet(id, name, initialSheets) {
  const sheets = Object.assign({}, initialSheets || {});
  return {
    sheets: sheets,
    getId() { return id; },
    getName() { return name || id; },
    getUrl() { return 'https://docs.google.com/spreadsheets/d/' + id + '/edit'; },
    getSpreadsheetTimeZone() { return 'Asia/Kolkata'; },
    getSheetByName(n) { return sheets[n] || null; },
    insertSheet(n) { const s = makeFakeSheet([], 26); sheets[n] = s; return s; },
    getSheets() { return Object.keys(sheets).map(function (k) { return sheets[k]; }); }
  };
}

function setupServer(masterRows, subRows, cfgRows, fixedDateIso) {
  const fixedMs = Date.parse((fixedDateIso || '2026-12-18') + 'T10:00:00+05:30');
  const mainSs = makeFakeSpreadsheet('test-sheet', 'CVP Test Sheet', {
    Participants: makeFakeSheet(masterRows || [['नाव', 'मोबाईल']]),
    Submissions: makeFakeSheet(subRows || [['Ts', 'Mob', 'Name', 'Date', 'LS', 'Durga', 'MM']]),
    _AppConfig: makeFakeSheet(cfgRows || [])
  });
  const sheets = mainSs.sheets;
  const spreadsheetsById = { 'test-sheet': mainSs };
  let archiveSeq = 0;
  const ss = mainSs;
  const cacheStore = {};
  const scriptProps = {};
  const emails = [];
  const triggers = [];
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
    SpreadsheetApp: {
      openByUrl() { return ss; },
      openById(id) { return spreadsheetsById[id] || ss; },
      getActiveSpreadsheet() { return ss; },
      create(name) {
        archiveSeq += 1;
        const id = 'archive-sheet-' + archiveSeq;
        const newSs = makeFakeSpreadsheet(id, name, {});
        spreadsheetsById[id] = newSs;
        return newSs;
      },
      flush() {}
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(txt) {
        return {
          _txt: txt,
          _mime: '',
          setMimeType(m) { this._mime = m; return this; },
          getContent() { return this._txt; }
        };
      }
    },
    HtmlService: {
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
      createTemplateFromFile() {
        const tpl = {
          openAdmin: false,
          bootJson: '{}',
          evaluate() {
            const out = {
              setTitle() { return out; },
              addMetaTag() { return out; },
              setXFrameOptionsMode() { return out; },
              setFaviconUrl() { return out; },
              getContent() { return tpl.bootJson; }
            };
            return out;
          }
        };
        return tpl;
      }
    },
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
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperty(k) { return Object.prototype.hasOwnProperty.call(scriptProps, k) ? scriptProps[k] : null; },
          setProperty(k, v) { scriptProps[k] = String(v); }
        };
      }
    },
    DriveApp: { getFileById() { return { getLastUpdated() { return new Date(fixedMs); } }; } },
    MailApp: { sendEmail(arg) { emails.push(arg); } },
    ScriptApp: {
      getProjectTriggers() { return triggers.filter(function (t) { return !t.deleted; }); },
      deleteTrigger(t) { t.deleted = true; },
      newTrigger(fn) {
        const rec = { fn: fn, deleted: false, days: 0, hour: -1, tz: '', getHandlerFunction() { return this.fn; } };
        const b = {
          timeBased() { return b; },
          everyDays(d) { rec.days = d; return b; },
          onMonthDay(d) { rec.monthDay = d; return b; },
          atHour(h) { rec.hour = h; return b; },
          inTimezone(tz) { rec.tz = tz; return b; },
          create() { triggers.push(rec); return rec; }
        };
        return b;
      }
    },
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
    CODE + '\n;globalThis.__api = { doGet, doPost, setupSheets, lookupParticipant, submitPracticeEntry, submitFamilyEntries, getProgressData, verifyAdminPin, adminAddParticipant, adminSaveSettings, adminSaveScheduledAnnouncements, adminSearchSubmissions, adminBulkAddParticipants, adminSearchParticipants, adminUpdateParticipant, adminDeleteParticipant, adminChangePin, adminGetAuditLog, adminGetMonthlyReport, adminGetInactiveParticipants, adminArchiveSubmissions, runScheduledArchive, adminInstallAutoArchiveTrigger, adminSendTestDigest, adminInstallNightlyTrigger, getSankalpPace_, readEffectiveAnnouncement_, ADMIN_PIN };',
    sandbox
  );
  return { api: sandbox.__api, sheets: sheets, cacheStore: cacheStore, spreadsheetsById: spreadsheetsById, scriptProps: scriptProps, emails: emails, triggers: triggers };
}

function setupClient(serverApi, todayIso, initialOnline, openAdminOnBoot) {
  const scriptMatch = HTML.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'Index.html should have a script block');
  const clientScript = scriptMatch[1]
    .replace(/String\(<\?=\s*openAdmin[\s\S]*?\?>\)\s*===\s*'true'/, openAdminOnBoot ? 'true' : 'false')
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
      title: '',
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
      click() {},
      removeAttribute() {},
      setAttribute() {},
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const walk = function (node) {
          const kids = node._children || [];
          for (let i = 0; i < kids.length; i++) {
            const ch = kids[i];
            if (sel === '.habit-cell' && ch.classList.contains('habit-cell')) out.push(ch);
            else if (sel === '.habit-cell.done' && ch.classList.contains('habit-cell') && ch.classList.contains('done')) out.push(ch);
            else if (sel === '.habit-cell.today' && ch.classList.contains('habit-cell') && ch.classList.contains('today')) out.push(ch);
            else if (sel === '.habit-legend' && ch.classList.contains('habit-legend')) out.push(ch);
            else if (sel === '.rank-pill' && ch.classList.contains('rank-pill')) out.push(ch);
            else if (sel === '.mini-btn' && ch.classList.contains('mini-btn')) out.push(ch);
            else if (sel === '.mini-btn-danger' && ch.classList.contains('mini-btn-danger')) out.push(ch);
            else if (sel === '.batch-row' && ch.classList.contains('batch-row')) out.push(ch);
            else if (sel === '.batch-include' && ch.classList.contains('batch-include')) out.push(ch);
            else if (sel === '.batch-ls' && ch.classList.contains('batch-ls')) out.push(ch);
            else if (sel === '.batch-durga' && ch.classList.contains('batch-durga')) out.push(ch);
            else if (sel === '.batch-mm' && ch.classList.contains('batch-mm')) out.push(ch);
            else if (sel === '.admin-sched-row' && ch.classList.contains('admin-sched-row')) out.push(ch);
            else if (sel === '.milestone-badge' && ch.classList.contains('milestone-badge')) out.push(ch);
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
  byId['offline-queue-box'].classList.add('hidden');
  byId['repeat-last-btn'].classList.add('hidden');
  byId['admin-modal'].classList.add('hidden');
  byId['mm-yes'].tagName = 'INPUT'; byId['mm-yes'].type = 'radio'; byId['mm-yes'].name = 'mahamantra'; byId['mm-yes'].value = 'Yes';
  byId['mm-no'].tagName = 'INPUT'; byId['mm-no'].type = 'radio'; byId['mm-no'].name = 'mahamantra'; byId['mm-no'].value = 'No';
  const bannerMatch = HTML.match(/<div id="public-banner-wrap"[^>]*>([\s\S]*?)<\/div>/);
  if (bannerMatch && byId['public-banner-wrap']) byId['public-banner-wrap']._innerHTML = bannerMatch[1];

  const lsStore = {};
  const net = { onLine: initialOnline !== false };
  const winListeners = {};
  const openedUrls = [];
  const doc = {
    getElementById(id) { return byId[id] || (byId[id] = makeEl('div', id)); },
    createElement(t) {
      const el = makeEl(t);
      if (String(t).toLowerCase() === 'canvas') {
        const calls = [];
        const ctx = {
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '',
          fillRect() { calls.push('fillRect'); },
          strokeRect() { calls.push('strokeRect'); },
          fillText(txt) { calls.push('fillText:' + txt); },
          measureText(txt) { return { width: String(txt || '').length * 10 }; }
        };
        el._drawCalls = calls;
        el.getContext = function (kind) { return kind === '2d' ? ctx : null; };
        el.toBlob = function (cb) { cb(new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: 'image/png' })); };
      }
      return el;
    },
    createElementNS(ns, t) { return makeEl(t); },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      if (sel === 'input[name="mahamantra"]') return [byId['mm-yes'], byId['mm-no']];
      if (sel === 'input[name="mahamantra"]:checked') return [byId['mm-yes'], byId['mm-no']].filter(function (r) { return r.checked; });
      if (sel === '.radio-option' || sel === '.admin-tab') return [];
      return [];
    },
    body: makeEl('body'),
    documentElement: { lang: 'mr' },
    title: ''
  };

  const runner = function () {
    let ok = function () {};
    const chain = {
      withSuccessHandler(fn) { ok = fn; return chain; },
      withFailureHandler() { return chain; },
      lookupParticipant(m) { ok(serverApi.lookupParticipant(m)); },
      submitPracticeEntry(p) { ok(serverApi.submitPracticeEntry(p)); },
      submitFamilyEntries(p) { ok(serverApi.submitFamilyEntries(p)); },
      getProgressData(p) { ok(serverApi.getProgressData(p)); },
      verifyAdminPin(p) { ok(serverApi.verifyAdminPin(p)); },
      adminSaveSettings(s, p, a) { ok(serverApi.adminSaveSettings(s, p, a)); },
      adminSaveScheduledAnnouncements(i, p, a) { ok(serverApi.adminSaveScheduledAnnouncements(i, p, a)); },
      adminBulkAddParticipants(t, p, a) { ok(serverApi.adminBulkAddParticipants(t, p, a)); },
      adminSearchParticipants(q, p) { ok(serverApi.adminSearchParticipants(q, p)); },
      adminUpdateParticipant(r, on, om, nn, nm, s, p, a) { ok(serverApi.adminUpdateParticipant(r, on, om, nn, nm, s, p, a)); },
      adminDeleteParticipant(r, on, om, p, a) { ok(serverApi.adminDeleteParticipant(r, on, om, p, a)); },
      adminGetInactiveParticipants(d, p) { ok(serverApi.adminGetInactiveParticipants(d, p)); },
      adminSearchSubmissions(q, d, p, o) { ok(serverApi.adminSearchSubmissions(q, d, p, o)); },
      adminGetMonthlyReport(y, p) { ok(serverApi.adminGetMonthlyReport(y, p)); },
      adminChangePin(c, n, a) { ok(serverApi.adminChangePin(c, n, a)); },
      adminGetAuditLog(l, p) { ok(serverApi.adminGetAuditLog(l, p)); },
      adminInstallNightlyTrigger(p, a) { ok(serverApi.adminInstallNightlyTrigger(p, a)); },
      adminSendTestDigest(p, a) { ok(serverApi.adminSendTestDigest(p, a)); },
      adminArchiveSubmissions(c, p, a) { ok(serverApi.adminArchiveSubmissions(c, p, a)); },
      adminInstallAutoArchiveTrigger(e, d, p, a) { ok(serverApi.adminInstallAutoArchiveTrigger(e, d, p, a)); }
    };
    return chain;
  };

  const downloads = [];
  const win = {
    document: doc,
    Blob: Blob,
    URL: {
      createObjectURL(blob) { downloads.push({ blob: blob, url: 'blob:test-' + downloads.length }); return 'blob:test-' + (downloads.length - 1); },
      revokeObjectURL() {}
    },
    TextEncoder: TextEncoder,
    TextDecoder: TextDecoder,
    DecompressionStream: DecompressionStream,
    Response: Response,
    FileReader: function () {
      const self = this;
      this.readAsText = function (file) {
        Promise.resolve(file.text()).then(function (txt) {
          if (self.onload) self.onload({ target: { result: txt } });
        });
      };
      this.readAsArrayBuffer = function (file) {
        Promise.resolve(file.arrayBuffer()).then(function (buf) {
          if (self.onload) self.onload({ target: { result: buf } });
        });
      };
    },
    localStorage: {
      getItem(k) { return Object.prototype.hasOwnProperty.call(lsStore, k) ? lsStore[k] : null; },
      setItem(k, v) { lsStore[k] = String(v); },
      removeItem(k) { delete lsStore[k]; }
    },
    navigator: net,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    google: { script: { get run() { return runner(); } } },
    CVP_API_URL: initialOnline && initialOnline.apiUrl ? initialOnline.apiUrl : '',
    fetch: initialOnline && initialOnline.fetch ? initialOnline.fetch : undefined,
    addEventListener(ev, fn) { (winListeners[ev] = winListeners[ev] || []).push(fn); },
    removeEventListener() {},
    dispatchWin(ev) { (winListeners[ev] || []).forEach(function (fn) { fn(); }); },
    open(u) { openedUrls.push(u); },
    print() {},
    confirm() { return true; }
  };
  win.window = win;
  vm.runInNewContext(clientScript, win);
  return { byId: byId, lsStore: lsStore, net: net, win: win, downloads: downloads, openedUrls: openedUrls };
}

const M_HDR = ['नाव', 'मोबाईल'];
const S_HDR = ['Ts', 'Mob', 'Name', 'Date', 'LS', 'Durga', 'MM'];
const TODAY = '2026-12-18';

let passed = 0;
const pendingAsync = [];
function test(name, fn) {
  const res = fn();
  if (res && typeof res.then === 'function') {
    pendingAsync.push(
      res.then(function () {
        passed += 1;
        console.log('ok - ' + name);
      })
    );
  } else {
    passed += 1;
    console.log('ok - ' + name);
  }
}

test('Phase 4.1 & 4.2: bestStreak, recent30Dates, 30-day habit calendar, and repeat-last-counts button', function () {
  const { api } = setupServer(
    [M_HDR, ['सीता', '9876543210']],
    [
      S_HDR,
      // 4-day run earlier this month (bestStreak = 4)
      ['2026-12-01 09:00:00', '9876543210', 'सीता', '2026-12-01', 1, 1, 'Yes'],
      ['2026-12-02 09:00:00', '9876543210', 'सीता', '2026-12-02', 1, 1, 'Yes'],
      ['2026-12-03 09:00:00', '9876543210', 'सीता', '2026-12-03', 1, 1, 'Yes'],
      ['2026-12-04 09:00:00', '9876543210', 'सीता', '2026-12-04', 1, 1, 'Yes'],
      // Gap, then 1-day entry yesterday (currentStreak = 1)
      ['2026-12-17 09:00:00', '9876543210', 'सीता', '2026-12-17', 7, 3, 'No'],
      // Older than 30 days (excluded from recent30Dates)
      ['2026-11-01 09:00:00', '9876543210', 'सीता', '2026-11-01', 1, 1, 'Yes']
    ],
    [],
    TODAY
  );

  const lookup = api.lookupParticipant('9876543210');
  const hist = lookup.historyBySadhak['सीता'];
  assert.strictEqual(hist.currentStreak, 1);
  assert.strictEqual(hist.bestStreak, 4);
  assert.strictEqual(hist.recent30Dates.length, 5);
  assert.strictEqual(hist.recent30Dates.indexOf('2026-11-01'), -1);

  const { byId } = setupClient(api, TODAY, true);
  byId['mobile-input'].value = '9876543210';
  byId['mobile-form'].dispatch('submit');

  // Repeat-last button visible and fills yesterday's counts
  assert.strictEqual(byId['repeat-last-btn'].classList.contains('hidden'), false);
  assert.ok(byId['repeat-last-btn'].textContent.indexOf('17/12/2026') !== -1);
  byId['repeat-last-btn'].dispatch('click');
  assert.strictEqual(byId['ls-count'].value, '7');
  assert.strictEqual(byId['durga-count'].value, '3');
  assert.strictEqual(byId['mm-no'].checked, true);

  // 30-day habit grid renders 30 cells, 5 marked done, 1 marked today
  const allCells = byId['history-content'].querySelectorAll('.habit-cell');
  const doneCells = byId['history-content'].querySelectorAll('.habit-cell.done');
  const todayCells = byId['history-content'].querySelectorAll('.habit-cell.today');
  assert.strictEqual(allCells.length, 30);
  assert.strictEqual(doneCells.length, 5);
  assert.strictEqual(todayCells.length, 1);
});

test('Phase 4.3: offline submission queues to localStorage and flushes cleanly when back online', function () {
  const { api, sheets } = setupServer(
    [M_HDR, ['सीता', '9876543210']],
    [S_HDR],
    [],
    TODAY
  );
  const { byId, lsStore, net, win } = setupClient(api, TODAY, true);
  byId['mobile-input'].value = '9876543210';
  byId['mobile-form'].dispatch('submit');

  // Go offline before submitting
  net.onLine = false;
  byId['ls-count'].value = '5';
  byId['durga-count'].value = '2';
  byId['mm-yes'].checked = true;
  byId['entry-form'].dispatch('submit');

  assert.strictEqual(sheets.Submissions.data.length, 1);
  const queued = JSON.parse(lsStore.cvp_pending_queue);
  assert.strictEqual(queued.length, 1);
  assert.strictEqual(queued[0].lsCount, 5);
  assert.strictEqual(byId['offline-queue-box'].classList.contains('hidden'), false);

  // Come back online -> online event flushes queue to server
  net.onLine = true;
  win.dispatchWin('online');

  assert.strictEqual(sheets.Submissions.data.length, 2);
  assert.strictEqual(sheets.Submissions.data[1][4], 5);
  assert.strictEqual(lsStore.cvp_pending_queue, undefined);
  assert.strictEqual(byId['offline-queue-box'].classList.contains('hidden'), true);
});

test('Phase 6.1: ScriptProperties Admin PIN override, lockout, and full _AdminLog audit trail', function () {
  const { api, sheets, scriptProps } = setupServer([M_HDR], [S_HDR], [], TODAY);
  const initCheck = api.verifyAdminPin('444505');
  assert.strictEqual(initCheck.success, true);
  assert.strictEqual(initCheck.pinSource, 'default_constant');

  assert.strictEqual(api.adminChangePin('444505', '123', 'अनिल').success, false);
  const changed = api.adminChangePin('444505', '778899', 'अनिल');
  assert.strictEqual(changed.success, true, changed.message);
  assert.strictEqual(scriptProps.CVP_ADMIN_PIN, '778899');

  // Old PIN rejected, new PIN accepted
  assert.strictEqual(api.verifyAdminPin('444505').success, false);
  const newCheck = api.verifyAdminPin('778899');
  assert.strictEqual(newCheck.success, true);
  assert.strictEqual(newCheck.pinSource, 'script_property');

  // Participant add & settings log to _AdminLog, and PIN value never appears in log
  api.adminAddParticipant('सौरभ', '9876500099', '778899', 'अनिल');
  api.adminSaveSettings({ announcementText: 'सूचना', lsTarget: 100, durgaTarget: 100, backdateLimitDays: 10, coordinatorEmail: '' }, '778899', 'अनिल');

  const logRes = api.adminGetAuditLog(20, '778899');
  assert.strictEqual(logRes.success, true);
  const actions = logRes.rows.map(function (r) { return r.action; });
  assert.ok(actions.indexOf('Changed PIN') !== -1);
  assert.ok(actions.indexOf('Added Participant') !== -1);
  assert.ok(actions.indexOf('Updated Settings') !== -1);
  assert.strictEqual(JSON.stringify(sheets._AdminLog.data).indexOf('778899'), -1);
});

test('Phase 6.2: bulk participant import, directory search, rename with submission sync, and delete', function () {
  const { api, sheets } = setupServer(
    [M_HDR, ['जुना राम', '9876543210']],
    [S_HDR, ['2026-12-18 09:00:00', '9876543210', 'जुना राम', TODAY, 4, 2, 'Yes']],
    [],
    TODAY
  );
  const PIN = api.ADMIN_PIN;

  const bulk = api.adminBulkAddParticipants(
    'Name, Mobile\nसीता, 9876500001\nलक्ष्मण\t9876500001\nजुना राम | 9876543210\nअवैध ओळ',
    PIN,
    'अनिल'
  );
  assert.strictEqual(bulk.success, true, bulk.message);
  assert.strictEqual(bulk.added, 2);
  assert.strictEqual(bulk.skippedDuplicate, 1);
  assert.strictEqual(bulk.invalidCount, 1);

  const searchMob = api.adminSearchParticipants('9876500', PIN);
  assert.strictEqual(searchMob.rows.length, 2);

  // Stale row check rejects mismatched name
  const staleUpd = api.adminUpdateParticipant(2, 'चुकीचे नाव', '9876543210', 'नवा राम', '9876543210', true, PIN, 'अनिल');
  assert.strictEqual(staleUpd.success, false);

  // Valid update renames participant and syncs Submissions
  const okUpd = api.adminUpdateParticipant(2, 'जुना राम', '9876543210', 'नवा राम', '9876543219', true, PIN, 'अनिल');
  assert.strictEqual(okUpd.success, true, okUpd.message);
  assert.strictEqual(okUpd.syncedCount, 1);
  assert.strictEqual(sheets.Participants.data[1][0], 'नवा राम');
  assert.strictEqual(sheets.Participants.data[1][1], '9876543219');
  assert.strictEqual(sheets.Submissions.data[1][1], '9876543219');
  assert.strictEqual(sheets.Submissions.data[1][2], 'नवा राम');

  const delRes = api.adminDeleteParticipant(3, 'सीता', '9876500001', PIN, 'अनिल');
  assert.strictEqual(delRes.success, true, delRes.message);
  assert.strictEqual(sheets.Participants.data.length, 3);
});

test('Phase 6.3 & 6.4: digest test, trigger install, date-range search, and pagination', function () {
  const subRows = [S_HDR];
  for (let i = 1; i <= 65; i++) {
    const day = String(((i - 1) % 18) + 1).padStart(2, '0');
    subRows.push(['2026-12-' + day + ' 09:00:00', '9876543210', 'साधक_' + i, '2026-12-' + day, 1, 1, 'Yes']);
  }
  const { api, emails, triggers } = setupServer([M_HDR], subRows, [], TODAY);
  const PIN = api.ADMIN_PIN;

  // Empty email rejected on manual test digest
  const noMail = api.adminSendTestDigest(PIN, 'अनिल');
  assert.strictEqual(noMail.success, false);

  // Set email and send test digest + install nightly trigger
  api.adminSaveSettings({ announcementText: '', lsTarget: 100, durgaTarget: 100, backdateLimitDays: 15, coordinatorEmail: 'coord@example.org' }, PIN, 'अनिल');
  const sent = api.adminSendTestDigest(PIN, 'अनिल');
  assert.strictEqual(sent.success, true, sent.message);
  assert.strictEqual(emails.length, 1);

  const trig = api.adminInstallNightlyTrigger(PIN, 'अनिल');
  assert.strictEqual(trig.success, true, trig.message);
  assert.strictEqual(trig.triggerStatus.installed, true);
  assert.strictEqual(trig.triggerStatus.count, 1);
  assert.strictEqual(triggers[0].hour, 22);
  assert.strictEqual(triggers[0].tz, 'Asia/Kolkata');

  // Legacy 3-arg search still works, and 4-arg paginated range works beyond 50 rows
  const legacyAll = api.adminSearchSubmissions('', '', PIN);
  assert.strictEqual(legacyAll.rows.length, 65);

  const page1 = api.adminSearchSubmissions('', '', PIN, { fromDate: '2026-12-01', toDate: '2026-12-18', page: 1, pageSize: 50 });
  const page2 = api.adminSearchSubmissions('', '', PIN, { fromDate: '2026-12-01', toDate: '2026-12-18', page: 2, pageSize: 50 });
  assert.strictEqual(page1.totalMatches, 65);
  assert.strictEqual(page1.totalPages, 2);
  assert.strictEqual(page1.rows.length, 50);
  assert.strictEqual(page2.rows.length, 15);

  // Narrow date range filter
  const narrow = api.adminSearchSubmissions('', '', PIN, { fromDate: '2026-12-18', toDate: '2026-12-18', page: 1, pageSize: 50 });
  assert.ok(narrow.rows.length > 0 && narrow.rows.every(function (r) { return r.entryDate === '2026-12-18'; }));
});

test('Phase 6 UI: Admin Console bulk import, directory search/edit, PIN change, pagination, digest/trigger, and audit log handlers', function () {
  const subRows = [S_HDR];
  for (let i = 1; i <= 60; i++) {
    subRows.push(['2026-12-18 09:00:00', '9876543210', 'साधक_' + i, TODAY, 1, 1, 'Yes']);
  }
  const { api } = setupServer(
    [M_HDR, ['जुना राम', '9876543210']],
    subRows,
    [['COORDINATOR_EMAIL', 'coord@example.org']],
    TODAY
  );
  const { byId } = setupClient(api, TODAY, true);

  // Unlock admin modal
  byId['admin-pin-input'].value = '444505';
  byId['admin-actor-input'].value = 'अनिल';
  byId['admin-pin-form'].dispatch('submit');
  assert.strictEqual(byId['admin-upload-panel'].classList.contains('hidden'), false);

  // Bulk import
  byId['admin-bulk-text'].value = 'गीता, 9876500002\nमोहन, 9876500003';
  byId['admin-bulk-btn'].dispatch('click');
  assert.strictEqual(byId['admin-alert'].classList.contains('alert-success'), true);

  // Directory search & edit first row
  byId['admin-part-query'].value = 'जुना';
  byId['admin-part-search-form'].dispatch('submit');
  const partBtns = byId['admin-part-results'].querySelectorAll('.mini-btn');
  assert.ok(partBtns.length >= 2);
  partBtns[0].dispatch('click'); // opens edit panel for row 2
  byId['admin-part-edit-name'].value = 'नवा राम';
  byId['admin-part-edit-sync'].checked = true;
  byId['admin-part-edit-save'].dispatch('click');
  assert.strictEqual(byId['admin-alert'].classList.contains('alert-success'), true);

  // Trigger & test digest
  byId['admin-trigger-install-btn'].dispatch('click');
  assert.ok(byId['admin-trigger-status'].classList.contains('on'));
  byId['admin-digest-test-btn'].dispatch('click');
  assert.strictEqual(byId['admin-alert'].classList.contains('alert-success'), true);

  // Change PIN from UI
  byId['admin-cur-pin'].value = '444505';
  byId['admin-new-pin'].value = '998877';
  byId['admin-confirm-pin'].value = '998877';
  byId['admin-pin-change-form'].dispatch('submit');
  assert.strictEqual(byId['admin-alert'].classList.contains('alert-success'), true);

  // Paginated submission search using updated state.adminPin
  byId['admin-search-date'].value = '2026-12-01';
  byId['admin-search-to-date'].value = '2026-12-18';
  byId['admin-search-form'].dispatch('submit');
  const pagerButtons = byId['admin-results'].querySelectorAll('.mini-btn');
  // Next button is the last .mini-btn inside adminResults
  assert.ok(pagerButtons.length > 0);
  pagerButtons[pagerButtons.length - 1].dispatch('click');
  assert.ok(byId['admin-results']._children.length >= 1);

  // Audit log viewer
  byId['admin-audit-btn'].dispatch('click');
  assert.ok(byId['admin-audit-results']._children.length >= 1);
});

test('Admin Console renders as a full-screen English page via 3-tap or ?admin=1 and returns via Back button', function () {
  assert.ok(HTML.includes('<div id="public-shell" class="container">'), 'Public Sadhak shell should have id="public-shell"');
  assert.ok(HTML.includes('<div id="admin-modal" class="admin-page hidden"'), 'Admin view must use .admin-page instead of .modal-backdrop');
  assert.ok(!/<div id="admin-modal"[^>]*modal-backdrop/.test(HTML), 'Admin view must not use modal-backdrop popup class');
  assert.ok(HTML.includes('Back to Sadhak App'), 'Admin header must have Back to Sadhak App button');
  assert.ok(HTML.includes('Unlock Admin Console'), 'Admin PIN screen must be in English');
  assert.ok(HTML.includes('>Submissions &amp; Logs</button>'), 'Admin tab label must be in English');
  assert.ok(HTML.includes('नोंद जतन करा'), 'Public Sadhak UI must remain in Marathi');

  const { api } = setupServer([M_HDR], [S_HDR], [], TODAY);

  // 1. Default load shows public Sadhak shell and hides Admin page
  const c1 = setupClient(api, TODAY, true, false);
  assert.strictEqual(c1.byId['public-shell'].classList.contains('hidden'), false);
  assert.strictEqual(c1.byId['admin-modal'].classList.contains('hidden'), true);

  // 2. 3-tap secret footer trigger opens Admin full-page and hides public shell
  c1.byId['secret-admin-trigger'].dispatch('click');
  c1.byId['secret-admin-trigger'].dispatch('click');
  c1.byId['secret-admin-trigger'].dispatch('click');
  assert.strictEqual(c1.byId['public-shell'].classList.contains('hidden'), true);
  assert.strictEqual(c1.byId['admin-modal'].classList.contains('hidden'), false);
  assert.strictEqual(c1.win.document.documentElement.lang, 'en');

  // 3. Clicking the Admin page container itself does not dismiss it (no modal backdrop close)
  c1.byId['admin-modal'].dispatch('click');
  assert.strictEqual(c1.byId['admin-modal'].classList.contains('hidden'), false);

  // 4. Empty PIN validation shows English alert, valid PIN populates English status labels
  c1.byId['admin-pin-form'].dispatch('submit');
  assert.strictEqual(c1.byId['admin-alert'].textContent, 'Please enter the Admin PIN.');
  c1.byId['admin-pin-input'].value = '444505';
  c1.byId['admin-pin-form'].dispatch('submit');
  assert.ok(c1.byId['admin-trigger-status'].textContent.indexOf('Trigger Status:') === 0);
  assert.ok(c1.byId['admin-pin-source-note'].textContent.indexOf('Default Admin PIN') !== -1);

  // 5. Clicking Back button restores public shell and resets language/auth
  c1.byId['close-admin-btn'].dispatch('click');
  assert.strictEqual(c1.byId['admin-modal'].classList.contains('hidden'), true);
  assert.strictEqual(c1.byId['public-shell'].classList.contains('hidden'), false);
  assert.strictEqual(c1.win.document.documentElement.lang, 'mr');

  // 6. ?admin=1 boot opens Admin full-page automatically
  const c2 = setupClient(api, TODAY, true, true);
  assert.strictEqual(c2.byId['public-shell'].classList.contains('hidden'), true);
  assert.strictEqual(c2.byId['admin-modal'].classList.contains('hidden'), false);
});

test('Option 1: setupSheets trims trailing columns, lookupParticipant does single-pass read, and large progress cache chunks > 95KB', function () {
  const manySubRows = [S_HDR];
  for (let i = 1; i <= 750; i++) {
    const mob = String(9800000000 + i);
    manySubRows.push([TODAY + ' 09:00:00', mob, 'दीर्घ_नाव_साधक_' + String(i).padStart(4, '0') + '_चतुर्मास', TODAY, 2, 1, 'Yes']);
  }
  const { api, sheets, cacheStore } = setupServer(
    [M_HDR, ['दीर्घ_नाव_साधक_0001_चतुर्मास', '9800000001']],
    [],
    [],
    TODAY
  );
  // Simulate brand-new empty tabs (lastRow = 0, default 26 cols) trimmed during setupSheets
  sheets.Participants = makeFakeSheet([], 26);
  sheets.Submissions = makeFakeSheet([], 26);
  api.setupSheets();
  assert.strictEqual(sheets.Participants.getMaxColumns(), 2);
  assert.strictEqual(sheets.Submissions.getMaxColumns(), 7);
  assert.strictEqual(sheets._AdminLog.getMaxColumns(), 4);
  assert.strictEqual(sheets._HistoryRollup.getMaxColumns(), 9);

  // Restore populated rows and measure single-pass lookup read count
  sheets.Participants = makeFakeSheet([M_HDR, ['दीर्घ_नाव_साधक_0001_चतुर्मास', '9800000001']], 2);
  sheets.Submissions = makeFakeSheet(manySubRows, 7);
  sheets.Submissions.resetRangeReadCount();
  const lookup = api.lookupParticipant('9800000001');
  assert.strictEqual(lookup.success, true);
  assert.strictEqual(sheets.Submissions.getRangeReadCount(), 1, 'lookupParticipant should read Submissions in one single pass');

  // Verify large getProgressData payload (> 95KB) chunks cleanly across CacheService keys
  const prog1 = api.getProgressData('all');
  assert.strictEqual(prog1.success, true);
  assert.strictEqual(prog1.items.length, 750);
  const metaRaw = cacheStore.cvp_progress_v3_all_meta;
  assert.ok(metaRaw, 'Large progress payload should write chunk metadata');
  const meta = JSON.parse(metaRaw);
  assert.ok(meta.count >= 2, 'Expected multiple cache chunks, got ' + meta.count);

  // Mutate active sheet directly without invalidating stamp -> cached chunked hit serves all 750 items
  sheets.Submissions.resetRangeReadCount();
  const prog2 = api.getProgressData('all');
  assert.strictEqual(prog2.items.length, 750);
  assert.strictEqual(sheets.Submissions.getRangeReadCount(), 0, 'Chunked cache hit should not scan Submissions');
});

test('Option 2: archiving moves old rows to archive Spreadsheet, bridges streaks across _HistoryRollup, preserves reports, and wires Admin UI', function () {
  const { api, sheets, spreadsheetsById } = setupServer(
    [M_HDR, ['सीता', '9876543210'], ['राम', '9876500002']],
    [
      S_HDR,
      // 3 contiguous days in Dec 2025 ending 2025-12-31
      ['2025-12-29 09:00:00', '9876543210', 'सीता', '2025-12-29', 2, 1, 'Yes'],
      ['2025-12-30 09:00:00', '9876543210', 'सीता', '2025-12-30', 2, 1, 'Yes'],
      ['2025-12-31 09:00:00', '9876543210', 'सीता', '2025-12-31', 2, 1, 'Yes'],
      // Bridged into Jan 2026 (forms 5-day bestStreak across cutoff boundary)
      ['2026-01-01 09:00:00', '9876543210', 'सीता', '2026-01-01', 3, 2, 'No'],
      ['2026-01-02 09:00:00', '9876543210', 'सीता', '2026-01-02', 3, 2, 'No'],
      // Older entry for राम only in 2025 (zero active entries in 2026)
      ['2025-12-10 09:00:00', '9876500002', 'राम', '2025-12-10', 5, 4, 'Yes'],
      // Active recent entries ending TODAY
      ['2026-12-17 09:00:00', '9876543210', 'सीता', '2026-12-17', 4, 1, 'Yes'],
      ['2026-12-18 09:00:00', '9876543210', 'सीता', '2026-12-18', 4, 1, 'Yes']
    ],
    [['BACKDATE_LIMIT_DAYS', '0']],
    TODAY
  );
  const PIN = api.ADMIN_PIN;

  // Guard: future cutoff (> today) is rejected, while cutoff <= today (including mid-month) works
  const badCut = api.adminArchiveSubmissions('2026-12-19', PIN, 'Admin');
  assert.strictEqual(badCut.success, false);

  // Archive Run 1: strictly before 2026-01-01 (4 rows moved to Archive_2025, 4 remain)
  const arch1 = api.adminArchiveSubmissions('2026-01-01', PIN, 'Admin');
  assert.strictEqual(arch1.success, true, arch1.message);
  assert.strictEqual(arch1.archivedCount, 4);
  assert.strictEqual(arch1.remainingCount, 4);
  assert.ok(arch1.archiveInfo.spreadsheetUrl.indexOf('archive-sheet-1') !== -1);
  assert.strictEqual(sheets.Submissions.getLastRow(), 5); // header + 4 remaining
  const archSs = spreadsheetsById['archive-sheet-1'];
  assert.ok(archSs && archSs.sheets.Archive_2025);
  assert.strictEqual(archSs.sheets.Archive_2025.getLastRow(), 5); // header + 4 archived rows

  // Verify lookupParticipant bridges bestStreak across Dec 2025 + Jan 2026 = 5, currentStreak = 2
  const sitaLookup1 = api.lookupParticipant('9876543210');
  const sitaHist1 = sitaLookup1.historyBySadhak['सीता'];
  assert.strictEqual(sitaHist1.totalLs, 20);
  assert.strictEqual(sitaHist1.totalDurga, 9);
  assert.strictEqual(sitaHist1.totalMahamantraYes, 5);
  assert.strictEqual(sitaHist1.totalDays, 7);
  assert.strictEqual(sitaHist1.bestStreak, 5);
  assert.strictEqual(sitaHist1.currentStreak, 2);

  // Archive-only Sadhak (राम) still retains lifetime history
  const ramLookup = api.lookupParticipant('9876500002');
  assert.strictEqual(ramLookup.historyBySadhak['राम'].totalLs, 5);
  assert.strictEqual(ramLookup.historyBySadhak['राम'].totalDays, 1);

  // Archive Run 2: before 2026-12-01 (moves 2026-01-01 & 2026-01-02 into Archive_2026 & merges _HistoryRollup)
  const arch2 = api.adminArchiveSubmissions('2026-12-01', PIN, 'Admin');
  assert.strictEqual(arch2.success, true, arch2.message);
  assert.strictEqual(arch2.archivedCount, 2);
  assert.strictEqual(arch2.remainingCount, 2);
  assert.ok(archSs.sheets.Archive_2026);
  assert.strictEqual(archSs.sheets.Archive_2026.getLastRow(), 3); // header + 2 rows

  // Verify lifetime totals, Sankalp, and bridged bestStreak STILL exact after 2nd archive
  const sitaHist2 = api.lookupParticipant('9876543210').historyBySadhak['सीता'];
  assert.strictEqual(sitaHist2.totalLs, 20);
  assert.strictEqual(sitaHist2.totalDays, 7);
  assert.strictEqual(sitaHist2.bestStreak, 5);

  const progAll = api.getProgressData('all');
  assert.strictEqual(progAll.totals.lsTotal, 25); // 20 + 5
  assert.strictEqual(progAll.sankalp.lsAllTime, 25);
  const progMonth = api.getProgressData('month');
  assert.strictEqual(progMonth.totals.lsTotal, 8);
  assert.strictEqual(progMonth.sankalp.lsAllTime, 25);

  // Archived Monthly Report (2025-12) still loads from Archive_2025
  const decReport = api.adminGetMonthlyReport('2025-12', PIN);
  assert.strictEqual(decReport.success, true, decReport.message);
  assert.strictEqual(decReport.totals.lsTotal, 11);
  assert.strictEqual(decReport.totals.sadhaks, 2);

  // Submitting into an already-archived date (< 2026-12-01) is safely rejected
  const backdatedErr = api.submitPracticeEntry({
    mobile: '9876543210', name: 'सीता', entryDate: '2026-05-01', lsCount: '1', durgaCount: '1', mahamantra: 'Yes'
  });
  assert.strictEqual(backdatedErr.success, false);

  // Renaming participant with syncSubmissions=true also updates _HistoryRollup
  const updPart = api.adminUpdateParticipant(2, 'सीता', '9876543210', 'सीता देवी', '9876543210', true, PIN, 'Admin');
  assert.strictEqual(updPart.success, true, updPart.message);
  const progAfterRename = api.getProgressData('all');
  assert.ok(progAfterRename.items.some(function (it) { return it.name === 'सीता देवी' && it.lsTotal === 20; }));

  // Archive Run 3 (mid-month cutoff = TODAY = 2026-12-18): archives 2026-12-17, keeps 2026-12-18 active,
  // AND preserves December monthly report + Progress month totals + 7-day chart!
  const arch3 = api.adminArchiveSubmissions(TODAY, PIN, 'Admin');
  assert.strictEqual(arch3.success, true, arch3.message);
  assert.strictEqual(arch3.archivedCount, 1);
  assert.strictEqual(arch3.remainingCount, 1);
  const sitaHist3 = api.lookupParticipant('9876543210').historyBySadhak['सीता देवी'];
  assert.strictEqual(sitaHist3.currentStreak, 2);
  assert.strictEqual(sitaHist3.totalLs, 20);
  const progMonthMid = api.getProgressData('month');
  assert.strictEqual(progMonthMid.totals.lsTotal, 8);
  assert.strictEqual(progMonthMid.last7Days[5].ls, 4); // 2026-12-17 archived still on 7-day chart!
  assert.strictEqual(progMonthMid.last7Days[6].ls, 4); // 2026-12-18 active

  // Admin Console UI Archive status & button wiring
  const cUi = setupClient(api, TODAY, true, true);
  cUi.byId['admin-pin-input'].value = PIN;
  cUi.byId['admin-pin-form'].dispatch('submit');
  assert.ok(cUi.byId['admin-archive-status'].textContent.indexOf('Active Submissions: 1 row(s)') === 0);
  assert.ok(cUi.byId['admin-archive-status'].textContent.indexOf('Archived Before: 2026-12-18') !== -1);
  assert.strictEqual(cUi.byId['admin-archive-link-wrap'].classList.contains('hidden'), false);
  cUi.byId['admin-archive-cutoff'].value = '2026-11-01';
  cUi.byId['admin-archive-btn'].dispatch('click');
  assert.strictEqual(cUi.byId['admin-archive-alert'].classList.contains('alert-warn'), true);
});

test('Professional UI Polish (Groups 1-5): fonts, streak pill, habit legend, rank medals, admin summary strip & toast', function () {
  assert.ok(HTML.includes('Noto+Sans+Devanagari'), 'Should load Noto Sans Devanagari and Inter fonts');
  assert.ok(!/label\.field-label\s*\{[^}]*text-align:\s*justify/.test(HTML), 'Form labels should use left alignment instead of justify');

  const { api } = setupServer(
    [M_HDR, ['सीता', '9876543210'], ['राम', '9876500002'], ['गीता', '9876500003']],
    [
      S_HDR,
      ['2026-12-17 09:00:00', '9876543210', 'सीता', '2026-12-17', 5, 2, 'Yes'],
      ['2026-12-18 09:00:00', '9876543210', 'सीता', '2026-12-18', 5, 2, 'Yes'],
      ['2026-12-18 09:30:00', '9876500002', 'राम', '2026-12-18', 4, 1, 'Yes'],
      ['2026-12-18 10:00:00', '9876500003', 'गीता', '2026-12-18', 2, 1, 'No']
    ],
    [],
    TODAY
  );

  const c = setupClient(api, TODAY, true, false);
  c.byId['mobile-input'].value = '9876543210';
  c.byId['mobile-form'].dispatch('submit');

  // Greeting streak pill & habit calendar legend
  assert.strictEqual(c.byId['greeting-streak'].classList.contains('hidden'), false);
  assert.ok(c.byId['greeting-streak'].textContent.indexOf('2') !== -1);
  assert.strictEqual(c.byId['history-content'].querySelectorAll('.habit-legend').length, 1);

  // Progress dashboard top-3 medal pills
  c.byId['tab-progress-btn'].dispatch('click');
  const medals = c.byId['progress-tbody'].querySelectorAll('.rank-pill');
  assert.strictEqual(medals.length, 3);
  assert.ok(medals[0].textContent.indexOf('1') !== -1);

  // Admin top KPI summary strip + floating toast on action
  c.byId['secret-admin-trigger'].dispatch('click');
  c.byId['secret-admin-trigger'].dispatch('click');
  c.byId['secret-admin-trigger'].dispatch('click');
  c.byId['admin-pin-input'].value = api.ADMIN_PIN;
  c.byId['admin-pin-form'].dispatch('submit');
  assert.strictEqual(c.byId['admin-sum-active'].textContent, '4 row(s)');
  assert.strictEqual(c.byId['admin-sum-cutoff'].textContent, 'Not archived');
  assert.ok(c.byId['admin-sum-security'].textContent.indexOf('Default PIN') !== -1);

  c.byId['admin-trigger-install-btn'].dispatch('click');
  assert.ok(c.byId['admin-sum-security'].textContent.indexOf('10 PM IST') !== -1);
  assert.strictEqual(c.byId['app-toast'].classList.contains('show'), true);
});

test('Excel (.xlsx) & CSV bulk upload, quoted CSV, deflated sharedStrings workbook, and sample download', async function () {
  // Helper to build a compressed (DEFLATE method 8) ZIP workbook just like Excel / Google Sheets exports
  function buildDeflatedZip(entries) {
    function crc32(buf) {
      let c = 0xffffffff;
      for (let i = 0; i < buf.length; i++) {
        c ^= buf[i];
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      return (c ^ 0xffffffff) >>> 0;
    }
    const local = [];
    const cd = [];
    let off = 0;
    entries.forEach(function (e) {
      const nb = Buffer.from(e.name, 'utf8');
      const raw = Buffer.from(e.text, 'utf8');
      const comp = zlib.deflateRawSync(raw);
      const crc = crc32(raw);
      const lh = Buffer.alloc(30 + nb.length);
      lh.writeUInt32LE(0x04034b50, 0);
      lh.writeUInt16LE(20, 4);
      lh.writeUInt16LE(8, 8); // deflate
      lh.writeUInt32LE(crc, 14);
      lh.writeUInt32LE(comp.length, 18);
      lh.writeUInt32LE(raw.length, 22);
      lh.writeUInt16LE(nb.length, 26);
      nb.copy(lh, 30);

      const ch = Buffer.alloc(46 + nb.length);
      ch.writeUInt32LE(0x02014b50, 0);
      ch.writeUInt16LE(20, 4);
      ch.writeUInt16LE(20, 6);
      ch.writeUInt16LE(8, 10); // deflate
      ch.writeUInt32LE(crc, 16);
      ch.writeUInt32LE(comp.length, 20);
      ch.writeUInt32LE(raw.length, 24);
      ch.writeUInt16LE(nb.length, 28);
      ch.writeUInt32LE(off, 42);
      nb.copy(ch, 46);

      local.push(lh, comp);
      cd.push(ch);
      off += lh.length + comp.length;
    });
    const cdBuf = Buffer.concat(cd);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(cdBuf.length, 12);
    eocd.writeUInt32LE(off, 16);
    return Buffer.concat([].concat(local, [cdBuf, eocd]));
  }

  const { api, sheets } = setupServer([M_HDR], [S_HDR], [], TODAY);
  const PIN = api.ADMIN_PIN;

  // 1. Server parser handles quoted names with commas, regional semicolons, and SrNo + Name + Mobile
  const srvBulk = api.adminBulkAddParticipants(
    'Name, Mobile\n"Sabnis, Nilesh", 9876543210\nSita Sharma;9876500001\n1, Spruha Sabnis, 9876500002',
    PIN,
    'Admin'
  );
  assert.strictEqual(srvBulk.success, true, srvBulk.message);
  assert.strictEqual(srvBulk.added, 3);
  assert.strictEqual(sheets.Participants.data[1][0], 'Sabnis, Nilesh');
  assert.strictEqual(sheets.Participants.data[3][0], 'Spruha Sabnis');

  // 2. Client UI: Sample XLSX & Sample CSV downloads + re-uploading generated .xlsx
  const { byId, downloads } = setupClient(api, TODAY, true, true);
  byId['admin-pin-input'].value = PIN;
  byId['admin-pin-form'].dispatch('submit');

  byId['admin-sample-xlsx-btn'].dispatch('click');
  assert.strictEqual(downloads.length, 1);
  assert.strictEqual(downloads[0].blob.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  assert.strictEqual(byId['admin-bulk-alert'].classList.contains('alert-success'), true);

  byId['admin-sample-csv-btn'].dispatch('click');
  assert.strictEqual(downloads.length, 2);
  const csvBytes = new Uint8Array(await downloads[1].blob.arrayBuffer());
  assert.ok(csvBytes[0] === 0xef && csvBytes[1] === 0xbb && csvBytes[2] === 0xbf, 'Sample CSV should start with UTF-8 BOM bytes for Excel Devanagari compatibility');
  const csvSampleText = await downloads[1].blob.text();
  assert.ok(csvSampleText.indexOf('Participant Name,Mobile Number') !== -1);

  async function waitForUpload() {
    for (let w = 0; w < 30 && !byId['admin-bulk-text'].value && !byId['admin-bulk-alert'].textContent; w++) {
      await new Promise(function (r) { setTimeout(r, 15); });
    }
  }

  // Upload the downloaded sample_participants.xlsx back into #admin-bulk-file
  const sampleBlob = downloads[0].blob;
  byId['admin-bulk-file'].files = [{
    name: 'sample_participants.xlsx',
    type: sampleBlob.type,
    arrayBuffer() { return sampleBlob.arrayBuffer(); }
  }];
  byId['admin-bulk-file'].dispatch('change');
  await waitForUpload();
  assert.ok(byId['admin-bulk-text'].value.indexOf('Ram Kulkarni, 9876500001') !== -1, byId['admin-bulk-text'].value);
  assert.ok(byId['admin-bulk-text'].value.indexOf('Gita Deshmukh, 9876500002') !== -1);

  byId['admin-bulk-btn'].dispatch('click');
  assert.strictEqual(byId['admin-bulk-alert'].classList.contains('alert-success'), true, byId['admin-bulk-alert'].textContent);
  assert.ok(byId['admin-bulk-alert'].textContent.indexOf('3 new participant(s) added') !== -1, byId['admin-bulk-alert'].textContent);

  // 3. Real DEFLATE-compressed .xlsx with xl/sharedStrings.xml (Devanagari + rich text) & sci-notation numeric mobile
  const deflatedXlsx = buildDeflatedZip([
    {
      name: 'xl/workbook.xml',
      text: '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>'
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      text: '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet1.xml" Id="rId1"/></Relationships>'
    },
    {
      name: 'xl/sharedStrings.xml',
      text: '<sst><si><t>Sr No</t></si><si><t>Sadhak Name</t></si><si><t>Mobile</t></si><si><r><t>मीरा </t></r><r><t>जोशी</t></r><rPh><t>ignored</t></rPh></si></sst>'
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      text: '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2"><v>1</v></c><c r="B2" t="s"><v>3</v></c><c r="C2"><v>9.876500009E+9</v></c></row></sheetData></worksheet>'
    }
  ]);

  const compBlob = new Blob([deflatedXlsx], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  byId['admin-bulk-file'].files = [{
    name: 'sadhak_list.xlsx',
    type: compBlob.type,
    arrayBuffer() { return compBlob.arrayBuffer(); }
  }];
  byId['admin-bulk-file'].dispatch('change');
  await waitForUpload();
  assert.strictEqual(byId['admin-bulk-text'].value, 'मीरा जोशी, 9876500009', 'alert was: ' + byId['admin-bulk-alert'].textContent);

  byId['admin-bulk-btn'].dispatch('click');
  assert.ok(sheets.Participants.data.some(function (row) { return row[0] === 'मीरा जोशी' && row[1] === '9876500009'; }));

  // 4. Upload .csv with quoted commas and Marathi name
  const csvUploadBlob = new Blob(['\uFEFFName,Mobile\n"Deshmukh, Priya",9876500010\n'], { type: 'text/csv' });
  byId['admin-bulk-file'].files = [{
    name: 'participants.csv',
    type: 'text/csv',
    text() { return csvUploadBlob.text(); },
    arrayBuffer() { return csvUploadBlob.arrayBuffer(); }
  }];
  byId['admin-bulk-file'].dispatch('change');
  await waitForUpload();
  assert.strictEqual(byId['admin-bulk-text'].value, '"Deshmukh, Priya", 9876500010');

  // Verify Index.html never contains accidental GAS template delimiters ('<' + '?' outside the 2 valid scriptlets)
  const rawTags = HTML.match(/<\?[\s\S]*?\?>/g) || [];
  assert.strictEqual(rawTags.length, 2, 'Only the 2 intentional GAS template tags should use <' + '? ... ?' + '>: ' + JSON.stringify(rawTags));
  assert.strictEqual((HTML.match(/<\?/g) || []).length, 2, 'Must have no unclosed <' + '? delimiter');
  assert.strictEqual((HTML.match(/\?>/g) || []).length, 2, 'Must have no stray ?' + '> delimiter');

  // Verify banner is hardcoded cleanly, removed from Admin settings, and rendered inside Admin page too
  assert.ok(!HTML.includes('id="admin-panel-banner"'), 'Banner upload panel should be removed from Admin');
  assert.ok(!HTML.includes('icon.svg'), 'Favicon should use Gemini_Generated_Image.png everywhere, not icon.svg');
  assert.ok(HTML.includes('https://raw.githubusercontent.com/nileshsabnis11/CVP/refs/heads/main/Gemini_Generated_Image.png'), 'Index.html should set the PNG favicon');
  assert.ok(!HTML.includes('data-admin-tab="banner"'), 'Banner tab should be removed from Admin');
  assert.ok(HTML.includes('id="admin-banner-slot"'), 'Admin Console must render the hardcoded banner');
  const bannerClient = setupClient(api, TODAY);
  assert.ok(
    bannerClient.byId['admin-banner-slot'].innerHTML.includes('https://raw.githubusercontent.com/nileshsabnis11/CVP/refs/heads/main/chrome_OdpDuheTfr.png'),
    'Admin Console banner slot should mirror the hardcoded banner'
  );
  assert.ok(
    bannerClient.byId['admin-banner-slot'].innerHTML.includes('goldGradAdm'),
    'Admin Console banner slot must rename SVG gradient IDs to avoid hidden-container fill loss'
  );
  bannerClient.byId['secret-admin-trigger'].dispatch('click');
  bannerClient.byId['secret-admin-trigger'].dispatch('click');
  bannerClient.byId['secret-admin-trigger'].dispatch('click');
  bannerClient.byId['admin-pin-input'].value = '444505';
  bannerClient.byId['admin-pin-form'].dispatch('submit');
  assert.strictEqual(bannerClient.byId['admin-panel-add'].classList.contains('hidden'), false, 'Participants tab should open by default');

  // 5. Legacy .xls binary is cleanly rejected with helpful message
  const xlsBlob = new Blob([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0])]);
  byId['admin-bulk-file'].files = [{
    name: 'old.xls',
    type: 'application/vnd.ms-excel',
    arrayBuffer() { return xlsBlob.arrayBuffer(); }
  }];
  byId['admin-bulk-file'].dispatch('change');
  await new Promise(function (r) { setTimeout(r, 20); });
  assert.strictEqual(byId['admin-bulk-alert'].classList.contains('alert-error'), true);
});

test('Upgrade 1 & 2: clasp config, PWA build output, doGet ?api=boot, doPost RPC allowlist, and CORS-safe fetch transport', async function () {
  const ROOT = path.join(__dirname, '..');
  const { buildPwa } = require(path.join(ROOT, 'scripts', 'build-pwa.js'));
  const builtPath = buildPwa();
  assert.ok(fs.existsSync(builtPath), 'docs/index.html should be generated');
  ['appsscript.json', '.claspignore', 'package.json', 'scripts/deploy-gas.ps1', 'docs/manifest.json', 'docs/sw.js', 'docs/config.js'].forEach(function (rel) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), 'Expected file: ' + rel);
  });
  assert.ok(
    fs.existsSync(path.join(ROOT, '.clasp.json.example')) || fs.existsSync(path.join(ROOT, '.clasp.json')),
    'Expected .clasp.json.example or .clasp.json'
  );
  const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'appsscript.json'), 'utf8'));
  assert.strictEqual(appJson.timeZone, 'Asia/Kolkata');
  assert.strictEqual(appJson.webapp.access, 'ANYONE_ANONYMOUS');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'manifest.json'), 'utf8'));
  assert.strictEqual(manifest.display, 'standalone');

  const pwaHtml = fs.readFileSync(builtPath, 'utf8');
  assert.strictEqual((pwaHtml.match(/<\?/g) || []).length, 0, 'PWA HTML must have 0 GAS open tags');
  assert.strictEqual((pwaHtml.match(/\?>/g) || []).length, 0, 'PWA HTML must have 0 GAS close tags');
  assert.ok(pwaHtml.includes('<script src="./config.js"></script>'));
  assert.ok(pwaHtml.includes("navigator.serviceWorker.register('./sw.js')"));
  const inlineScripts = Array.from(pwaHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)).map(function (m) { return m[1]; });
  assert.strictEqual(inlineScripts.length, 2, 'PWA HTML should have main script and SW registration script');
  inlineScripts.forEach(function (src, idx) {
    new vm.Script(src, { filename: 'docs/index.html#script-' + idx });
  });

  const { api } = setupServer(
    [M_HDR, ['सीता', '9876543210'], ['राम', '9876543210']],
    [S_HDR, ['2026-12-17 09:00:00', '9876543210', 'सीता', '2026-12-17', 2, 1, 'Yes']],
    [['LS_SANKALP_TARGET', '100'], ['ANNOUNCEMENT_TEXT', 'सामान्य सूचना']]
  );

  // ?api=boot returns JSON boot config
  const bootResp = JSON.parse(api.doGet({ parameter: { api: 'boot' } }).getContent());
  assert.strictEqual(bootResp.success, true);
  assert.strictEqual(bootResp.boot.todayIso, TODAY);
  assert.strictEqual(bootResp.boot.lsTarget, 100);
  assert.strictEqual(bootResp.boot.announcementText, 'सामान्य सूचना');

  // doPost allows public/admin RPCs but strictly blocks internal helpers or non-RPC functions
  const blockedSetup = JSON.parse(api.doPost({ postData: { contents: JSON.stringify({ fn: 'setupSheets', args: [] }) } }).getContent());
  assert.strictEqual(blockedSetup.success, false);
  const blockedPriv = JSON.parse(api.doPost({ postData: { contents: JSON.stringify({ fn: 'getSankalpPace_', args: [] }) } }).getContent());
  assert.strictEqual(blockedPriv.success, false);

  const postLookup = JSON.parse(api.doPost({ postData: { contents: JSON.stringify({ fn: 'lookupParticipant', args: ['9876543210'] }) } }).getContent());
  assert.strictEqual(postLookup.success, true);
  assert.strictEqual(postLookup.result.participants.length, 2);

  // Client fetch transport mode against mock CVP_API_URL
  const fetchCalls = [];
  const pwaClient = setupClient(api, TODAY, {
    onLine: true,
    apiUrl: 'https://script.google.com/macros/s/demo/exec',
    fetch(url, init) {
      fetchCalls.push({ url: url, method: (init && init.method) || 'GET', headers: (init && init.headers) || {} });
      if (!init || init.method === 'GET') {
        const txt = api.doGet({ parameter: { api: 'boot' } }).getContent();
        return Promise.resolve({ ok: true, status: 200, json() { return Promise.resolve(JSON.parse(txt)); } });
      }
      const txt = api.doPost({ postData: { contents: init.body } }).getContent();
      return Promise.resolve({ ok: true, status: 200, json() { return Promise.resolve(JSON.parse(txt)); } });
    }
  });
  await new Promise(function (r) { setTimeout(r, 30); });
  assert.ok(fetchCalls.some(function (c) { return c.url.indexOf('?api=boot') !== -1; }), 'Should auto-fetch ?api=boot on load');
  assert.strictEqual(pwaClient.byId['announcement-text'].textContent, 'सामान्य सूचना');

  pwaClient.byId['mobile-input'].value = '9876543210';
  pwaClient.byId['mobile-form'].dispatch('submit');
  await new Promise(function (r) { setTimeout(r, 30); });
  const rpcCall = fetchCalls.find(function (c) { return c.method === 'POST'; });
  assert.ok(rpcCall, 'Should send POST RPC when CVP_API_URL is set');
  assert.strictEqual(rpcCall.headers['Content-Type'], 'text/plain;charset=utf-8', 'Must use text/plain to avoid CORS preflight');
  assert.strictEqual(pwaClient.byId['step-entry'].classList.contains('hidden'), false);
  assert.ok(pwaClient.lsStore.cvp_cached_boot, 'Boot response should cache cleanly for instant repeat banner load');
});

test('Upgrade 3: Inactive Sadhak tracker, Sankalp Pace ETA, Excel exports, and Auto-Archive trigger', async function () {
  const PIN = '444505';
  const { api, sheets, triggers } = setupServer(
    [
      M_HDR,
      ['सक्रिय साधक', '9876500001'],
      ['जुन्या नोंदी साधक', '9876500002'],
      ['आर्काइव्ह साधक', '9876500003'],
      ['नवीन साधक', '9876500004']
    ],
    [
      S_HDR,
      ['2026-12-16 09:00:00', '9876500001', 'सक्रिय साधक', '2026-12-16', 14, 7, 'Yes'],
      ['2026-12-08 09:00:00', '9876500002', 'जुन्या नोंदी साधक', '2026-12-08', 5, 2, 'Yes'],
      ['2026-09-10 09:00:00', '9876500001', 'सक्रिय साधक', '2026-09-10', 3, '', 'No']
    ],
    [['LS_SANKALP_TARGET', '100'], ['DURGA_SANKALP_TARGET', '50']]
  );
  sheets._HistoryRollup = makeFakeSheet([
    ['Mob', 'Name', 'LS', 'Durga', 'MM', 'Days', 'Best', 'TailDate', 'TailStreak'],
    ['9876500003', 'आर्काइव्ह साधक', 20, 10, 5, 5, 5, '2026-11-30', 2]
  ]);

  const inact = api.adminGetInactiveParticipants(7, PIN);
  assert.strictEqual(inact.success, true);
  assert.strictEqual(inact.inactiveCount, 3);
  const byName = {};
  inact.rows.forEach(function (r) { byName[r.name] = r; });
  assert.ok(!byName['सक्रिय साधक'], 'Submitted 2 days ago, should not be inactive');
  assert.strictEqual(byName['जुन्या नोंदी साधक'].daysSince, 10);
  assert.strictEqual(byName['आर्काइव्ह साधक'].daysSince, 18);
  assert.strictEqual(byName['नवीन साधक'].daysSince, null);
  assert.strictEqual(byName['नवीन साधक'].lastDateDisplay, 'Never');

  const prog = api.getProgressData('all');
  assert.strictEqual(prog.sankalp.lsLast7, 14);
  assert.strictEqual(prog.sankalp.lsAvgPerDay, 2);
  assert.strictEqual(prog.sankalp.lsAllTime, 42);
  assert.strictEqual(prog.sankalp.lsEtaDays, Math.ceil((100 - 42) / 2));

  const archTrig = api.adminInstallAutoArchiveTrigger(true, 60, PIN, 'अनिल');
  assert.strictEqual(archTrig.success, true);
  assert.strictEqual(archTrig.autoArchiveStatus.installed, true);
  assert.strictEqual(archTrig.autoArchiveStatus.daysToKeep, 60);
  assert.ok(triggers.some(function (t) { return !t.deleted && t.fn === 'runScheduledArchive'; }));

  const autoRun = api.runScheduledArchive();
  assert.strictEqual(autoRun.success, true);
  assert.strictEqual(autoRun.archivedCount, 1);
  assert.strictEqual(autoRun.remainingCount, 2);

  const { byId, downloads, openedUrls } = setupClient(api, TODAY);
  byId['secret-admin-trigger'].dispatch('click');
  byId['secret-admin-trigger'].dispatch('click');
  byId['secret-admin-trigger'].dispatch('click');
  byId['admin-pin-input'].value = PIN;
  byId['admin-pin-form'].dispatch('submit');
  assert.strictEqual(byId['admin-auto-archive-status'].textContent.includes('Active'), true);
  assert.strictEqual(byId['admin-pace-box'].classList.contains('hidden'), false);

  byId['admin-inactive-days'].value = '7';
  byId['admin-inactive-btn'].dispatch('click');
  assert.strictEqual(byId['admin-inactive-xlsx-btn'].disabled, false);
  const waBtn = byId['admin-inactive-results'].querySelectorAll('.mini-btn')[0];
  assert.ok(waBtn);
  waBtn.dispatch('click');
  assert.ok(openedUrls[0] && openedUrls[0].indexOf('https://wa.me/91') === 0);

  byId['admin-inactive-xlsx-btn'].dispatch('click');
  byId['admin-search-xlsx-btn'].dispatch('click');
  byId['admin-report-month'].value = '2026-12';
  byId['admin-report-xlsx-btn'].dispatch('click');
  assert.strictEqual(downloads.length, 3);

  for (let i = 0; i < downloads.length; i++) {
    const u8 = new Uint8Array(await downloads[i].blob.arrayBuffer());
    assert.strictEqual(u8[0], 0x50);
    assert.strictEqual(u8[1], 0x4b);
  }
  const repTxt = Buffer.from(await downloads[2].blob.arrayBuffer()).toString('utf8');
  assert.ok(repTxt.includes('जुन्या नोंदी साधक'));
  assert.ok(repTxt.includes('TOTAL'));

  // Print Monthly Report includes header banner & Tab 4 cards stack vertically
  assert.strictEqual(/<div[^>]+class="[^"]*admin-card-grid/.test(HTML), false, 'Tab 4 cards should stack vertically');
  byId['admin-report-btn'].dispatch('click');
  assert.strictEqual(byId['monthly-report-modal'].classList.contains('hidden'), false, 'Monthly report modal should open on Print click');
  const reportKids = byId['monthly-report-area']._children;
  assert.strictEqual(reportKids[0].tagName, 'IMG');
  assert.ok(reportKids[0].classList.contains('report-banner-img'));
  assert.ok(String(reportKids[0].src || '').includes('chrome_OdpDuheTfr.png'));
  assert.ok(reportKids[1].classList.contains('report-top'));
  byId['report-tab-btn'].dispatch('click');
  assert.strictEqual(downloads.length, 4, 'Open Printable Tab should generate standalone HTML blob');
  assert.strictEqual(downloads[3].blob.type.includes('text/html'), true);
  const printTabHtml = Buffer.from(await downloads[3].blob.arrayBuffer()).toString('utf8');
  assert.ok(printTabHtml.includes('.report-banner-img'));
});

test('Upgrade 4: Scheduled Festival Announcements, Family Batch Entry, and PNG Card generation', function () {
  const PIN = '444505';
  const { api, sheets } = setupServer(
    [M_HDR, ['सीता', '9876543210'], ['राम', '9876543210'], ['गीता', '9876543210']],
    [S_HDR],
    [['ANNOUNCEMENT_TEXT', 'नियमित सूचना']]
  );

  const schedRes = api.adminSaveScheduledAnnouncements(
    [
      { startDate: '2026-12-10', endDate: '2026-12-25', text: 'पौष महोत्सव विशेष उपासना' },
      { startDate: '2026-12-18', endDate: '2026-12-18', text: 'आज एकादशी विशेष पारायण संकल्प!' }
    ],
    PIN,
    'अनिल'
  );
  assert.strictEqual(schedRes.success, true);
  assert.strictEqual(schedRes.effectiveAnnouncement, 'आज एकादशी विशेष पारायण संकल्प!');
  const bootToday = JSON.parse(api.doGet({ parameter: { api: 'boot' } }).getContent()).boot;
  assert.strictEqual(bootToday.announcementText, 'आज एकादशी विशेष पारायण संकल्प!');

  const { byId, downloads, openedUrls } = setupClient(api, TODAY);
  byId['mobile-input'].value = '9876543210';
  byId['mobile-form'].dispatch('submit');
  assert.strictEqual(byId['sadhak-selector-box'].classList.contains('hidden'), false);
  assert.strictEqual(byId['family-batch-toggle-btn'].classList.contains('hidden'), false);
  assert.strictEqual(byId['family-batch-box'].classList.contains('hidden'), true);

  byId['family-batch-toggle-btn'].dispatch('click');
  assert.strictEqual(byId['family-batch-box'].classList.contains('hidden'), false);
  const batchRows = byId['family-batch-list'].querySelectorAll('.batch-row');
  assert.strictEqual(batchRows.length, 3);
  batchRows[0].querySelector('.batch-ls').value = '2';
  batchRows[0].querySelector('.batch-durga').value = '1';
  batchRows[0].querySelector('.batch-mm').value = 'Yes';
  batchRows[1].querySelector('.batch-ls').value = '5';
  batchRows[1].querySelector('.batch-durga').value = '0';
  batchRows[1].querySelector('.batch-mm').value = 'No';
  batchRows[2].querySelector('.batch-include').checked = false;

  byId['family-batch-submit-btn'].dispatch('click');
  assert.strictEqual(byId['step-success'].classList.contains('hidden'), false);
  assert.strictEqual(byId['next-sadhak-btn'].classList.contains('hidden'), false, 'गीता is still remaining');
  assert.strictEqual(sheets.Submissions.getLastRow(), 3, 'Header + 2 family batch rows');

  const dupBatch = api.submitFamilyEntries({
    mobile: '9876543210',
    entryDate: TODAY,
    entries: [
      { name: 'गीता', lsCount: 1, durgaCount: 1, mahamantra: 'Yes' },
      { name: 'सीता', lsCount: 1, durgaCount: 0, mahamantra: 'Yes' }
    ]
  });
  assert.strictEqual(dupBatch.success, false);
  assert.strictEqual(dupBatch.duplicate, true);
  assert.strictEqual(sheets.Submissions.getLastRow(), 3, 'गीता must NOT be partially written on duplicate failure');

  byId['whatsapp-btn'].dispatch('click');
  assert.ok(openedUrls[0] && decodeURIComponent(openedUrls[0]).includes('कुटुंब'));
  byId['summary-img-btn'].dispatch('click');
  assert.strictEqual(downloads.length, 1);
  assert.strictEqual(downloads[0].blob.type, 'image/png');

  // Certificate PNG download on Milestone 108+
  api.submitPracticeEntry({ mobile: '9876543210', name: 'गीता', entryDate: TODAY, lsCount: 30, durgaCount: 30, mahamantra: 'Yes' });
  api.submitPracticeEntry({ mobile: '9876543210', name: 'गीता', entryDate: '2026-12-17', lsCount: 30, durgaCount: 30, mahamantra: 'Yes' });
  byId['tab-progress-btn'].dispatch('click');
  const certBtn = byId['progress-tbody'].querySelector('.milestone-badge');
  assert.ok(certBtn, 'Should render milestone certificate button for 120 total');
  certBtn.dispatch('click');
  assert.strictEqual(byId['cert-modal'].classList.contains('hidden'), false);
  byId['cert-img-btn'].dispatch('click');
  assert.strictEqual(downloads.length, 2);
  assert.strictEqual(downloads[1].blob.type, 'image/png');

  // Admin UI: Scheduled Festival Announcement save updates active banner live
  byId['secret-admin-trigger'].dispatch('click');
  byId['secret-admin-trigger'].dispatch('click');
  byId['secret-admin-trigger'].dispatch('click');
  byId['admin-pin-input'].value = PIN;
  byId['admin-pin-form'].dispatch('submit');
  byId['admin-sched-start'].value = TODAY;
  byId['admin-sched-end'].value = TODAY;
  byId['admin-sched-text'].value = 'आज श्री गुरुपौर्णिमा विशेष पारायण';
  byId['admin-sched-add-btn'].dispatch('click');
  assert.strictEqual(byId['announcement-text'].textContent, 'आज श्री गुरुपौर्णिमा विशेष पारायण');
  assert.ok(byId['admin-sched-list'].querySelectorAll('.admin-sched-row').length >= 2);
});

Promise.all(pendingAsync).then(function () {
  console.log('\n' + passed + ' Phase 4 & Phase 6 checks passed.');
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
