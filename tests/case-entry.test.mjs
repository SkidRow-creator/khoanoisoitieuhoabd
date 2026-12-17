import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CODE_GS_PATH = path.join(ROOT, 'apps-script', 'Code.gs');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

function createAppsScriptContext({ sheetsById = {}, foldersById = {} } = {}) {
  let lockReleased = false;
  let lockAcquired = false;

  const lockMock = {
    waitLock() { lockAcquired = true; },
    releaseLock() { lockReleased = true; }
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
      getScriptLock: () => lockMock
    },
    Utilities: {
      formatDate(d, tz, fmt) {
        const dt = d instanceof Date ? d : new Date(d);
        const pad = n => String(n).padStart(2, '0');
        const y = dt.getFullYear();
        const m = pad(dt.getMonth() + 1);
        const day = pad(dt.getDate());
        const hh = pad(dt.getHours());
        const mi = pad(dt.getMinutes());
        const ss = pad(dt.getSeconds());
        if (fmt === 'yyyy-MM-dd') return `${y}-${m}-${day}`;
        if (fmt === 'dd/MM/yyyy') return `${day}/${m}/${y}`;
        if (fmt === 'dd-MM-yyyy') return `${day}-${m}-${y}`;
        if (fmt === 'HH:mm dd/MM') return `${hh}:${mi} ${day}/${m}`;
        if (fmt === 'dd/MM/yyyy HH:mm:ss') return `${day}/${m}/${y} ${hh}:${mi}:${ss}`;
        if (fmt === 'yyyy') return String(y);
        return dt.toISOString();
      },
      base64Decode(b64) {
        return Buffer.from(b64, 'base64');
      },
      newBlob(bytes, mimeType, name) {
        return { bytes, mimeType, name };
      }
    },
    SpreadsheetApp: {
      openById(id) {
        const sheet = sheetsById[id];
        if (!sheet) throw new Error(`Unknown spreadsheet: ${id}`);
        return {
          getSheetByName() { return sheet; },
          getSheets() { return [sheet]; }
        };
      }
    },
    DriveApp: {
      getFolderById(id) {
        const folder = foldersById[id];
        if (!folder) throw new Error(`Unknown folder: ${id}`);
        return folder;
      }
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(text) {
        return {
          _text: text,
          setMimeType() { return this; }
        };
      }
    },
    _meta: {
      isLockAcquired: () => lockAcquired,
      isLockReleased: () => lockReleased
    }
  };

  const src = fs.readFileSync(CODE_GS_PATH, 'utf8');
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const exports = vm.runInContext('({ CONFIG, PROCEDURE_CONFIGS })', ctx);
  ctx.CONFIG = exports.CONFIG;
  ctx.PROCEDURE_CONFIGS = exports.PROCEDURE_CONFIGS;
  return ctx;
}

function createFakeSheet(headers, initialRows = [], initialFormulas = {}) {
  // 1-indexed grid storage
  const grid = [headers.slice()];
  initialRows.forEach(r => grid.push(r.slice()));
  const formulas = { ...initialFormulas }; // key "r,c"
  const formats = {}; // key "r,c"

  function ensureSize(r, c) {
    while (grid.length < r) grid.push(new Array(headers.length).fill(''));
    while (grid[r - 1].length < c) grid[r - 1].push('');
  }

  return {
    _grid: grid,
    _formulas: formulas,
    _formats: formats,
    getLastRow() {
      return grid.length;
    },
    getLastColumn() {
      return headers.length;
    },
    getDataRange() {
      return {
        getValues: () => grid.map(r => r.slice())
      };
    },
    getRange(row, col, numRows = 1, numCols = 1) {
      return {
        getValues() {
          const out = [];
          for (let r = row; r < row + numRows; r++) {
            const rowVals = [];
            for (let c = col; c < col + numCols; c++) {
              rowVals.push((grid[r - 1] && grid[r - 1][c - 1] !== undefined) ? grid[r - 1][c - 1] : '');
            }
            out.push(rowVals);
          }
          return out;
        },
        getFormula() {
          return formulas[`${row},${col}`] || '';
        },
        setValue(val) {
          ensureSize(row, col);
          grid[row - 1][col - 1] = val;
        },
        setNumberFormat(fmt) {
          ensureSize(row, col);
          formats[`${row},${col}`] = fmt;
        },
        setFormula(f) {
          ensureSize(row, col);
          formulas[`${row},${col}`] = f;
          grid[row - 1][col - 1] = f;
        }
      };
    }
  };
}

