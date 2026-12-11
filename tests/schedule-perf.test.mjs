import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CODE_GS_PATH = path.join(ROOT, 'apps-script', 'Code.gs');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

function createFakeSheet(name, grid) {
  return {
    getName: () => name,
    getLastRow: () => grid.length,
    getLastColumn: () => (grid[0] ? grid[0].length : 0),
    getDataRange: () => ({
      getValues: () => grid.map((r) => r.slice()),
    }),
    getRange: (row, col, numRows = 1, numCols = 1) => ({
      getValues() {
        const out = [];
        for (let r = row; r < row + numRows; r++) {
          const rowVals = [];
          for (let c = col; c < col + numCols; c++) {
            rowVals.push(grid[r - 1] && grid[r - 1][c - 1] !== undefined ? grid[r - 1][c - 1] : '');
          }
          out.push(rowVals);
        }
        return out;
      },
      setValues(values) {
        for (let dr = 0; dr < values.length; dr++) {
          while (grid.length < row + dr) grid.push(new Array(grid[0].length).fill(''));
          for (let dc = 0; dc < values[dr].length; dc++) {
            grid[row + dr - 1][col + dc - 1] = values[dr][dc];
          }
        }
      },
    }),
  };
}

function createPerfContext({ sheetsMap = {} } = {}) {
  let openCount = 0;
  const cacheStore = {};
  const propStore = { AUTH_SESSION_SECRET: 'perf-secret-key' };

  const ctx = {
    console,
    Date,
    Math,
    JSON,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    LockService: {
      getScriptLock: () => ({ waitLock() {}, releaseLock() {} }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k in propStore ? propStore[k] : null),
        setProperty: (k, v) => { propStore[k] = String(v); },
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (Object.prototype.hasOwnProperty.call(cacheStore, k) ? cacheStore[k] : null),
        put: (k, v) => { cacheStore[k] = String(v); },
        remove: (k) => { delete cacheStore[k]; },
        removeAll: (keys) => { (keys || []).forEach((k) => delete cacheStore[k]); },
      }),
    },
    Utilities: {
      Charset: { UTF_8: 'UTF_8' },
      base64EncodeWebSafe(input) {
        const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
        return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      },
      base64DecodeWebSafe(str) {
        const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
        return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
      },
      newBlob(val) {
        return { getDataAsString: () => (Buffer.isBuffer(val) ? val.toString('utf8') : String(val)) };
      },
      computeHmacSha256Signature(data, key) {
        return Buffer.from(`sig:${key}:${data.length}`);
      },
      formatDate(d, tz, fmt) {
        const dt = d instanceof Date ? d : new Date(d);
        const pad = (n) => String(n).padStart(2, '0');
        const y = dt.getFullYear();
        const m = pad(dt.getMonth() + 1);
        const day = pad(dt.getDate());
        const hh = pad(dt.getHours());
        const mi = pad(dt.getMinutes());
        const ss = pad(dt.getSeconds());
        if (fmt === 'yyyy-MM-dd') return `${y}-${m}-${day}`;
        if (fmt === 'dd/MM/yyyy') return `${day}/${m}/${y}`;
        if (fmt === 'dd/MM/yyyy HH:mm:ss') return `${day}/${m}/${y} ${hh}:${mi}:${ss}`;
        if (fmt === 'yyyy') return String(y);
        return dt.toISOString();
      },
    },
    SpreadsheetApp: {
      openById(id) {
        openCount += 1;
        if (id !== '1P8Gj1p2tKNJDISZdwJn-PRFrW9snnYK0qWrDmgT3efA') {
          throw new Error(`Unknown spreadsheet: ${id}`);
        }
        return {
          getSheetByName: (name) => sheetsMap[name] || null,
          getSheets: () => Object.values(sheetsMap),
        };
      },
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(text) {
        return { _text: text, setMimeType() { return this; } };
      },
    },
  };

  const src = fs.readFileSync(CODE_GS_PATH, 'utf8');
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  ctx.CONFIG = vm.runInContext('CONFIG', ctx);
  return { ctx, getOpenCount: () => openCount, cacheStore };
}

