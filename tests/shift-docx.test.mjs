import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CODE_GS_PATH = path.join(ROOT, 'apps-script', 'Code.gs');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

function createFakeDocBody() {
  const paragraphs = [];
  const tables = [];
  let lastBodyParaItalic = false;

  function makeTextEditor(holder) {
    return {
      setBold(start, end, val) { holder.bold = val === undefined ? start : val; return this; },
      setItalic(start, end, val) {
        const nextVal = val === undefined ? !!start : !!val;
        holder.italic = nextVal;
        if (paragraphs.includes(holder)) lastBodyParaItalic = nextVal;
        return this;
      },
      setForegroundColor(c) { holder.foregroundColor = c; return this; },
      setFontSize() { return this; },
      setFontFamily() { return this; },
    };
  }

  function makeParagraph(text = '', inheritBodyItalic = false) {
    const p = {
      text: String(text),
      bold: false,
      italic: inheritBodyItalic ? lastBodyParaItalic : false,
      foregroundColor: null,
      fontSize: 11,
      alignment: null,
      getType: () => 'PARAGRAPH',
      asParagraph() { return this; },
      setAlignment(a) { this.alignment = a; return this; },
      setFontSize(s) { this.fontSize = s; return this; },
      setBold(b) { this.bold = b; return this; },
      setFontFamily() { return this; },
      setSpacingBefore() { return this; },
      setSpacingAfter() { return this; },
      editAsText() { return makeTextEditor(this); },
    };
    paragraphs.push(p);
    if (inheritBodyItalic) lastBodyParaItalic = p.italic;
    return p;
  }

  function makeTable(rowsData = []) {
    const tblObj = {
      rows: rowsData.map((r) =>
        r.map((cellTxt) => {
          const cellPara = makeParagraph(cellTxt);
          return {
            text: String(cellTxt),
            bgColor: null,
            getNumChildren: () => 1,
            getChild(idx) {
              if (idx !== 0) throw new Error('Index out of bounds');
              return cellPara;
            },
            editAsText() { return makeTextEditor(cellPara); },
            setBackgroundColor(c) { this.bgColor = c; return this; },
            setPaddingTop() { return this; },
            setPaddingBottom() { return this; },
            setPaddingLeft() { return this; },
            setPaddingRight() { return this; },
            setWidth() { return this; },
          };
        })
      ),
      borderWidth: 1,
      setBorderWidth(w) { this.borderWidth = w; return this; },
      setBorderColor() { return this; },
      getNumRows() { return this.rows.length; },
      getRow(i) {
        const rowCells = this.rows[i];
        return {
          getNumCells() { return rowCells.length; },
          getCell(j) { return rowCells[j]; },
        };
      },
    };
    tables.push(tblObj);
    return tblObj;
  }

  return {
    _paragraphs: paragraphs,
    _tables: tables,
    setMarginTop() {},
    setMarginBottom() {},
    setMarginLeft() {},
    setMarginRight() {},
    setPageWidth() {},
    setPageHeight() {},
    appendParagraph(txt) { return makeParagraph(txt, true); },
    appendTable(rowsData) { return makeTable(rowsData); },
    getAllText() {
      const pText = paragraphs.map((p) => p.text).join('\n');
      const tText = tables
        .map((t) => t.rows.map((r) => r.map((c) => c.text).join(' | ')).join('\n'))
        .join('\n');
      return `${pText}\n${tText}`;
    },
  };
}