function extractFrontendCaseHelpers() {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scriptMatches.length >= 1, 'Main script tag not found in index.html');
  const mainScript = scriptMatches[scriptMatches.length - 1][1];

  const stubEl = () => ({
    value: '',
    textContent: '',
    innerHTML: '',
    style: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener() {},
    querySelector() { return stubEl(); },
    querySelectorAll() { return []; }
  });

  const ctx = {
    console,
    Date,
    Math,
    JSON,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Error,
    URL,
    localStorage: {
      _map: new Map(),
      getItem(k) { return this._map.has(k) ? this._map.get(k) : null; },
      setItem(k, v) { this._map.set(k, String(v)); },
      removeItem(k) { this._map.delete(k); }
    },
    document: {
      _els: {},
      getElementById(id) {
        if (!this._els[id]) this._els[id] = stubEl();
        return this._els[id];
      },
      addEventListener() {}
    },
    window: {}
  };

  vm.createContext(ctx);
  vm.runInContext(mainScript, ctx);
  try {
    ctx.CASE_SCHEMAS = vm.runInContext('typeof CASE_SCHEMAS !== "undefined" ? CASE_SCHEMAS : undefined', ctx);
  } catch {
    ctx.CASE_SCHEMAS = undefined;
  }
  ctx._els = ctx.document._els;
  return ctx;
}

test('Code.gs exposes spreadsheet IDs and procedure configs for all 5 case forms', () => {
  const ctx = createAppsScriptContext();
  assert.equal(ctx.CONFIG.ESD_SPREADSHEET_ID, '1Z2-kFCybN22QJTc8TmvW7HfRXG1ZP-QVYcN075bSRcc');
  assert.equal(ctx.CONFIG.NONG_SPREADSHEET_ID, '12e52ZXHJ-X8078gonAc-lBNq-_hf1PQccC0LkWJe1R0');
  assert.equal(ctx.CONFIG.EUS_SPREADSHEET_ID, '1OmxmI6SgvIhiLjfnAJQ_lfrjVSFiRsRoPggxx08F3fA');
  assert.ok(ctx.PROCEDURE_CONFIGS.capcuu);
  assert.ok(ctx.PROCEDURE_CONFIGS.ercp);
  assert.ok(ctx.PROCEDURE_CONFIGS.esd);
  assert.ok(ctx.PROCEDURE_CONFIGS.nong);
  assert.ok(ctx.PROCEDURE_CONFIGS.eus);
});

