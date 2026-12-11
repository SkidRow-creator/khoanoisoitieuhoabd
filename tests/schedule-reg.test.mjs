import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CODE_GS_PATH = path.join(ROOT, 'apps-script', 'Code.gs');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

function createFakeSheet(headers, initialRows = [], name = 'Câu trả lời biểu mẫu 3') {
  const grid = [headers.slice()];
  initialRows.forEach((r) => grid.push(r.slice()));

  function ensureSize(r, c) {
    while (grid.length < r) grid.push(new Array(headers.length).fill(''));
    while (grid[r - 1].length < c) grid[r - 1].push('');
  }

  return {
    _grid: grid,
    getName() {
      return name;
    },
    getLastRow() {
      return grid.length;
    },
    getLastColumn() {
      return headers.length;
    },
    getDataRange() {
      return {
        getValues: () => grid.map((r) => r.slice()),
      };
    },
    getRange(row, col, numRows = 1, numCols = 1) {
      return {
        getValues() {
          const out = [];
          for (let r = row; r < row + numRows; r++) {
            const rowVals = [];
            for (let c = col; c < col + numCols; c++) {
              rowVals.push(
                grid[r - 1] && grid[r - 1][c - 1] !== undefined
                  ? grid[r - 1][c - 1]
                  : ''
              );
            }
            out.push(rowVals);
          }
          return out;
        },
        setValues(values) {
          for (let dr = 0; dr < values.length; dr++) {
            for (let dc = 0; dc < values[dr].length; dc++) {
              ensureSize(row + dr, col + dc);
              grid[row + dr - 1][col + dc - 1] = values[dr][dc];
            }
          }
        },
      };
    },
  };
}

function createAppsScriptContext({ sheetsById = {}, props = {} } = {}) {
  let lockAcquired = false;
  let lockReleased = false;
  const propStore = {
    AUTH_SESSION_SECRET: 'test-secret-key',
    ...props,
  };

  const lockMock = {
    waitLock() {
      lockAcquired = true;
    },
    releaseLock() {
      lockReleased = true;
    },
  };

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
      getScriptLock: () => lockMock,
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k in propStore ? propStore[k] : null),
        setProperty: (k, v) => {
          propStore[k] = String(v);
        },
      }),
    },
    Utilities: {
      Charset: { UTF_8: 'UTF_8' },
      base64EncodeWebSafe(input) {
        const buf = Buffer.isBuffer(input)
          ? input
          : Buffer.from(String(input), 'utf8');
        return buf
          .toString('base64')
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=+$/, '');
      },
      base64DecodeWebSafe(str) {
        const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
        return Buffer.from(
          str.replace(/-/g, '+').replace(/_/g, '/') + pad,
          'base64'
        );
      },
      newBlob(val) {
        return {
          getDataAsString: () =>
            Buffer.isBuffer(val) ? val.toString('utf8') : String(val),
        };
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
        return dt.toISOString();
      },
    },
    SpreadsheetApp: {
      openById(id) {
        const map = sheetsById[id];
        if (!map) throw new Error(`Unknown spreadsheet: ${id}`);
        return {
          getSheetByName: (name) => map[name] || null,
          getSheets: () => Object.values(map),
        };
      },
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(text) {
        return {
          _text: text,
          setMimeType() {
            return this;
          },
        };
      },
    },
    _meta: {
      isLockAcquired: () => lockAcquired,
      isLockReleased: () => lockReleased,
    },
  };

  const src = fs.readFileSync(CODE_GS_PATH, 'utf8');
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  ctx.CONFIG = vm.runInContext('CONFIG', ctx);
  return ctx;
}

