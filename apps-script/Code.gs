/**
 * Google Apps Script Web App - Khoa Nội soi Tiêu hóa
 * Chức năng:
 *  1. Lấy dữ liệu tua trực (07:00 ngày D -> 07:00 ngày D+1) từ sheet Báo cáo ERCP & Nội soi cấp cứu
 *  2. Lưu file báo cáo trực .pptx vào thư mục con riêng trên Google Drive
 *  3. Xuất báo cáo ERCP (Google Docs + link tải .docx) vào thư mục Báo cáo ERCP theo ngày
 *
 * Triển khai: Deploy > New deployment > Web app
 *  - Execute as: Me (tài khoản Google quản lý dữ liệu khoa)
 *  - Who has access: Anyone (hoặc Anyone within organization nếu dùng Workspace nội bộ)
 */

const CONFIG = {
  SCHEDULE_SPREADSHEET_ID: '1P8Gj1p2tKNJDISZdwJn-PRFrW9snnYK0qWrDmgT3efA',
  SCHEDULE_SHEET_NAME: 'Câu trả lời biểu mẫu 3',
  ERCP_SPREADSHEET_ID: '1oWRURhpbdDEXiJZj_yePCMCA88LPKYpESyMQVqlYVys',
  ENDO_EMERGENCY_SPREADSHEET_ID: '15c1Wd-VS0VMQyuM_2bC7aQ9YwXfl8c1a3m1xRvijeFc',
  DATA_SHEET_NAME: 'Câu trả lời biểu mẫu 1',
  PROJECT_ROOT_FOLDER_ID: '11EtXK6sHWeBV2mAIzb_qFhXnUU8G03_F',
  PPTX_SUBFOLDER_NAME: 'Báo cáo trực PPTX theo ngày',
  ERCP_DOCS_FOLDER_ID: '1RX4g1P61gFmT7Dm8oMIK6T5qZ4kQZAoy',
  TIMEZONE: 'Asia/Ho_Chi_Minh'
};