test('Code.gs submitCase_ writes ERCP row at actual last data row and preserves auxiliary Tuoi formula column', () => {
  const headers = [
    'Dấu thời gian',
    'Ngày làm thủ thuật',
    'Chương trình hay cấp cứu',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Tuổi',
    'Mã số hồ sơ/ Mã bệnh nhân',
    'Triệu chứng lâm sàng',
    'Tiền căn',
    'Bạch cầu',
    'Bili TP/TT',
    'Các kết quả xét nghiệm khác (nếu có)',
    'Kết quả MSCT/Siêu âm/MRI',
    'Chẩn đoán',
    'Phương pháp điều trị',
    'Bác sĩ thực hiện'
  ];
  // Row 2 has real data; Row 3 & 4 only have pre-dragged Tuổi formula in column F
  const row2 = [new Date('2026-12-01T08:00:00+07:00'), new Date('2026-12-01T00:00:00+07:00'), 'Cấp cứu', 'NGUYEN VAN A', '1965', 61, 'HS001', 'Đau hạ sườn phải', 'Không', '12', '45/30', '', 'Giãn OMC', 'Sỏi OMC', 'ERCP - ES lấy sỏi ống mật chủ', 'BS Hùng'];
  const row3 = ['', '', '', '', '', '=2026-E3', '', '', '', '', '', '', '', '', '', ''];
  const row4 = ['', '', '', '', '', '=2026-E4', '', '', '', '', '', '', '', '', '', ''];
  const sheet = createFakeSheet(headers, [row2, row3, row4], { '3,6': '=2026-E3', '4,6': '=2026-E4' });

  const ctx = createAppsScriptContext({
    sheetsById: { '1oWRURhpbdDEXiJZj_yePCMCA88LPKYpESyMQVqlYVys': sheet }
  });

  const res = ctx.submitCase_({
    procedureKey: 'ercp',
    fields: {
      'Ngày làm thủ thuật': '2026-12-01',
      'Chương trình hay cấp cứu': 'Cấp cứu',
      'Họ và Tên bệnh nhân': 'Trần Thị B',
      'Năm sinh': '1970',
      'Mã số hồ sơ/ Mã bệnh nhân': '26001234',
      'Triệu chứng lâm sàng': 'Đau hạ sườn phải, Vàng da',
      'Tiền căn': 'Tăng huyết áp',
      'Bạch cầu': '14.5',
      'Bili TP/TT': '80/55',
      'Các kết quả xét nghiệm khác (nếu có)': 'CRP 40',
      'Kết quả MSCT/Siêu âm/MRI': 'Sỏi đoạn cuối OMC 10mm',
      'Chẩn đoán': 'Nhiễm trùng đường mật do sỏi OMC',
      'Phương pháp điều trị': 'ERCP - ES lấy sỏi ống mật chủ',
      'Bác sĩ thực hiện': 'BS Sang'
    }
  });

  assert.equal(res.ok, true);
  assert.equal(res.rowNumber, 3);
  assert.equal(ctx._meta.isLockAcquired(), true);
  assert.equal(ctx._meta.isLockReleased(), true);
  assert.ok(sheet._grid[2][0] instanceof Date);
  assert.ok(sheet._grid[2][1] instanceof Date);
  assert.equal(sheet._grid[2][3], 'Trần Thị B');
  assert.equal(sheet._grid[2][5], '=2026-E3'); // Pre-existing formula untouched
  assert.equal(sheet._grid[2][15], 'BS Sang');
});

