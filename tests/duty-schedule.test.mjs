import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CODE_GS_PATH = path.join(ROOT, 'apps-script', 'Code.gs');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

function createDutyAppsScriptContext({ sheetsById = {}, folderFiles = [], props = {} } = {}) {
  const propsStore = { ...props };
  const createdSpreadsheets = [];
  let lockAcquired = false;
  let lockReleased = false;

  function makeSheet(headers) {
    const grid = [headers.slice()];
    return {
      _grid: grid,
      getLastRow: () => grid.length,
      getLastColumn: () => grid[0].length,
      getDataRange: () => ({ getValues: () => grid.map(r => r.slice()) }),
      appendRow(arr) { grid.push(arr.slice()); },
      getRange(r, c, nr = 1, nc = 1) {
        return {
          setValue(v) {
            while (grid.length < r) grid.push(new Array(grid[0].length).fill(''));
            grid[r - 1][c - 1] = v;
          },
          setValues(vals) {
            for (let i = 0; i < vals.length; i++) {
              while (grid.length < r + i) grid.push([]);
              for (let j = 0; j < vals[i].length; j++) {
                grid[r + i - 1][c + j - 1] = vals[i][j];
              }
            }
          }
        };
      }
    };
  }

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
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: k => (Object.prototype.hasOwnProperty.call(propsStore, k) ? propsStore[k] : null),
        setProperty: (k, v) => { propsStore[k] = String(v); }
      })
    },
    LockService: {
      getScriptLock: () => ({
        waitLock() { lockAcquired = true; },
        releaseLock() { lockReleased = true; }
      })
    },
    MimeType: { GOOGLE_SHEETS: 'application/vnd.google-apps.spreadsheet' },
    Utilities: {
      formatDate(d) { return new Date(d).toISOString(); }
    },
    SpreadsheetApp: {
      openById(id) {
        const sheet = sheetsById[id];
        if (!sheet) throw new Error('Unknown sheet: ' + id);
        return {
          getSheetByName() { return sheet; },
          getSheets() { return [sheet]; }
        };
      },
      create(name) {
        const id = `created_ss_${createdSpreadsheets.length + 1}`;
        const sheet = makeSheet(['weekMondayYmd', 'dutyType', 'dataJson', 'updatedAt', 'updatedBy']);
        sheetsById[id] = sheet;
        createdSpreadsheets.push({ id, name, sheet });
        return {
          getId: () => id,
          getSheets: () => [sheet]
        };
      }
    },
    DriveApp: {
      getFolderById() {
        return {
          getFilesByName() {
            let idx = 0;
            return {
              hasNext: () => idx < folderFiles.length,
              next: () => folderFiles[idx++]
            };
          }
        };
      },
      getFileById() {
        return { moveTo() {} };
      }
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(text) {
        return { _text: text, setMimeType() { return this; } };
      }
    },
    _meta: {
      propsStore,
      createdSpreadsheets,
      isLockAcquired: () => lockAcquired,
      isLockReleased: () => lockReleased
    }
  };

  const src = fs.readFileSync(CODE_GS_PATH, 'utf8');
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx;
}

test('Code.gs saveDutySchedule_ and getDutySchedule_ persist and retrieve weekly doctor/nurse schedules', () => {
  const ctx = createDutyAppsScriptContext();
  const sampleGrid = {
    dd1: ['DANH', 'KHÔI', 'ĐỨC', 'SANG', 'AN', '', ''],
    trucbv: ['DANH', 'KHÔI', 'ĐỨC', 'SANG', 'AN', 'THỊNH', 'NHÂN']
  };

  const saveRes = ctx.saveDutySchedule_({
    weekMondayYmd: '2026-12-07',
    dutyType: 'doctors',
    rows: sampleGrid
  }, 'nhanthu0165@gmail.com');

  assert.equal(saveRes.ok, true);
  assert.equal(saveRes.weekMondayYmd, '2026-12-07');
  assert.equal(saveRes.dutyType, 'doctors');
  assert.equal(ctx._meta.isLockAcquired(), true);
  assert.equal(ctx._meta.isLockReleased(), true);

  // Upsert same week updates existing row instead of duplicating
  const updatedGrid = { ...sampleGrid, dd1: ['NHÂN', 'KHÔI', 'ĐỨC', 'SANG', 'AN', '', ''] };
  const saveRes2 = ctx.saveDutySchedule_({
    weekMondayYmd: '2026-12-07',
    dutyType: 'doctors',
    rows: updatedGrid
  }, 'nsth.bvbd@gmail.com');
  assert.equal(saveRes2.ok, true);

  const getRes = ctx.getDutySchedule_('2026-12-07');
  assert.equal(getRes.ok, true);
  assert.deepEqual(getRes.doctors.dd1, ['NHÂN', 'KHÔI', 'ĐỨC', 'SANG', 'AN', '', '']);
  assert.equal(ctx._meta.createdSpreadsheets[0].sheet._grid.length, 2); // header + 1 upserted row
});