test('Code.gs caches getScheduleData_ in CacheService, supports refresh=1, returns user in doGet, and invalidates on registration', () => {
  const formGrid = [
    ['Dấu thời gian', 'Ngày hẹn', 'Họ và Tên bệnh nhân', 'Năm sinh', 'Mã số hồ sơ', 'Khoa ', 'Phương pháp', 'Bác sĩ thực hiện'],
    [new Date('2026-12-10T08:00:00'), new Date('2026-12-21T00:00:00'), 'NGUYEN VAN A', 1980, 260001, 'TQ1', 'ERCP', 'Bs Sang'],
  ];
  const formSheet = createFakeSheet('Câu trả lời biểu mẫu 3', formGrid);

  const { ctx, getOpenCount } = createPerfContext({
    sheetsMap: { 'Câu trả lời biểu mẫu 3': formSheet },
  });

  const token = ctx.signSessionPayload_({
    email: 'nhanthu0165@gmail.com',
    name: 'BS Nhan',
    exp: Date.now() + 60 * 60 * 1000,
  });

  // First doGet populates cache
  const res1 = JSON.parse(ctx.doGet({ parameter: { action: 'getSchedule', token } })._text);
  assert.equal(res1.ok, true);
  assert.equal(res1.items.length, 1);
  assert.equal(res1.user.email, 'nhanthu0165@gmail.com');
  assert.equal(getOpenCount(), 1);

  // Second doGet hits cache without calling SpreadsheetApp.openById
  const res2 = JSON.parse(ctx.doGet({ parameter: { action: 'getSchedule', token } })._text);
  assert.equal(res2.ok, true);
  assert.equal(res2.items.length, 1);
  assert.equal(res2.cached, true);
  assert.equal(getOpenCount(), 1);

  // Registering a new case invalidates cache
  const regOut = ctx.submitScheduleRegistration_({
    fields: {
      'Ngày hẹn': '2026-12-22',
      'Họ và Tên bệnh nhân': 'TRAN THI B',
      'Năm sinh': '1985',
      'Mã số hồ sơ': '260002',
      'Khoa ': 'TQ2',
      'Phương pháp': 'ESD',
      'Bác sĩ thực hiện': 'Bs Khôi',
    },
  });
  assert.equal(regOut.ok, true);
  assert.equal(getOpenCount(), 2);

  // Next doGet misses cache and reads the new registration
  const res3 = JSON.parse(ctx.doGet({ parameter: { action: 'getSchedule', token } })._text);
  assert.equal(res3.items.length, 2);
  assert.equal(getOpenCount(), 3);

  // Explicit refresh=1 bypasses cache
  const res4 = JSON.parse(ctx.doGet({ parameter: { action: 'getSchedule', token, refresh: '1' } })._text);
  assert.equal(res4.items.length, 2);
  assert.equal(getOpenCount(), 4);
});

test('Code.gs cache helper handles large JSON payloads (>90KB) via chunking', () => {
  const { ctx } = createPerfContext();
  const bigPayload = {
    ok: true,
    items: Array.from({ length: 800 }, (_, i) => ({
      ngayYmd: '2026-12-21',
      ngayDmy: '21/12/2026',
      ten: `BENH NHAN THU ${i} DAY LA CHUOI DAI DE VUOT NGUONG CHUNKING`,
      namsinh: '1980',
      mahs: String(260000 + i),
      khoa: 'TQ1',
      phuongPhap: 'ERCP',
      bacSi: 'Bs Sang',
    })),
    weekSummaries: [{ mondayYmd: '2026-12-21', label: '21/12 – 25/12', count: 800, source: 'form' }],
  };

  assert.ok(JSON.stringify(bigPayload).length > 90000);
  ctx.putScriptCacheJson_('SCHEDULE_DATA_V1', bigPayload, 120);
  const restored = ctx.getScriptCacheJson_('SCHEDULE_DATA_V1');
  assert.equal(restored.items.length, 800);
  assert.equal(restored.items[799].mahs, '260799');

  ctx.clearScriptCacheJson_('SCHEDULE_DATA_V1');
  assert.equal(ctx.getScriptCacheJson_('SCHEDULE_DATA_V1'), null);
});

test('index.html removes duplicate loadScheduleData, skips verifySession waterfall on boot, and caches schedule locally', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  const loadMatches = html.match(/async function loadScheduleData\(/g) || [];
  assert.equal(loadMatches.length, 1, 'Expected exactly 1 loadScheduleData definition');

  assert.match(html, /SCHEDULE_CACHE_STORAGE_KEY\s*=\s*"nsth_schedule_cache_v1"/);
  assert.match(html, /refresh:\s*forceRefresh\s*\?\s*"1"\s*:\s*"0"/);

  const bootMatch = html.match(/async function verifyStoredSessionOnBoot\(\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(bootMatch, 'Missing verifyStoredSessionOnBoot');
  assert.doesNotMatch(bootMatch[0], /action:\s*"verifySession"/, 'Boot should fetch getSchedule directly instead of blocking on verifySession');
  assert.match(bootMatch[0], /action:\s*"getSchedule"/);

  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>\s*<script id="embedded-pptx-template"/);
  assert.ok(scriptMatch);
  new vm.Script(scriptMatch[1]);
});