test('Code.gs submitCase_ saves uploaded images for ESD and matches trimmed "Hình ảnh " column', () => {
  const headers = [
    'Dấu thời gian',
    'Ngày làm thủ thuật',
    'Bác sĩ thực hiện',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Mã số hồ sơ/ Mã bệnh nhân',
    'Tiền căn',
    'Kết quả nội soi tiêu hoá',
    'Kết quả nội soi siêu âm',
    'Kết quả MSCT/Siêu âm/MRI',
    'Chẩn đoán',
    'Phương pháp điều trị',
    'Kết quả giải phẫu bệnh',
    'Tường trình thủ thuật',
    'Hình ảnh '
  ];
  const sheet = createFakeSheet(headers);
  const createdFiles = [];
  const folder = {
    createFile(blob) {
      const id = `file_${createdFiles.length + 1}`;
      createdFiles.push({ id, blob });
      return {
        getId: () => id,
        getUrl: () => `https://drive.google.com/open?id=${id}`
      };
    }
  };

  const ctx = createAppsScriptContext({
    sheetsById: { '1Z2-kFCybN22QJTc8TmvW7HfRXG1ZP-QVYcN075bSRcc': sheet },
    foldersById: { '11RUYtn-0kXDc_yaxyqbsa7ESi_o7eTgxBQ2dixtTAVMiMI4gH-IJlyR7JS9IRg6-XMcsuRme': folder }
  });

  const res = ctx.submitCase_({
    procedureKey: 'esd',
    fields: {
      'Ngày làm thủ thuật': '2026-12-01',
      'Bác sĩ thực hiện': 'BS Đức',
      'Họ và Tên bệnh nhân': 'Lê Văn C',
      'Năm sinh': '1958',
      'Mã số hồ sơ/ Mã bệnh nhân': '26005678',
      'Tiền căn': 'Không',
      'Kết quả nội soi tiêu hoá': 'Tổn thương 0-IIa hang vị 2cm',
      'Kết quả nội soi siêu âm': 'Còn khu trú lớp niêm mạc',
      'Kết quả MSCT/Siêu âm/MRI': 'Chưa ghi nhận di căn hạch',
      'Chẩn đoán': 'Ung thư sớm dạ dày',
      'Phương pháp điều trị': 'ESD cắt tách dưới niêm mạc dạ dày',
      'Kết quả giải phẫu bệnh': 'Đang chờ',
      'Tường trình thủ thuật': 'Cắt trọn khối an toàn'
    },
    attachments: [
      {
        name: 'esd-1.png',
        mimeType: 'image/png',
        base64Data: Buffer.from('fake-png-bytes').toString('base64')
      }
    ]
  });

  assert.equal(res.ok, true);
  assert.equal(res.rowNumber, 2);
  assert.equal(createdFiles.length, 1);
  assert.match(sheet._grid[1][14], /^https:\/\/drive\.google\.com\/open\?id=file_1$/);
});

test('Code.gs submitCase_ rejects missing required fields', () => {
  const headers = ['Dấu thời gian', 'Ngày làm thủ thuật', 'Bác sĩ thực hiện', 'Họ và Tên bệnh nhân', 'Năm sinh', 'Mã số hồ sơ/ Mã bệnh nhân', 'Chẩn đoán', 'Phương pháp điều trị'];
  const sheet = createFakeSheet(headers);
  const ctx = createAppsScriptContext({
    sheetsById: { '15c1Wd-VS0VMQyuM_2bC7aQ9YwXfl8c1a3m1xRvijeFc': sheet }
  });

  const res = ctx.submitCase_({
    procedureKey: 'capcuu',
    fields: {
      'Ngày làm thủ thuật': '2026-12-01',
      'Họ và Tên bệnh nhân': ''
    }
  });

  assert.equal(res.ok, false);
  assert.match(res.error, /Họ và Tên bệnh nhân/);
});

test('index.html defines CASE_SCHEMAS for all 5 procedures and auto-fill helper from schedule', () => {
  const ctx = extractFrontendCaseHelpers();
  assert.ok(ctx.CASE_SCHEMAS, 'CASE_SCHEMAS should be defined');
  assert.deepEqual(
    Object.keys(ctx.CASE_SCHEMAS),
    ['capcuu', 'ercp', 'esd', 'nong', 'eus']
  );

  // Check exact ERCP and EUS required headers exist in schema
  const ercpHeaders = ctx.CASE_SCHEMAS.ercp.fields.map(f => f.header);
  assert.ok(ercpHeaders.includes('Triệu chứng lâm sàng'));
  assert.ok(ercpHeaders.includes('Bili TP/TT'));
  assert.ok(ercpHeaders.includes('Chương trình hay cấp cứu'));

  const esdHeaders = ctx.CASE_SCHEMAS.esd.fields.map(f => f.header);
  assert.ok(esdHeaders.includes('Tường trình thủ thuật'));
  assert.ok(esdHeaders.includes('Hình ảnh'));

  const mappedKey = ctx.resolveProcedureKeyFromMethod('ESD dạ dày');
  assert.equal(mappedKey, 'esd');
  assert.equal(ctx.resolveProcedureKeyFromMethod('Nong thực quản'), 'nong');
  assert.equal(ctx.resolveProcedureKeyFromMethod('EUS - FNA'), 'eus');
  assert.equal(ctx.resolveProcedureKeyFromMethod('ERCP'), 'ercp');

  const prefill = ctx.buildPrefillFromScheduleItem({
    ngayYmd: '2026-12-01',
    ten: 'NGUYEN VAN X',
    namsinh: '1975',
    mahs: '26009999',
    bacSi: 'BS Sang',
    phuongPhap: 'ERCP'
  });
  assert.equal(prefill['Họ và Tên bệnh nhân'], 'NGUYEN VAN X');
  assert.equal(prefill['Năm sinh'], '1975');
  assert.equal(prefill['Mã số hồ sơ/ Mã bệnh nhân'], '26009999');
  assert.equal(prefill['Bác sĩ thực hiện'], 'BS Sang');
  assert.equal(prefill['Ngày làm thủ thuật'], '2026-12-01');

  for (const schema of Object.values(ctx.CASE_SCHEMAS)) {
    for (const field of schema.fields) {
      assert.match(
        field.span,
        /^col-(3|4|6|8|12)$/,
        `Invalid grid class on ${schema.key}.${field.header}: ${field.span}`
      );
    }
  }
});