function createShiftDocxContext({ ercpRows = [], ercpDisplayRows = null, endoRows = [] } = {}) {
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
    'Bác sĩ thực hiện',
  ];
  const endoHeaders = [
    'Dấu thời gian',
    'Ngày làm thủ thuật',
    'Bác sĩ thực hiện',
    'Họ và Tên bệnh nhân',
    'Năm sinh',
    'Mã số hồ sơ/ Mã bệnh nhân',
    'Chẩn đoán',
    'Phương pháp điều trị',
  ];

  const displayById = {
    '1oWRURhpbdDEXiJZj_yePCMCA88LPKYpESyMQVqlYVys': ercpDisplayRows
      ? [ercpHeaders, ...ercpDisplayRows]
      : null,
    '15c1Wd-VS0VMQyuM_2bC7aQ9YwXfl8c1a3m1xRvijeFc': null,
  };
  const sheetsById = {
    '1oWRURhpbdDEXiJZj_yePCMCA88LPKYpESyMQVqlYVys': [ercpHeaders, ...ercpRows],
    '15c1Wd-VS0VMQyuM_2bC7aQ9YwXfl8c1a3m1xRvijeFc': [endoHeaders, ...endoRows],
  };

  const createdDocs = [];
  const subFolders = {};
  const propsStore = { AUTH_SESSION_SECRET: 'test-secret-key' };

  const rootFolder = {
    getFoldersByName(name) {
      return {
        hasNext: () => Boolean(subFolders[name]),
        next: () => subFolders[name],
      };
    },
    createFolder(name) {
      const f = {
        _name: name,
        _files: [],
        getName: () => name,
        getUrl: () => `https://drive.google.com/drive/folders/sub-${encodeURIComponent(name)}`,
      };
      subFolders[name] = f;
      return f;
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
    encodeURIComponent,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (Object.prototype.hasOwnProperty.call(propsStore, k) ? propsStore[k] : null),
        setProperty: (k, v) => { propsStore[k] = String(v); },
      }),
    },
    Utilities: {
      getUuid: () => '11111111-2222-3333-4444-555555555555',
      computeHmacSha256Signature(data, key) {
        return [...crypto.createHmac('sha256', key).update(data, 'utf8').digest()];
      },
      base64EncodeWebSafe(input) {
        const buf = Array.isArray(input) ? Buffer.from(input) : Buffer.from(String(input), 'utf8');
        return buf.toString('base64url');
      },
      base64DecodeWebSafe(b64) {
        return [...Buffer.from(b64, 'base64url')];
      },
      newBlob(bytes) {
        return { getDataAsString: () => Buffer.from(bytes).toString('utf8') };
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
        if (fmt === 'dd-MM-yyyy') return `${day}-${m}-${y}`;
        if (fmt === 'HH:mm dd/MM') return `${hh}:${mi} ${day}/${m}`;
        if (fmt === 'dd/MM/yyyy HH:mm:ss') return `${day}/${m}/${y} ${hh}:${mi}:${ss}`;
        if (fmt === 'yyyy') return String(y);
        return dt.toISOString();
      },
    },
    SpreadsheetApp: {
      openById(id) {
        const values = sheetsById[id];
        if (!values) throw new Error(`Unknown sheet ${id}`);
        const dispValues = displayById[id];
        const sheet = {
          getDataRange: () => {
            const range = { getValues: () => values };
            if (dispValues) range.getDisplayValues = () => dispValues;
            return range;
          },
        };
        return {
          getSheetByName: () => sheet,
          getSheets: () => [sheet],
        };
      },
    },
    DocumentApp: {
      HorizontalAlignment: { LEFT: 'LEFT', CENTER: 'CENTER', RIGHT: 'RIGHT' },
      ElementType: { PARAGRAPH: 'PARAGRAPH', LIST_ITEM: 'LIST_ITEM', TABLE: 'TABLE' },
      create(title) {
        const body = createFakeDocBody();
        const docId = `doc-${createdDocs.length + 1}`;
        const doc = {
          _title: title,
          _id: docId,
          _body: body,
          _saved: false,
          _movedTo: null,
          getId: () => docId,
          getUrl: () => `https://docs.google.com/document/d/${docId}/edit`,
          getBody: () => body,
          saveAndClose() { this._saved = true; },
        };
        createdDocs.push(doc);
        return doc;
      },
    },
    DriveApp: {
      getFolderById(id) {
        if (id === '11EtXK6sHWeBV2mAIzb_qFhXnUU8G03_F') return rootFolder;
        if (id === '1RX4g1P61gFmT7Dm8oMIK6T5qZ4kQZAoy') {
          if (!subFolders[id]) {
            subFolders[id] = {
              _files: [],
              getName: () => 'Báo cáo ERCP theo ngày',
              getUrl: () => `https://drive.google.com/drive/folders/${id}`,
            };
          }
          return subFolders[id];
        }
        throw new Error(`Unknown folder ${id}`);
      },
      getFileById(docId) {
        const doc = createdDocs.find((d) => d._id === docId);
        return {
          moveTo(folder) {
            if (doc) doc._movedTo = folder.getName();
            if (folder._files) folder._files.push(docId);
          },
        };
      },
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(text) {
        return { _text: text, setMimeType() { return this; } };
      },
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  };

  const src = fs.readFileSync(CODE_GS_PATH, 'utf8');
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const exports = vm.runInContext('({ CONFIG })', ctx);
  ctx.CONFIG = exports.CONFIG;
  ctx._createdDocs = createdDocs;
  ctx._subFolders = subFolders;
  return ctx;
}