function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = (params.action || 'ping').trim();

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        service: 'khoanoisoitieuhoabd-apps-script',
        timezone: CONFIG.TIMEZONE
      });
    }

    if (action === 'getShiftData') {
      const shiftDate = params.shiftDate || formatYmd_(new Date());
      return jsonResponse(getShiftData_(shiftDate));
    }

    if (action === 'getSchedule') {
      return jsonResponse(getScheduleData_());
    }

    return jsonResponse({ ok: false, error: 'Unsupported GET action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Empty request body' });
    }
    const payload = JSON.parse(e.postData.contents);
    const action = (payload.action || '').trim();

    if (action === 'savePptx') {
      return jsonResponse(savePptxToDrive_(payload.fileName, payload.base64Data));
    }

    if (action === 'exportErcp') {
      const shiftDate = payload.shiftDate || formatYmd_(new Date());
      const mode = payload.mode || 'all';
      return jsonResponse(exportErcpReports_(shiftDate, mode));
    }

    if (action === 'getShiftData') {
      const shiftDate = payload.shiftDate || formatYmd_(new Date());
      return jsonResponse(getShiftData_(shiftDate));
    }

    return jsonResponse({ ok: false, error: 'Unsupported POST action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Chuẩn hóa chuỗi ngày (YYYY-MM-DD hoặc dd/MM/yyyy) về mốc tua trực 07:00 D -> 07:00 D+1 (+07:00)
 */
function buildShiftWindow_(dateInput) {
  const s = (dateInput || '').toString().trim();
  let y, m, d;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const parts = s.split('-');
    y = parts[0]; m = parts[1]; d = parts[2];
  } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    const parts = s.split('/');
    d = parts[0].padStart(2, '0');
    m = parts[1].padStart(2, '0');
    y = parts[2];
  } else {
    const today = formatYmd_(new Date()).split('-');
    y = today[0]; m = today[1]; d = today[2];
  }

  const start = new Date(`${y}-${m}-${d}T07:00:00+07:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  const startDmy = Utilities.formatDate(start, CONFIG.TIMEZONE, 'dd/MM/yyyy');
  const endDmy = Utilities.formatDate(end, CONFIG.TIMEZONE, 'dd/MM/yyyy');
  const startDash = Utilities.formatDate(start, CONFIG.TIMEZONE, 'dd-MM-yyyy');

  return {
    ymd: `${y}-${m}-${d}`,
    start,
    end,
    startDmy,
    endDmy,
    startDash,
    shiftRangePpt: `07H ${startDmy} - 07H ${endDmy}`,
    shiftRangeDoc: `07h ${startDmy} - 07h ${endDmy}`
  };
}

function formatYmd_(date) {
  return Utilities.formatDate(date, CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

function parseDateValue_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  if (typeof val === 'string') {
    const s = val.trim();
    if (!s) return null;
    // dd/MM/yyyy HH:mm:ss hoặc dd/MM/yyyy
    const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/);
    if (m) {
      const dd = m[1].padStart(2, '0');
      const mm = m[2].padStart(2, '0');
      const yyyy = m[3];
      const hh = (m[4] || '00').padStart(2, '0');
      const mi = (m[5] || '00').padStart(2, '0');
      const ss = (m[6] || '00').padStart(2, '0');
      return new Date(`${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}+07:00`);
    }
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

function findColumnIndex_(headers, keywords) {
  for (let i = 0; i < headers.length; i++) {
    const h = (headers[i] || '').toString().trim().toLowerCase();
    for (let k = 0; k < keywords.length; k++) {
      if (h.includes(keywords[k])) return i;
    }
  }
  return -1;
}

function mapColumns_(headers) {
  return {
    timestamp: findColumnIndex_(headers, ['dấu thời gian', 'timestamp']),
    ngay: findColumnIndex_(headers, ['ngày làm thủ thuật', 'ngày']),
    loai: findColumnIndex_(headers, ['chương trình hay cấp cứu', 'phân loại', 'loại ca']),
    ten: findColumnIndex_(headers, ['họ và tên', 'tên bệnh nhân', 'họ tên']),
    namsinh: findColumnIndex_(headers, ['năm sinh']),
    tuoi: findColumnIndex_(headers, ['tuổi']),
    mahs: findColumnIndex_(headers, ['mã số hồ sơ', 'mã hồ sơ', 'mã bn', 'mã số']),
    lamsang: findColumnIndex_(headers, ['triệu chứng', 'lâm sàng']),
    tiencan: findColumnIndex_(headers, ['tiền căn']),
    wbc: findColumnIndex_(headers, ['bạch cầu', 'wbc']),
    bili: findColumnIndex_(headers, ['bili', 'bilirubin']),
    clskhac: findColumnIndex_(headers, ['kết quả khác', 'xét nghiệm khác']),
    hinhanh: findColumnIndex_(headers, ['msct', 'siêu âm', 'mri', 'hình ảnh']),
    chandoan: findColumnIndex_(headers, ['chẩn đoán']),
    dieutri: findColumnIndex_(headers, ['phương pháp', 'điều trị', 'can thiệp']),
    bacsi: findColumnIndex_(headers, ['bác sĩ', 'bs thực hiện', 'người thực hiện'])
  };
}

function cellText_(row, idx, fallback) {
  if (idx === -1 || idx >= row.length) return fallback || '';
  const v = row[idx];
  if (v === null || v === undefined) return fallback || '';
  if (v instanceof Date) return Utilities.formatDate(v, CONFIG.TIMEZONE, 'dd/MM/yyyy');
  const s = v.toString().trim();
  return s || (fallback || '');
}

function computeAge_(namSinhStr, tuoiStr) {
  if (tuoiStr) return tuoiStr;
  const yr = parseInt(namSinhStr, 10);
  if (!isNaN(yr) && yr > 1900 && yr <= 2100) {
    const curYear = parseInt(Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy'), 10);
    return String(curYear - yr);
  }
  return '';
}

function readSheetRows_(spreadsheetId) {
  const ss = SpreadsheetApp.openById(spreadsheetId);
  const sheet = ss.getSheetByName(CONFIG.DATA_SHEET_NAME) || ss.getSheets()[0];
  const values = sheet.getDataRange().getValues();
  if (!values || values.length < 2) return { col: {}, rows: [] };
  return {
    col: mapColumns_(values[0]),
    rows: values.slice(1)
  };
}

function isInShiftWindow_(row, col, win) {
  const ts = col.timestamp !== -1 ? parseDateValue_(row[col.timestamp]) : null;
  if (ts) {
    return ts.getTime() >= win.start.getTime() && ts.getTime() < win.end.getTime();
  }
  // Fallback nếu không có Timestamp: kiểm tra cột Ngày làm thủ thuật trùng ngày bắt đầu tua
  const procDate = col.ngay !== -1 ? parseDateValue_(row[col.ngay]) : null;
  if (procDate) {
    return Utilities.formatDate(procDate, CONFIG.TIMEZONE, 'dd/MM/yyyy') === win.startDmy;
  }
  return false;
}

function formatTimeHmDm_(row, col) {
  const ts = col.timestamp !== -1 ? parseDateValue_(row[col.timestamp]) : null;
  if (!ts) return '';
  return Utilities.formatDate(ts, CONFIG.TIMEZONE, 'HH:mm dd/MM');
}

function getShiftData_(shiftDateInput) {
  const win = buildShiftWindow_(shiftDateInput);

  // 1. Đọc ERCP cấp cứu trong tua 07:00 D -> 07:00 D+1
  const ercpData = readSheetRows_(CONFIG.ERCP_SPREADSHEET_ID);
  const ercpEmergency = [];
  const doctorSet = {};
  const ercpDoctors = [];

  ercpData.rows.forEach(row => {
    const ten = cellText_(row, ercpData.col.ten, '');
    if (!ten) return;
    if (!isInShiftWindow_(row, ercpData.col, win)) return;

    const loai = cellText_(row, ercpData.col.loai, '').toLowerCase();
    if (!loai.includes('cấp cứu')) return;

    const namsinh = cellText_(row, ercpData.col.namsinh, '');
    const tuoi = computeAge_(namsinh, cellText_(row, ercpData.col.tuoi, ''));
    const bacsi = cellText_(row, ercpData.col.bacsi, '');
    if (bacsi && !doctorSet[bacsi]) {
      doctorSet[bacsi] = true;
      ercpDoctors.push(bacsi);
    }

    ercpEmergency.push({
      thoiGian: formatTimeHmDm_(row, ercpData.col),
      ten: ten.toUpperCase(),
      namsinh,
      tuoi,
      mahs: cellText_(row, ercpData.col.mahs, ''),
      lamsang: cellText_(row, ercpData.col.lamsang, 'Không ghi nhận'),
      tiencan: cellText_(row, ercpData.col.tiencan, 'Chưa ghi nhận'),
      wbc: cellText_(row, ercpData.col.wbc, 'Chưa có'),
      bili: cellText_(row, ercpData.col.bili, 'Chưa có'),
      clskhac: cellText_(row, ercpData.col.clskhac, ''),
      hinhanh: cellText_(row, ercpData.col.hinhanh, 'Chưa có'),
      chandoan: cellText_(row, ercpData.col.chandoan, ''),
      dieutri: cellText_(row, ercpData.col.dieutri, ''),
      bacsi
    });
  });

  // 2. Đọc Nội soi can thiệp cấp cứu trong tua 07:00 D -> 07:00 D+1
  const endoData = readSheetRows_(CONFIG.ENDO_EMERGENCY_SPREADSHEET_ID);
  const endoEmergency = [];

  endoData.rows.forEach(row => {
    const ten = cellText_(row, endoData.col.ten, '');
    if (!ten) return;
    if (!isInShiftWindow_(row, endoData.col, win)) return;

    endoEmergency.push({
      thoiGian: formatTimeHmDm_(row, endoData.col),
      ten: ten.toUpperCase(),
      mahs: cellText_(row, endoData.col.mahs, ''),
      namsinh: cellText_(row, endoData.col.namsinh, ''),
      chandoan: cellText_(row, endoData.col.chandoan, ''),
      dieutri: cellText_(row, endoData.col.dieutri, ''),
      bacsi: cellText_(row, endoData.col.bacsi, '')
    });
  });

  return {
    ok: true,
    shiftDate: win.startDmy,
    shiftDateYmd: win.ymd,
    shiftRangePpt: win.shiftRangePpt,
    shiftRangeDoc: win.shiftRangeDoc,
    suggestedDoctor: ercpDoctors.join(', '),
    ercpEmergency,
    endoEmergency
  };
}

function getOrCreatePptxSubfolder_() {
  const rootFolder = DriveApp.getFolderById(CONFIG.PROJECT_ROOT_FOLDER_ID);
  const existing = rootFolder.getFoldersByName(CONFIG.PPTX_SUBFOLDER_NAME);
  return existing.hasNext() ? existing.next() : rootFolder.createFolder(CONFIG.PPTX_SUBFOLDER_NAME);
}

function savePptxToDrive_(fileName, base64Data) {
  if (!base64Data) {
    return { ok: false, error: 'Thiếu dữ liệu file PPTX' };
  }
  const safeName = (fileName || ('Bao-cao-truc-' + formatYmd_(new Date()) + '.pptx')).replace(/[\\/:*?"<>|]/g, '-');
  const folder = getOrCreatePptxSubfolder_();
  const bytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(
    bytes,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    safeName
  );
  const file = folder.createFile(blob);

  return {
    ok: true,
    fileId: file.getId(),
    fileName: file.getName(),
    fileUrl: file.getUrl(),
    folderName: folder.getName(),
    folderUrl: folder.getUrl()
  };
}

/**
 * Xuất báo cáo ERCP theo mẫu chuẩn hiện hành (Google Docs + link tải .docx)
 */
function exportErcpReports_(shiftDateInput, mode) {
  const win = buildShiftWindow_(shiftDateInput);
  const ercpData = readSheetRows_(CONFIG.ERCP_SPREADSHEET_ID);
  const col = ercpData.col;

  const capCuuList = [];
  const chuongTrinhList = [];

  ercpData.rows.forEach(row => {
    const ten = cellText_(row, col.ten, '');
    if (!ten) return;

    const loai = cellText_(row, col.loai, '').toLowerCase();
    const isEmergency = loai.includes('cấp cứu');

    const namsinh = cellText_(row, col.namsinh, '');
    const caInfo = {
      thoiGian: formatTimeHmDm_(row, col),
      ten: ten.toUpperCase(),
      namsinh,
      tuoi: computeAge_(namsinh, cellText_(row, col.tuoi, '')),
      mahs: cellText_(row, col.mahs, ''),
      lamsang: cellText_(row, col.lamsang, 'Không ghi nhận'),
      tiencan: cellText_(row, col.tiencan, 'Chưa ghi nhận'),
      wbc: cellText_(row, col.wbc, 'Chưa có'),
      bili: cellText_(row, col.bili, 'Chưa có'),
      clskhac: cellText_(row, col.clskhac, ''),
      hinhanh: cellText_(row, col.hinhanh, 'Chưa có'),
      chandoan: cellText_(row, col.chandoan, ''),
      dieutri: cellText_(row, col.dieutri, '')
    };

    if (isEmergency) {
      if (isInShiftWindow_(row, col, win)) {
        capCuuList.push(caInfo);
      }
    } else {
      const procDate = col.ngay !== -1 ? parseDateValue_(row[col.ngay]) : null;
      const strNgay = procDate ? Utilities.formatDate(procDate, CONFIG.TIMEZONE, 'dd/MM/yyyy') : cellText_(row, col.ngay, '');
      if (strNgay === win.startDmy) {
        chuongTrinhList.push(caInfo);
      }
    }
  });

  const folder = DriveApp.getFolderById(CONFIG.ERCP_DOCS_FOLDER_ID);
  const createdFiles = [];

  if ((mode === 'all' || mode === 'capcuu') && capCuuList.length > 0) {
    const docTitle = `${win.startDash} - ERCP CẤP CỨU (TUA TRỰC)`;
    const doc = createErcpDoc_(docTitle, 'ERCP CẤP CỨU', `TUA TRỰC: ${win.shiftRangeDoc}`, capCuuList, folder, true);
    createdFiles.push({
      title: docTitle,
      type: 'Cấp cứu (tua trực)',
      count: capCuuList.length,
      docId: doc.getId(),
      docUrl: doc.getUrl(),
      docxDownloadUrl: `https://docs.google.com/document/d/${doc.getId()}/export?format=docx`
    });
  }

  if ((mode === 'all' || mode === 'chuongtrinh') && chuongTrinhList.length > 0) {
    const docTitle = `${win.startDash} - ERCP CHƯƠNG TRÌNH`;
    const doc = createErcpDoc_(docTitle, 'ERCP CHƯƠNG TRÌNH', `NGÀY ${win.startDmy}`, chuongTrinhList, folder, false);
    createdFiles.push({
      title: docTitle,
      type: 'Chương trình',
      count: chuongTrinhList.length,
      docId: doc.getId(),
      docUrl: doc.getUrl(),
      docxDownloadUrl: `https://docs.google.com/document/d/${doc.getId()}/export?format=docx`
    });
  }

  return {
    ok: true,
    shiftDate: win.startDmy,
    shiftRangeDoc: win.shiftRangeDoc,
    folderUrl: folder.getUrl(),
    files: createdFiles
  };
}