test('Code.gs submitCase_ supports shiftDate override for emergency ERCP & capcuu so late-entered night cases belong to previous shift', () => {
  const ercpHeaders = [
    'Dấu thời gian',
    'Ngày làm thủ thuật',
    'Chương trình hay cấp cứu',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Mã số hồ sơ/ Mã bệnh nhân',
    'Triệu chứng lâm sàng',
    'Tiền căn',
    'Bạch cầu',
    'Bili TP/TT',
    'Kết quả MSCT/Siêu âm/MRI',
    'Chẩn đoán',
    'Phương pháp điều trị',
    'Bác sĩ thực hiện'
  ];
  const capcuuHeaders = [
    'Dấu thời gian',
    'Ngày làm thủ thuật',
    'Bác sĩ thực hiện',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Mã số hồ sơ/ Mã bệnh nhân',
    'Chẩn đoán',
    'Phương pháp điều trị'
  ];

  const ercpSheet = createFakeSheet(ercpHeaders);
  const capcuuSheet = createFakeSheet(capcuuHeaders);
  const ctx = createAppsScriptContext({
    sheetsById: {
      '1oWRURhpbdDEXiJZj_yePCMCA88LPKYpESyMQVqlYVys': ercpSheet,
      '15c1Wd-VS0VMQyuM_2bC7aQ9YwXfl8c1a3m1xRvijeFc': capcuuSheet
    }
  });

  // 1. ERCP Cap cuu overridden to shift 2026-12-15 (e.g. entered late on 2026-12-16)
  const ercpRes = ctx.submitCase_({
    procedureKey: 'ercp',
    shiftDate: '2026-12-15',
    fields: {
      'Ngày làm thủ thuật': '2026-12-15',
      'Chương trình hay cấp cứu': 'Cấp cứu',
      'Họ và Tên bệnh nhân': 'nguyen van dem',
      'Năm sinh': '1965',
      'Mã số hồ sơ/ Mã bệnh nhân': '26001122',
      'Triệu chứng lâm sàng': 'Đau hạ sườn phải',
      'Tiền căn': 'Không',
      'Bạch cầu': '14',
      'Bili TP/TT': '3.5 / 2.1',
      'Kết quả MSCT/Siêu âm/MRI': 'Sỏi OMC',
      'Chẩn đoán': 'Nhiễm trùng đường mật',
      'Phương pháp điều trị': 'ERCP - ES lấy sỏi ống mật chủ',
      'Bác sĩ thực hiện': 'BS Danh'
    }
  });

  assert.equal(ercpRes.ok, true);
  assert.equal(ercpRes.shiftDate, '2026-12-15');
  assert.equal(ercpRes.timestampAdjusted, true);
  assert.equal(ercpRes.timestamp, '16/12/2026 06:59:00');

  // 2. Can thiep cap cuu overridden to shift 2026-12-15
  const ccRes = ctx.submitCase_({
    procedureKey: 'capcuu',
    shiftDate: '2026-12-15',
    fields: {
      'Ngày làm thủ thuật': '2026-12-16',
      'Họ và Tên bệnh nhân': 'tran thi khuya',
      'Năm sinh': '1970',
      'Mã số hồ sơ/ Mã bệnh nhân': '26001133',
      'Chẩn đoán': 'XH tiêu hóa',
      'Phương pháp điều trị': 'Nội soi dạ dày kẹp clip cầm máu',
      'Bác sĩ thực hiện': 'BS Nhân'
    }
  });
  assert.equal(ccRes.ok, true);
  assert.equal(ccRes.shiftDate, '2026-12-15');
  assert.equal(ccRes.timestampAdjusted, true);

  // Verify getShiftData_ places both in 2026-12-15 shift and NOT 2026-12-16 shift
  const shift15 = ctx.getShiftData_('2026-12-15');
  assert.equal(shift15.ercpEmergency.length, 1);
  assert.equal(shift15.ercpEmergency[0].ten, 'NGUYEN VAN DEM');
  assert.equal(shift15.endoEmergency.length, 1);
  assert.equal(shift15.endoEmergency[0].ten, 'TRAN THI KHUYA');

  const shift16 = ctx.getShiftData_('2026-12-16');
  assert.equal(shift16.ercpEmergency.length, 0);
  assert.equal(shift16.endoEmergency.length, 0);

  // 3. Scheduled ERCP ignores shiftDate adjustment (filtered by Ngay lam thu thuat anyway)
  const progRes = ctx.submitCase_({
    procedureKey: 'ercp',
    shiftDate: '2026-12-15',
    fields: {
      'Ngày làm thủ thuật': '2026-12-15',
      'Chương trình hay cấp cứu': 'Chương trình',
      'Họ và Tên bệnh nhân': 'le van ct',
      'Năm sinh': '1980',
      'Mã số hồ sơ/ Mã bệnh nhân': '26001144',
      'Triệu chứng lâm sàng': 'Vàng da',
      'Tiền căn': 'Không',
      'Bạch cầu': '8',
      'Bili TP/TT': '2.0',
      'Kết quả MSCT/Siêu âm/MRI': 'Giãn OMC',
      'Chẩn đoán': 'Sỏi OMC',
      'Phương pháp điều trị': 'ERCP - ES lấy sỏi ống mật chủ'
    }
  });
  assert.equal(progRes.ok, true);
  assert.equal(progRes.timestampAdjusted, false);
});