test('Code.gs saveDutySchedule_ rejects invalid dutyType or weekMondayYmd', () => {
  const ctx = createDutyAppsScriptContext();
  const badType = ctx.saveDutySchedule_({ weekMondayYmd: '2026-12-07', dutyType: 'invalid', rows: {} }, 'a@b.com');
  assert.equal(badType.ok, false);
  const badWeek = ctx.saveDutySchedule_({ weekMondayYmd: '07/12/2026', dutyType: 'doctors', rows: {} }, 'a@b.com');
  assert.equal(badWeek.ok, false);
});

test('index.html has 3 schedule tabs, restores method filter & patient search, keeps list view/inline Nhap ca removed, and defines doctor & nurse schemas', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  assert.match(html, /id="btn-view-weekly"/);
  assert.match(html, /id="btn-view-doctors"/);
  assert.match(html, /id="btn-view-nurses"/);
  assert.match(html, /id="schedule-method-filter"/);
  assert.match(html, /id="schedule-search"/);
  assert.doesNotMatch(html, /id="btn-view-list"/);
  assert.doesNotMatch(html, /id="schedule-scope-filter"/);
  assert.doesNotMatch(html, /openCaseModalFromSchedule\(/);

  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const mainScript = scriptMatches[scriptMatches.length - 1][1];
  const elMap = {
    'schedule-method-filter': { value: 'ERCP' },
    'schedule-search': { value: 'nguyen' }
  };
  const stubEl = () => ({ value: '', textContent: '', innerHTML: '', style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, querySelector() { return stubEl(); }, querySelectorAll() { return []; } });
  const ctx = {
    console, Date, Math, JSON, Set, Array, Object, String, Number, Boolean, Error, URL,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { getElementById: id => elMap[id] || stubEl(), addEventListener() {} },
    window: {}
  };
  vm.createContext(ctx);
  vm.runInContext(mainScript, ctx);
  const exported = JSON.parse(vm.runInContext('JSON.stringify({ DOCTOR_DUTY_ROWS, NURSE_DUTY_ROWS, DEFAULT_DUTY_SEED })', ctx));

  assert.equal(exported.DOCTOR_DUTY_ROWS.length, 11);
  assert.equal(exported.NURSE_DUTY_ROWS.length, 14);
  assert.ok(exported.DEFAULT_DUTY_SEED['2026-11-30']);
  assert.deepEqual(exported.DEFAULT_DUTY_SEED['2026-11-30'].doctors.trucbv, ['DANH', 'KHÔI', 'ĐỨC', 'SANG', 'AN', 'THỊNH', 'NHÂN']);
  assert.deepEqual(exported.DEFAULT_DUTY_SEED['2026-11-30'].nurses.trucbv, ['LỘC', 'PHONG', 'ĐẠT', 'L.TUẤN', 'VŨ', 'TRÍ', 'THÔNG']);

  vm.runInContext(`scheduleItems = [
    { ngayYmd: '2026-12-01', ngayDmy: '01/12/2026', ten: 'NGUYEN VAN A', mahs: 'HS01', khoa: 'Ngoại', phuongPhap: 'ERCP', bacSi: 'BS Sang' },
    { ngayYmd: '2026-12-01', ngayDmy: '01/12/2026', ten: 'NGUYEN VAN B', mahs: 'HS02', khoa: 'Nội', phuongPhap: 'ESD', bacSi: 'BS Đức' },
    { ngayYmd: '2026-12-01', ngayDmy: '01/12/2026', ten: 'TRAN THI C', mahs: 'HS03', khoa: 'Ngoại', phuongPhap: 'ERCP', bacSi: 'BS Hùng' }
  ];`, ctx);
  const filtered = JSON.parse(vm.runInContext("JSON.stringify(getFilteredScheduleItems(new Set(['2026-12-01'])))", ctx));
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].ten, 'NGUYEN VAN A');
});