function createErcpDoc_(docTitle, headerTitle, subTitle, danhSachCa, folder, includeTimestamp) {
  const doc = DocumentApp.create(docTitle);
  const body = doc.getBody();

  const pTitle = body.appendParagraph(headerTitle);
  pTitle.setFontSize(16);
  pTitle.setBold(true);
  pTitle.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  pTitle.setFontFamily('Arial');

  const pSub = body.appendParagraph(subTitle);
  pSub.setFontSize(12);
  pSub.setBold(true);
  pSub.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  pSub.setFontFamily('Arial');
  body.appendParagraph('');

  danhSachCa.forEach((ca, idx) => {
    const timeSuffix = (includeTimestamp && ca.thoiGian) ? `   [Lúc ${ca.thoiGian}]` : '';
    const pHeader = body.appendParagraph(
      `${idx + 1}. ${ca.ten}    ${ca.namsinh} (${ca.tuoi} tuổi) - Mã HS: ${ca.mahs}${timeSuffix}`
    );
    pHeader.setFontSize(11);
    pHeader.editAsText().setBold(true);

    appendLabeledLine_(body, '   Triệu chứng lâm sàng: ', ca.lamsang);
    appendLabeledLine_(body, '   Tiền căn: ', ca.tiencan);

    const pCls = body.appendParagraph('   Cận lâm sàng:');
    pCls.editAsText().setBold(true);
    appendLabeledLine_(body, '      - WBC: ', ca.wbc);
    appendLabeledLine_(body, '      - Bilirubin TP/TT: ', ca.bili);
    if (ca.clskhac) {
      appendLabeledLine_(body, '      - Kết quả khác: ', ca.clskhac);
    }
    appendLabeledLine_(body, '      - MSCT / Siêu âm: ', ca.hinhanh);

    appendLabeledLine_(body, '   Chẩn đoán: ', ca.chandoan);
    appendLabeledLine_(body, '   Phương pháp điều trị: ', ca.dieutri);

    const pDiv = body.appendParagraph('--------------------------------------------------------------------------------');
    pDiv.editAsText().setBold(false);
  });

  doc.saveAndClose();
  DriveApp.getFileById(doc.getId()).moveTo(folder);
  return doc;
}