test('index.html exposes #case-shift-box and shift override helper only for emergency ERCP and capcuu', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  assert.match(html, /id="case-shift-box"/);
  assert.match(html, /id="case-shift-date"/);

  const ctx = extractFrontendCaseHelpers();
  vm.runInContext(`
    activeCaseKey = 'ercp';
    caseFormValues = { 'Chương trình hay cấp cứu': 'Chương trình' };
    syncCaseShiftBox();
  `, ctx);
  assert.equal(ctx._els['case-shift-box'].style.display, 'none');

  vm.runInContext(`
    caseFormValues['Chương trình hay cấp cứu'] = 'Cấp cứu';
    syncCaseShiftBox();
  `, ctx);
  assert.notEqual(ctx._els['case-shift-box'].style.display, 'none');

  vm.runInContext(`
    activeCaseKey = 'capcuu';
    caseFormValues = {};
    syncCaseShiftBox();
  `, ctx);
  assert.notEqual(ctx._els['case-shift-box'].style.display, 'none');

  const morningShift = vm.runInContext(`getActiveShiftYmd(new Date('2026-12-16T06:30:00'))`, ctx);
  const daytimeShift = vm.runInContext(`getActiveShiftYmd(new Date('2026-12-16T08:30:00'))`, ctx);
  assert.equal(morningShift, '2026-12-15');
  assert.equal(daytimeShift, '2026-12-16');

  const noOverride = vm.runInContext(`
    activeCaseKey = 'ercp';
    caseFormValues = { 'Chương trình hay cấp cứu': 'Cấp cứu' };
    caseShiftOverrideYmd = '2026-12-16';
    getEffectiveSubmitShiftDate(new Date('2026-12-16T08:30:00'));
  `, ctx);
  assert.equal(noOverride, '');

  const withOverride = vm.runInContext(`
    caseShiftOverrideYmd = '2026-12-15';
    getEffectiveSubmitShiftDate(new Date('2026-12-16T08:30:00'));
  `, ctx);
  assert.equal(withOverride, '2026-12-15');
});