test('Code.gs submitScheduleRegistration_ appends formatted row to Câu trả lời biểu mẫu 3 with LockService', () => {
  const headers = [
    'Dấu thời gian',
    'Ngày hẹn',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Mã số hồ sơ',
    'Khoa ',
    'Phương pháp',
    'Bác sĩ thực hiện',
  ];
  const form3Sheet = createFakeSheet(headers, [
    [new Date('2026-12-10T08:00:00'), new Date('2026-12-14T00:00:00'), 'NGUYEN VAN CU', 1970, 2600001, 'TQ1', 'ERCP', 'Bs Sang'],
  ]);

  const ctx = createAppsScriptContext({
    sheetsById: {
      '1P8Gj1p2tKNJDISZdwJn-PRFrW9snnYK0qWrDmgT3efA': {
        'Câu trả lời biểu mẫu 3': form3Sheet,
      },
    },
  });

  const result = ctx.submitScheduleRegistration_({
    'Ngày hẹn': '2026-12-21',
    'Họ và Tên bệnh nhân': '  tran thi test  ',
    'Năm sinh': '1982',
    'Mã số hồ sơ': '2600999',
    'Khoa ': 'TQ2B',
    'Phương pháp': 'ESD',
    'Bác sĩ thực hiện': 'Bs Khôi',
  });

  assert.equal(result.ok, true);
  assert.equal(result.rowNumber, 3);
  assert.equal(result.existingWeeklyTab, '');
  assert.equal(ctx._meta.isLockAcquired(), true);
  assert.equal(ctx._meta.isLockReleased(), true);

  const writtenRow = form3Sheet._grid[2];
  assert.ok(writtenRow[0] instanceof Date);
  assert.ok(writtenRow[1] instanceof Date);
  assert.equal(writtenRow[2], 'TRAN THI TEST');
  assert.equal(writtenRow[3], 1982);
  assert.equal(writtenRow[4], 2600999);
  assert.equal(writtenRow[5], 'TQ2B');
  assert.equal(writtenRow[6], 'ESD');
  assert.equal(writtenRow[7], 'Bs Khôi');
});

test('Code.gs submitScheduleRegistration_ validates required fields and 4-digit birth year', () => {
  const headers = [
    'Dấu thời gian',
    'Ngày hẹn',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Mã số hồ sơ',
    'Khoa ',
    'Phương pháp',
    'Bác sĩ thực hiện',
  ];
  const form3Sheet = createFakeSheet(headers);
  const ctx = createAppsScriptContext({
    sheetsById: {
      '1P8Gj1p2tKNJDISZdwJn-PRFrW9snnYK0qWrDmgT3efA': {
        'Câu trả lời biểu mẫu 3': form3Sheet,
      },
    },
  });

  const missingRes = ctx.submitScheduleRegistration_({
    'Ngày hẹn': '2026-12-21',
    'Họ và Tên bệnh nhân': 'TRAN VAN A',
  });
  assert.equal(missingRes.ok, false);
  assert.match(missingRes.error, /Năm sinh/i);

  const badYearRes = ctx.submitScheduleRegistration_({
    'Ngày hẹn': '2026-12-21',
    'Họ và Tên bệnh nhân': 'TRAN VAN A',
    'Năm sinh': '82',
    'Mã số hồ sơ': '2600111',
    'Khoa ': 'TQ1',
    'Phương pháp': 'ERCP',
    'Bác sĩ thực hiện': 'Bs Hùng',
  });
  assert.equal(badYearRes.ok, false);
  assert.match(badYearRes.error, /Năm sinh/i);
  assert.equal(form3Sheet._grid.length, 1);
});

test('Code.gs doPost requires auth token for submitScheduleRegistration and saves when valid', () => {
  const headers = [
    'Dấu thời gian',
    'Ngày hẹn',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Mã số hồ sơ',
    'Khoa ',
    'Phương pháp',
    'Bác sĩ thực hiện',
  ];
  const form3Sheet = createFakeSheet(headers);
  const ctx = createAppsScriptContext({
    sheetsById: {
      '1P8Gj1p2tKNJDISZdwJn-PRFrW9snnYK0qWrDmgT3efA': {
        'Câu trả lời biểu mẫu 3': form3Sheet,
      },
    },
  });

  const unauthOut = JSON.parse(
    ctx.doPost({
      postData: {
        contents: JSON.stringify({
          action: 'submitScheduleRegistration',
          fields: {},
        }),
      },
    })._text
  );
  assert.equal(unauthOut.ok, false);
  assert.equal(unauthOut.code, 'AUTH_REQUIRED');

  const token = ctx.signSessionPayload_({
    email: 'nhanthu0165@gmail.com',
    name: 'Test User',
    exp: Date.now() + 60 * 60 * 1000,
  });
  const okOut = JSON.parse(
    ctx.doPost({
      postData: {
        contents: JSON.stringify({
          action: 'submitScheduleRegistration',
          token,
          fields: {
            'Ngày hẹn': '2026-12-22',
            'Họ và Tên bệnh nhân': 'LE VAN B',
            'Năm sinh': '1975',
            'Mã số hồ sơ': 'HS-09',
            'Khoa ': 'Ung bướu',
            'Phương pháp': 'EUS',
            'Bác sĩ thực hiện': 'Bs Nhân',
          },
        }),
      },
    })._text
  );
  assert.equal(okOut.ok, true);
  assert.equal(form3Sheet._grid[1][4], 'HS-09');
});