test('Code.gs doPost requires auth for exportShiftDocx and creates formatted A4 Google Doc + .docx link', () => {
  const ctx = createShiftDocxContext({
    endoRows: [
      ['15/12/2026 21:10:00', '15/12/2026', 'BS Nhân', 'nguyễn văn a', '1968', '26001001', 'XHTH trên', 'Kẹp clip cầm máu'],
      ['16/12/2026 08:30:00', '16/12/2026', 'BS Sang', 'trần văn ngoài tua', '1975', '26009999', 'Loét dạ dày', 'Chích'],
    ],
    ercpRows: [
      ['16/12/2026 01:45:00', '16/12/2026', 'Cấp cứu', 'lê thị b', '1959', '26002002', 'Đau HSP, sốt', 'Sỏi túi mật', '16.2', '4.1/2.8', 'Sỏi OMC 12mm', 'Nhiễm trùng đường mật', 'ERCP - ES lấy sỏi', 'BS Danh'],
      ['15/12/2026 10:00:00', '15/12/2026', 'Chương trình', 'phạm văn chương trình', '1980', '26003003', 'Vàng da', 'Không', '8.0', '2.0', 'Giãn OMC', 'Sỏi OMC', 'ERCP', 'BS Khôi'],
    ],
  });

  // 1. Unauthenticated request blocked
  const unauth = JSON.parse(ctx.doPost({
    postData: { contents: JSON.stringify({ action: 'exportShiftDocx', shiftDate: '2026-12-15' }) },
  })._text);
  assert.equal(unauth.ok, false);
  assert.equal(unauth.code, 'AUTH_REQUIRED');

  // 2. Authenticated exportShiftDocx
  const token = ctx.signSessionPayload_({
    email: 'nhanthu0165@gmail.com',
    name: 'BS Nhan',
    exp: Date.now() + 600000,
  });
  const res = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: 'exportShiftDocx',
        token,
        shiftDate: '2026-12-15',
        doctorOnCall: 'BS Cao Nhân',
      }),
    },
  })._text);

  assert.equal(res.ok, true);
  assert.equal(res.endoCount, 1);
  assert.equal(res.ercpCount, 1);
  assert.equal(res.totalCount, 2);
  assert.equal(res.doctorOnCall, 'BS Cao Nhân');
  assert.match(res.docUrl, /^https:\/\/docs\.google\.com\/document\/d\/doc-1\/edit/);
  assert.equal(res.docxDownloadUrl, 'https://docs.google.com/document/d/doc-1/export?format=docx');
  assert.equal(res.folderName, 'Báo cáo trực DOCX theo ngày');
  assert.equal(ctx._createdDocs.length, 1);

  const doc = ctx._createdDocs[0];
  assert.equal(doc._saved, true);
  assert.equal(doc._movedTo, 'Báo cáo trực DOCX theo ngày');

  const fullText = doc._body.getAllText();
  assert.match(fullText, /BỆNH VIỆN BÌNH DÂN/);
  assert.match(fullText, /KHOA NỘI SOI TIÊU HÓA/);
  assert.match(fullText, /CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM/);
  assert.match(fullText, /BÁO CÁO TUA TRỰC/);
  assert.match(fullText, /07h 15\/12\/2026 - 07h 16\/12\/2026/);
  assert.match(fullText, /NGUYỄN VĂN A/);
  assert.doesNotMatch(fullText, /ngoài tua/i);
  assert.match(fullText, /LÊ THỊ B/);
  assert.doesNotMatch(fullText, /CHƯƠNG TRÌNH/);
  assert.match(fullText, /Bác sĩ trực: BS Cao Nhân/);
  assert.doesNotMatch(fullText, /BÁC SĨ TRỰC/);
  assert.doesNotMatch(fullText, /Ký và ghi rõ họ tên/);

  // Automatic black text: no colored foreground overrides on any paragraph
  const coloredParas = doc._body._paragraphs.filter((p) => p.foregroundColor !== null);
  assert.equal(coloredParas.length, 0, 'Shift DOCX must use automatic black text with no foregroundColor overrides');

  // Neutral grayscale table header (#f3f4f6) instead of blue/teal
  const summaryHeaderCell = doc._body._tables[1].rows[0][0];
  assert.equal(summaryHeaderCell.bgColor, '#f3f4f6');
  assert.match(fullText, /TP\. Hồ Chí Minh, ngày \d{2} tháng \d{2} năm \d{4}/);
});

