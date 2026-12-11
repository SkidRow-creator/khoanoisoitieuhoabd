import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CODE_GS_PATH = path.join(ROOT, 'apps-script', 'Code.gs');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

function createScheduleContext(sheetsList) {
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
    Utilities: {
      formatDate(d, tz, fmt) {
        const dt = d instanceof Date ? d : new Date(d);
        // Shift to +07:00 for deterministic UTC-independent formatting
        const vn = new Date(dt.getTime() + 7 * 3600 * 1000);
        const pad = n => String(n).padStart(2, '0');
        const y = vn.getUTCFullYear();
        const m = pad(vn.getUTCMonth() + 1);
        const day = pad(vn.getUTCDate());
        if (fmt === 'yyyy-MM-dd') return `${y}-${m}-${day}`;
        if (fmt === 'dd/MM/yyyy') return `${day}/${m}/${y}`;
        if (fmt === 'yyyy') return String(y);
        return dt.toISOString();
      }
    },
    SpreadsheetApp: {
      openById() {
        return {
          getSheetByName(name) {
            return sheetsList.find(s => s.getName() === name) || null;
          },
          getSheets() {
            return sheetsList;
          }
        };
      }
    }
  };

  const src = fs.readFileSync(CODE_GS_PATH, 'utf8');
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx;
}

function makeNamedSheet(name, rows) {
  return {
    getName: () => name,
    getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) })
  };
}