test('index.html supports stepping and choosing any earlier shift date in #case-shift-box', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  assert.match(html, /id="case-shift-presets"/);
  assert.match(html, /stepCaseShiftDate\(-1\)/);
  assert.match(html, /stepCaseShiftDate\(1\)/);

  const ctx = extractFrontendCaseHelpers();
  vm.runInContext(`
    activeCaseKey = 'ercp';
    caseFormValues = { 'Chương trình hay cấp cứu': 'Cấp cứu' };
    caseShiftOverrideYmd = '2026-12-15';
    stepCaseShiftDate(-1);
    stepCaseShiftDate(-1);
  `, ctx);

  assert.equal(ctx._els['case-shift-date'].value, '2026-12-13');
  assert.match(ctx._els['case-shift-presets'].innerHTML, /13\/12/);

  vm.runInContext(`
    stepCaseShiftDate(1);
    onCaseShiftDateChange('2026-12-10');
  `, ctx);
  assert.equal(ctx._els['case-shift-date'].value, '2026-12-10');
});

test('Code.gs submitCase_ sets plain text format "@" on WBC and Bili cells to avoid date auto-coercion', () => {
  const ercpHeaders = [
    'Dấu thời gian',
    'Ngày làm thủ thuật',
    'Chương trình hay cấp cứu',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Mã số hồ sơ/ Mã bệnh nhân',
    'Triệu chứng lâm sàng',
    'Tiền căn',
    'Bạch cầu',
    'Bili TP/TT',
    'Kết quả MSCT/Siêu âm/MRI',
    'Chẩn đoán',
    'Phương pháp điều trị',
    'Bác sĩ thực hiện'
  ];
  const ercpSheet = createFakeSheet(ercpHeaders);
  const ctx = createAppsScriptContext({
    sheetsById: {
      '1oWRURhpbdDEXiJZj_yePCMCA88LPKYpESyMQVqlYVys': ercpSheet
    }
  });

  const res = ctx.submitCase_({
    procedureKey: 'ercp',
    fields: {
      'Ngày làm thủ thuật': '2026-12-17',
      'Chương trình hay cấp cứu': 'Chương trình',
      'Họ và Tên bệnh nhân': 'Nguyen Van Test',
      'Năm sinh': '1965',
      'Mã số hồ sơ/ Mã bệnh nhân': '00261234',
      'Triệu chứng lâm sàng': 'Đau HSP',
      'Tiền căn': 'Không',
      'Bạch cầu': '11.8',
      'Bili TP/TT': '7/2',
      'Kết quả MSCT/Siêu âm/MRI': 'Giãn OMC',
      'Chẩn đoán': 'Sỏi OMC',
      'Phương pháp điều trị': 'ERCP - ES lấy sỏi ống mật chủ'
    }
  });

  assert.equal(res.ok, true);
  assert.equal(ercpSheet._formats[`${res.rowNumber},9`], '@', 'WBC cell must use plain text format "@"');
  assert.equal(ercpSheet._formats[`${res.rowNumber},10`], '@', 'Bili cell must use plain text format "@"');
  assert.equal(ercpSheet._formats[`${res.rowNumber},6`], '@', 'Ma HS cell must use plain text format "@"');
  assert.notEqual(ercpSheet._formats[`${res.rowNumber},5`], '@', '4-digit Nam sinh stays numeric for Tuoi formula');
});