test('Code.gs exportShiftDocx_ resets italic style on ERCP emergency section when Endo emergency is 0', () => {
  const ctx = createShiftDocxContext({
    endoRows: [],
    ercpRows: [
      ['16/12/2026 01:45:00', '16/12/2026', 'Cấp cứu', 'lê thị b', '1959', '26002002', 'Đau HSP, sốt', 'Sỏi túi mật', '16.2', '4.1/2.8', 'Sỏi OMC 12mm', 'Nhiễm trùng đường mật', 'ERCP - ES lấy sỏi', 'BS Đức'],
    ],
  });

  const res = ctx.exportShiftDocx_('2026-12-15', 'BS Đức');
  assert.equal(res.ok, true);
  assert.equal(res.endoCount, 0);
  assert.equal(res.ercpCount, 1);

  const paras = ctx._createdDocs[0]._body._paragraphs;
  const emptyEndoPara = paras.find((p) => p.text.includes('Không có ca nội soi can thiệp cấp cứu'));
  assert.equal(emptyEndoPara.italic, true);

  const ercpParas = paras.filter((p) =>
    /III\. ERCP CẤP CỨU|LÊ THỊ B|Triệu chứng|Tiền căn|Cận lâm sàng|WBC|Bilirubin|Chẩn đoán|Phương pháp điều trị|Bác sĩ thực hiện/.test(p.text)
  );
  assert.ok(ercpParas.length >= 8);
  for (const p of ercpParas) {
    assert.equal(p.italic, false, `ERCP paragraph unexpectedly italic: "${p.text}"`);
  }
});

test('Code.gs exportShiftDocx_ handles zero emergency cases gracefully', () => {
  const ctx = createShiftDocxContext();
  const res = ctx.exportShiftDocx_('2026-12-15', '');
  assert.equal(res.ok, true);
  assert.equal(res.endoCount, 0);
  assert.equal(res.ercpCount, 0);
  assert.equal(res.totalCount, 0);
  assert.equal(res.doctorOnCall, 'Chưa phân công');

  const fullText = ctx._createdDocs[0]._body.getAllText();
  assert.match(fullText, /Không có ca nội soi can thiệp cấp cứu/);
  assert.match(fullText, /Không có ca ERCP cấp cứu/);
});

test('index.html includes Xuất báo cáo trực (.docx) button and handleExportShiftDocx handler', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  assert.match(html, /id="btn-export-shift-docx"/);
  assert.match(html, /function handleExportShiftDocx/);
  assert.match(html, /action:\s*"exportShiftDocx"/);
  assert.match(html, /docxDownloadUrl/);
});