test('Code.gs submitScheduleRegistration_ detects existing Tuần tab for the selected date', () => {
  const headers = [
    'Dấu thời gian',
    'Ngày hẹn',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Mã số hồ sơ',
    'Khoa ',
    'Phương pháp',
    'Bác sĩ thực hiện',
  ];
  const form3Sheet = createFakeSheet(headers);
  const weekTabSheet = createFakeSheet([], [], 'Tuần 1412 - 1812');
  const ctx = createAppsScriptContext({
    sheetsById: {
      '1P8Gj1p2tKNJDISZdwJn-PRFrW9snnYK0qWrDmgT3efA': {
        'Câu trả lời biểu mẫu 3': form3Sheet,
        'Tuần 1412 - 1812': weekTabSheet,
      },
    },
  });

  const res = ctx.submitScheduleRegistration_({
    fields: {
      'Ngày hẹn': '2026-12-16',
      'Họ và Tên bệnh nhân': 'PHAM VAN C',
      'Năm sinh': '1968',
      'Mã số hồ sơ': '2600555',
      'Khoa ': 'TQ1',
      'Phương pháp': 'Nong',
      'Bác sĩ thực hiện': 'Bs Danh',
    },
  });

  assert.equal(res.ok, true);
  assert.equal(res.existingWeeklyTab, 'Tuần 1412 - 1812');
});

test('index.html defines #schedule-reg-modal, SCHEDULE_REG_SCHEMA, triggers, and backup Form link', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  assert.match(html, /id="schedule-reg-modal"/);
  assert.match(html, /id="schedule-reg-form-fields"/);
  assert.match(html, /openScheduleRegModal\(\)/);
  assert.match(html, /submitScheduleRegEntry\(\)/);
  assert.match(
    html,
    /https:\/\/docs\.google\.com\/forms\/d\/1t7C7mM0fSZeEbYLcP-pSesn_siHJG_GuYPwEn8ggwlI\/viewform/
  );
  assert.match(html, /const SCHEDULE_REG_SCHEMA\s*=/);
  for (const fieldHeader of [
    'Ngày hẹn',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Mã số hồ sơ',
    'Khoa ',
    'Phương pháp',
    'Bác sĩ thực hiện',
  ]) {
    assert.ok(html.includes(fieldHeader), `Missing schema field: ${fieldHeader}`);
  }
  for (const opt of ['TQ1', 'TQ1B', 'TQ2', 'TQ2B', 'TQ4', 'Ung bướu', 'Bs Hùng', 'Bs An']) {
    assert.ok(html.includes(opt), `Missing form option: ${opt}`);
  }

  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>\s*<script id="embedded-pptx-template"/);
  assert.ok(scriptMatch, 'Could not extract main inline <script>');
  new vm.Script(scriptMatch[1]);

  const regSchemaMatch = html.match(/const SCHEDULE_REG_SCHEMA\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(regSchemaMatch, 'Could not parse SCHEDULE_REG_SCHEMA');
  const regSchema = vm.runInNewContext(`(${regSchemaMatch[1]})`);
  assert.equal(regSchema.fields.length, 7);
  for (const field of regSchema.fields) {
    assert.match(field.span, /^col-(3|4|6|8|12)$/, `Invalid grid class on ${field.header}: ${field.span}`);
  }
});