function appendLabeledLine_(body, label, value) {
  const p = body.appendParagraph(label + value);
  const text = p.editAsText();
  text.setBold(false);
  text.setBold(0, label.length - 1, true);
}

/**
 * Đọc toàn bộ lịch thủ thuật từ tab "Câu trả lời biểu mẫu 3" để hiển thị bảng trên web
 */
function getScheduleData_() {
  const ss = SpreadsheetApp.openById(CONFIG.SCHEDULE_SPREADSHEET_ID);
  const sheet = ss.getSheetByName(CONFIG.SCHEDULE_SHEET_NAME) || ss.getSheets()[0];
  const values = sheet.getDataRange().getValues();
  if (!values || values.length < 2) {
    return { ok: true, items: [] };
  }

  const headers = values[0];
  const col = {
    ngayHen: findColumnIndex_(headers, ['ngày hẹn', 'ngày']),
    ten: findColumnIndex_(headers, ['họ và tên', 'tên bệnh nhân', 'họ tên']),
    namsinh: findColumnIndex_(headers, ['năm sinh']),
    mahs: findColumnIndex_(headers, ['mã số hồ sơ', 'mã hồ sơ', 'mã số']),
    khoa: findColumnIndex_(headers, ['khoa']),
    phuongPhap: findColumnIndex_(headers, ['phương pháp']),
    bacSi: findColumnIndex_(headers, ['bác sĩ', 'bs thực hiện'])
  };

  const items = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const ten = cellText_(row, col.ten, '');
    if (!ten) continue;

    const rawDate = col.ngayHen !== -1 ? parseDateValue_(row[col.ngayHen]) : null;
    const ngayYmd = rawDate ? Utilities.formatDate(rawDate, CONFIG.TIMEZONE, 'yyyy-MM-dd') : '';
    if (!ngayYmd) continue;

    items.push({
      ngayYmd,
      ngayDmy: Utilities.formatDate(rawDate, CONFIG.TIMEZONE, 'dd/MM/yyyy'),
      ten: ten.toUpperCase(),
      namsinh: cellText_(row, col.namsinh, '').replace(/\.0$/, ''),
      mahs: cellText_(row, col.mahs, '').replace(/\.0$/, ''),
      khoa: cellText_(row, col.khoa, ''),
      phuongPhap: cellText_(row, col.phuongPhap, ''),
      bacSi: cellText_(row, col.bacSi, '')
    });
  }

  return { ok: true, items };
}