test('Code.gs guards against unsupported TableCell.getParagraphs() and colored headings in shift DOCX', () => {
  const codeSrc = fs.readFileSync(CODE_GS_PATH, 'utf8');
  assert.doesNotMatch(codeSrc, /\.getParagraphs\s*\(/, 'TableCell.getParagraphs() does not exist in Google Apps Script');
  assert.match(codeSrc, /function getCellParagraphs_\(/);
  assert.match(codeSrc, /text\.setItalic\(\s*!!o\.italic\s*\)/, 'styleParagraphText_ must unconditionally reset italic');

  const fnMatch = codeSrc.match(/function createShiftReportDoc_[\s\S]*?\n\}/);
  assert.ok(fnMatch, 'createShiftReportDoc_ must exist');
  assert.doesNotMatch(fnMatch[0], /\bcolor\s*:/, 'Shift DOCX must keep automatic black text without color overrides');
  assert.doesNotMatch(fnMatch[0], /setForegroundColor/, 'Shift DOCX must keep automatic black text without setForegroundColor');
});

test('Code.gs exportErcpReports_ and getShiftData_ recover date-coerced WBC and Bili values instead of dd/MM/yyyy', () => {
  const ctxWithDisplay = createShiftDocxContext({
    ercpRows: [
      [
        '17/12/2026 09:00:00',
        new Date('2026-12-17T00:00:00+07:00'),
        'Chương trình',
        'nguyen van wbc',
        '1965',
        '26003001',
        'Đau HSP',
        'Không',
        new Date('2026-08-11T00:00:00+07:00'),
        new Date('2026-02-07T00:00:00+07:00'),
        'Giãn OMC',
        'Sỏi OMC',
        'ERCP - ES lấy sỏi',
        'BS Đức',
      ],
      [
        '17/12/2026 21:15:00',
        new Date('2026-12-17T00:00:00+07:00'),
        'Cấp cứu',
        'tran thi dd',
        '1970',
        '26003002',
        'Sốt, vàng da',
        'Không',
        new Date('2026-07-04T00:00:00+07:00'),
        '59/44',
        'Sỏi kẹt đoạn cuối OMC',
        'Nhiễm trùng đường mật',
        'ERCP dẫn lưu',
        'BS Hùng',
      ],
    ],
    ercpDisplayRows: [
      [
        '17/12/2026 09:00:00',
        '17/12/2026',
        'Chương trình',
        'nguyen van wbc',
        '1965',
        '26003001',
        'Đau HSP',
        'Không',
        '11.8',
        '7/2',
        'Giãn OMC',
        'Sỏi OMC',
        'ERCP - ES lấy sỏi',
        'BS Đức',
      ],
      [
        '17/12/2026 21:15:00',
        '17/12/2026',
        'Cấp cứu',
        'tran thi dd',
        '1970',
        '26003002',
        'Sốt, vàng da',
        'Không',
        '04.07',
        '59/44',
        'Sỏi kẹt đoạn cuối OMC',
        'Nhiễm trùng đường mật',
        'ERCP dẫn lưu',
        'BS Hùng',
      ],
    ],
  });

  const ercpRes = ctxWithDisplay.exportErcpReports_('2026-12-17', 'all');
  assert.equal(ercpRes.ok, true);
  assert.equal(ercpRes.files.length, 2);
  const fullDocText = ctxWithDisplay._createdDocs.map((d) => d._body.getAllText()).join('\n');
  assert.match(fullDocText, /- WBC: 11\.8/);
  assert.match(fullDocText, /- Bilirubin TP\/TT: 7\/2/);
  assert.match(fullDocText, /- WBC: 04\.07/);
  assert.doesNotMatch(fullDocText, /11\/08\/2026/);
  assert.doesNotMatch(fullDocText, /07\/02\/2026/);
  assert.doesNotMatch(fullDocText, /04\/07\/2026/);

  const shiftRes = ctxWithDisplay.getShiftData_('2026-12-17');
  assert.equal(shiftRes.ercpEmergency[0].wbc, '04.07');

  // Fallback when display shows full dd/MM/yyyy date format (e.g. mm-dd-yy cell) or getDisplayValues unavailable
  const ctxFallback = createShiftDocxContext({
    ercpRows: [
      [
        '17/12/2026 10:00:00',
        new Date('2026-12-17T00:00:00+07:00'),
        'Chương trình',
        'pham van fallback',
        '1960',
        '26003003',
        'Vàng da',
        'Không',
        new Date('2026-09-12T00:00:00+07:00'),
        new Date('2026-05-08T00:00:00+07:00'),
        'Giãn OMC',
        'Sỏi OMC',
        'ERCP',
        'BS Đức',
      ],
    ],
    ercpDisplayRows: [
      [
        '17/12/2026 10:00:00',
        '17/12/2026',
        'Chương trình',
        'pham van fallback',
        '1960',
        '26003003',
        'Vàng da',
        'Không',
        '12/09/2026',
        '08/05/2026',
        'Giãn OMC',
        'Sỏi OMC',
        'ERCP',
        'BS Đức',
      ],
    ],
  });
  const fbRes = ctxFallback.exportErcpReports_('2026-12-17', 'chuongtrinh');
  assert.equal(fbRes.files.length, 1);
  const fbText = ctxFallback._createdDocs[0]._body.getAllText();
  assert.match(fbText, /- WBC: 12\.9/);
  assert.match(fbText, /- Bilirubin TP\/TT: 8\/5/);
});