test('Code.gs getScheduleData_ prioritizes Tuần tabs, enriches mahs/bacSi from Form 3, and falls back to Form 3 for uncreated weeks', () => {
  const form3Rows = [
    ['Dấu thời gian', 'Ngày hẹn', 'Họ và Tên bệnh nhân', 'Năm sinh', 'Mã số hồ sơ', 'Khoa ', 'Phương pháp', 'Bác sĩ thực hiện'],
    // Week 07/12 - 11/12: in Form 3 patient is on 09/12, but moved to 11/12 on weekly tab
    [new Date('2026-12-06T08:00:00+07:00'), new Date('2026-12-09T00:00:00+07:00'), 'Nguyễn Kim Khoa (B20)', '1985', '26001111', 'TQ2', 'ERCP', 'BS Sang'],
    // Week 14/12 - 18/12: in Form 3
    [new Date('2026-12-11T09:00:00+07:00'), new Date('2026-12-14T00:00:00+07:00'), 'Nguyễn Văn Sâm', '1938', '26002222', 'TQ2B', 'ERCP', 'BS An'],
    // Future week 21/12 - 25/12: no Tuần tab yet -> must come from Form 3
    [new Date('2026-12-11T10:00:00+07:00'), new Date('2026-12-22T00:00:00+07:00'), 'Lê Thị Tương Lai', '1970', '26003333', 'TQ1', 'ESD', 'BS Đức']
  ];

  const tab1412 = makeNamedSheet('Tuần 1412 - 1812', [
    ['LỊCH THỦ THUẬT CAN THIỆP - TUẦN (14/12 - 18/12)'],
    ['Phương pháp', 'THỨ 2 (14/12)', '', 'THỨ 3 (15/12)', '', 'THỨ 4 (16/12)', '', 'THỨ 5 (17/12)', '', 'THỨ 6 (18/12)', ''],
    ['', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa'],
    ['ERCP', 'NGUYỄN VĂN SÂM (1938)', 'TQ2B', '', '', '', '', '', '', '', ''],
    ['Nong', 'PHẠM THỊ HƯƠNG (1964)', 'TQ1B', '', '', '', '', '', '', '', '']
  ]);

  const tab0712 = makeNamedSheet('Tuần 0712 - 1112', [
    ['LỊCH THỦ THUẬT CAN THIỆP - TUẦN (07/12 - 11/12)'],
    ['Phương pháp', 'THỨ 2 (07/12)', '', 'THỨ 3 (08/12)', '', 'THỨ 4 (09/12)', '', 'THỨ 5 (10/12)', '', 'THỨ 6 (11/12)', ''],
    ['', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa'],
    // Moved to Friday 11/12 manually on weekly tab!
    ['ERCP', '', '', '', '', '', '', '', '', 'NGUYỄN KIM KHOA (B20) (1985)', 'TQ2']
  ]);

  // Tab with stray URL in col A like Tuần 0911 - 1311
  const tabStray = makeNamedSheet('Tuần 0911 - 1311', [
    ['LỊCH THỦ THUẬT CAN THIỆP - TUẦN (09/11 - 13/11)'],
    ['Phương pháp', 'THỨ 2 (09/11)', '', 'THỨ 3 (10/11)', '', 'THỨ 4 (11/11)', '', 'THỨ 5 (12/11)', '', 'THỨ 6 (13/11)', ''],
    ['', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa', 'Họ tên BN (Năm sinh)', 'Khoa'],
    ['https://example.com/?zarsrc=123', '', '', '', '', '', '', '', '', '', '']
  ]);

  const ctx = createScheduleContext([
    makeNamedSheet('Câu trả lời biểu mẫu 3', form3Rows),
    tab1412,
    tab0712,
    tabStray
  ]);

  const res = JSON.parse(JSON.stringify(ctx.getScheduleData_()));
  assert.equal(res.ok, true);

  // 1. Moved patient on 07/12 tab must appear on 2026-12-11 (not 2026-12-09!) and keep enriched mahs/bacSi
  const khoaItem = res.items.find(it => it.ten.includes('NGUYỄN KIM KHOA'));
  assert.ok(khoaItem, 'Should include NGUYỄN KIM KHOA from Tuần 0712 - 1112');
  assert.equal(khoaItem.ngayYmd, '2026-12-11');
  assert.equal(khoaItem.namsinh, '1985');
  assert.equal(khoaItem.mahs, '26001111');
  assert.equal(khoaItem.bacSi, 'BS Sang');

  // 2. Manual patient added directly to Tuần 1412 - 1812 (not in Form 3) must appear
  const huongItem = res.items.find(it => it.ten === 'PHẠM THỊ HƯƠNG');
  assert.ok(huongItem, 'Should include manual case PHẠM THỊ HƯƠNG from Tuần 1412 - 1812');
  assert.equal(huongItem.ngayYmd, '2026-12-14');
  assert.equal(huongItem.namsinh, '1964');
  assert.equal(huongItem.phuongPhap, 'Nong');

  // 3. Form 3 enrichment for 14/12
  const samItem = res.items.find(it => it.ten === 'NGUYỄN VĂN SÂM');
  assert.ok(samItem);
  assert.equal(samItem.mahs, '26002222');
  assert.equal(samItem.bacSi, 'BS An');

  // 4. Week without Tuần tab must still appear from Form 3
  const futureItem = res.items.find(it => it.ten === 'LÊ THỊ TƯƠNG LAI');
  assert.ok(futureItem, 'Should fall back to Form 3 for weeks without a Tuần tab');
  assert.equal(futureItem.ngayYmd, '2026-12-22');

  // 5. Stray URL must not be treated as a patient or method
  assert.equal(res.items.some(it => String(it.phuongPhap).includes('http')), false);

  // 6. Week summaries sorted newest first
  assert.ok(Array.isArray(res.weekSummaries) && res.weekSummaries.length >= 3);
  assert.equal(res.weekSummaries[0].mondayYmd, '2026-12-21');
  assert.equal(res.weekSummaries[1].mondayYmd, '2026-12-14');
  assert.equal(res.weekSummaries[1].count, 2);
});

test('index.html includes #schedule-week-jump selector for quick jumping to new weeks', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  assert.match(html, /id="schedule-week-jump"/);
  assert.match(html, /function jumpToScheduleWeek/);
});
