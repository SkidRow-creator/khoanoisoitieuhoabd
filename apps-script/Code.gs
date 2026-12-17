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
  SCHEDULE_SPREADSHEET_ID: "1P8Gj1p2tKNJDISZdwJn-PRFrW9snnYK0qWrDmgT3efA",
  SCHEDULE_SHEET_NAME: "Câu trả lời biểu mẫu 3",
  ERCP_SPREADSHEET_ID: "1oWRURhpbdDEXiJZj_yePCMCA88LPKYpESyMQVqlYVys",
  ENDO_EMERGENCY_SPREADSHEET_ID: "15c1Wd-VS0VMQyuM_2bC7aQ9YwXfl8c1a3m1xRvijeFc",
  ESD_SPREADSHEET_ID: "1Z2-kFCybN22QJTc8TmvW7HfRXG1ZP-QVYcN075bSRcc",
  NONG_SPREADSHEET_ID: "12e52ZXHJ-X8078gonAc-lBNq-_hf1PQccC0LkWJe1R0",
  EUS_SPREADSHEET_ID: "1OmxmI6SgvIhiLjfnAJQ_lfrjVSFiRsRoPggxx08F3fA",
  DATA_SHEET_NAME: "Câu trả lời biểu mẫu 1",
  PROJECT_ROOT_FOLDER_ID: "11EtXK6sHWeBV2mAIzb_qFhXnUU8G03_F",
  PPTX_SUBFOLDER_NAME: "Báo cáo trực PPTX theo ngày",
  DOCX_SUBFOLDER_NAME: "Báo cáo trực DOCX theo ngày",
  ERCP_DOCS_FOLDER_ID: "1RX4g1P61gFmT7Dm8oMIK6T5qZ4kQZAoy",
  ESD_FILES_FOLDER_ID:
    "11RUYtn-0kXDc_yaxyqbsa7ESi_o7eTgxBQ2dixtTAVMiMI4gH-IJlyR7JS9IRg6-XMcsuRme",
  NONG_FILES_FOLDER_ID:
    "12s2SA9Ml3TuTgpzbfpE27gSUsSGwjA3HkVgm9SLWkm91wDj1UE_ThyB4ACal1rRbIaaR-S1q",
  TIMEZONE: "Asia/Ho_Chi_Minh",
  GOOGLE_CLIENT_ID:
    "409275792679-2jaugju9lj7go98ifc3f3f18fkcf2c01.apps.googleusercontent.com",
  ALLOWED_EMAILS: [
    "nhanthu0165@gmail.com",
    "nsth.bvbd@gmail.com",
    "binhanstu14@gmail.com",
  ],
  SESSION_TTL_MS: 12 * 60 * 60 * 1000,
};

const PROCEDURE_CONFIGS = {
  capcuu: {
    label: "Can thiệp cấp cứu",
    spreadsheetId: CONFIG.ENDO_EMERGENCY_SPREADSHEET_ID,
    sheetName: CONFIG.DATA_SHEET_NAME,
    requiredFields: [
      "Ngày làm thủ thuật",
      "Họ và Tên bệnh nhân",
      "Năm sinh",
      "Mã số hồ sơ/ Mã bệnh nhân",
      "Chẩn đoán",
      "Phương pháp điều trị",
    ],
  },
  ercp: {
    label: "ERCP",
    spreadsheetId: CONFIG.ERCP_SPREADSHEET_ID,
    sheetName: CONFIG.DATA_SHEET_NAME,
    requiredFields: [
      "Ngày làm thủ thuật",
      "Chương trình hay cấp cứu",
      "Họ và Tên bệnh nhân",
      "Năm sinh",
      "Mã số hồ sơ/ Mã bệnh nhân",
      "Triệu chứng lâm sàng",
      "Tiền căn",
      "Bạch cầu",
      "Bili TP/TT",
      "Kết quả MSCT/Siêu âm/MRI",
      "Chẩn đoán",
      "Phương pháp điều trị",
    ],
  },
  esd: {
    label: "ESD",
    spreadsheetId: CONFIG.ESD_SPREADSHEET_ID,
    sheetName: CONFIG.DATA_SHEET_NAME,
    filesFolderId: CONFIG.ESD_FILES_FOLDER_ID,
    requiredFields: [
      "Ngày làm thủ thuật",
      "Bác sĩ thực hiện",
      "Họ và Tên bệnh nhân",
      "Năm sinh",
      "Mã số hồ sơ/ Mã bệnh nhân",
      "Tiền căn",
      "Kết quả nội soi tiêu hoá",
      "Kết quả MSCT/Siêu âm/MRI",
      "Chẩn đoán",
      "Phương pháp điều trị",
    ],
  },
  nong: {
    label: "Nong nội soi",
    spreadsheetId: CONFIG.NONG_SPREADSHEET_ID,
    sheetName: CONFIG.DATA_SHEET_NAME,
    filesFolderId: CONFIG.NONG_FILES_FOLDER_ID,
    requiredFields: [
      "Ngày làm thủ thuật",
      "Bác sĩ thực hiện",
      "Họ và Tên bệnh nhân",
      "Năm sinh",
      "Mã số hồ sơ/ Mã bệnh nhân",
      "Tiền căn",
      "Kết quả nội soi",
      "Kết quả MSCT/Siêu âm/MRI",
      "Chẩn đoán",
      "Phương pháp điều trị",
    ],
  },
  eus: {
    label: "EUS (Siêu âm nội soi)",
    spreadsheetId: CONFIG.EUS_SPREADSHEET_ID,
    sheetName: CONFIG.DATA_SHEET_NAME,
    requiredFields: [
      "Ngày làm thủ thuật",
      "Bác sĩ thực hiện",
      "Họ và Tên bệnh nhân",
      "Năm sinh",
      "Mã số hồ sơ/ Mã bệnh nhân",
      "Tiền căn",
      "Kết quả nội soi",
      "Kết quả MSCT/Siêu âm/MRI",
      "Chẩn đoán",
      "Phương pháp điều trị",
    ],
  },
};

function doGet(e) {
  try {
    const params = e && e.parameter ? e.parameter : {};
    const action = (params.action || "ping").trim();

    if (action === "ping") {
      return jsonResponse({
        ok: true,
        service: "khoanoisoitieuhoabd-apps-script",
        timezone: CONFIG.TIMEZONE,
        authRequired: true,
        clientIdConfigured: Boolean(getGoogleClientId_()),
      });
    }

    const auth = requireAuth_(params.token);
    if (!auth.ok) {
      return jsonResponse(auth);
    }

    if (action === "getShiftData") {
      const shiftDate = params.shiftDate || formatYmd_(new Date());
      return jsonResponse(getShiftData_(shiftDate));
    }

    if (action === "getSchedule") {
      const data = getScheduleData_(params.refresh === "1");
      data.user = { email: auth.email, name: auth.name || auth.email };
      return jsonResponse(data);
    }

    if (action === "getDutySchedule") {
      const weekMondayYmd = params.weekMondayYmd || "";
      return jsonResponse(getDutySchedule_(weekMondayYmd));
    }

    return jsonResponse({
      ok: false,
      error: "Unsupported GET action: " + action,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: "Empty request body" });
    }
    const payload = JSON.parse(e.postData.contents);
    const action = (payload.action || "").trim();

    if (action === "loginWithGoogle") {
      return jsonResponse(loginWithGoogle_(payload.idToken));
    }

    if (action === "verifySession") {
      const auth = requireAuth_(payload.token);
      if (!auth.ok) return jsonResponse(auth);
      return jsonResponse({
        ok: true,
        user: { email: auth.email, name: auth.name || auth.email },
        expiresAt: auth.exp,
      });
    }

    const auth = requireAuth_(payload.token);
    if (!auth.ok) {
      return jsonResponse(auth);
    }

    if (action === "savePptx") {
      return jsonResponse(
        savePptxToDrive_(payload.fileName, payload.base64Data),
      );
    }

    if (action === "exportErcp") {
      const shiftDate = payload.shiftDate || formatYmd_(new Date());
      const mode = payload.mode || "all";
      return jsonResponse(exportErcpReports_(shiftDate, mode));
    }

    if (action === "exportShiftDocx") {
      const shiftDate = payload.shiftDate || formatYmd_(new Date());
      const doctorOnCall = String(payload.doctorOnCall || "").trim();
      return jsonResponse(exportShiftDocx_(shiftDate, doctorOnCall));
    }

    if (action === "getShiftData") {
      const shiftDate = payload.shiftDate || formatYmd_(new Date());
      return jsonResponse(getShiftData_(shiftDate));
    }

    if (action === "submitCase") {
      return jsonResponse(submitCase_(payload));
    }

    if (action === "submitScheduleRegistration") {
      return jsonResponse(submitScheduleRegistration_(payload));
    }

    if (action === "saveDutySchedule") {
      return jsonResponse(saveDutySchedule_(payload, auth.email));
    }

    return jsonResponse({
      ok: false,
      error: "Unsupported POST action: " + action,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function getScriptProp_(key) {
  try {
    return PropertiesService.getScriptProperties().getProperty(key) || "";
  } catch {
    return "";
  }
}

function setScriptProp_(key, val) {
  PropertiesService.getScriptProperties().setProperty(key, String(val));
}

function getGoogleClientId_() {
  return String(
    getScriptProp_("GOOGLE_CLIENT_ID") || CONFIG.GOOGLE_CLIENT_ID || "",
  ).trim();
}

function getAllowedEmails_() {
  const fromProp = getScriptProp_("ALLOWED_EMAILS");
  const list = fromProp
    ? fromProp
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    : (CONFIG.ALLOWED_EMAILS || [])
        .map((s) => String(s).trim().toLowerCase())
        .filter(Boolean);
  return list;
}

function isEmailAllowed_(email) {
  const normalized = String(email || "")
    .trim()
    .toLowerCase();
  if (!normalized) return false;
  return getAllowedEmails_().includes(normalized);
}

function getSessionSecret_() {
  let secret = getScriptProp_("AUTH_SESSION_SECRET");
  if (!secret) {
    secret = Utilities.getUuid() + "-" + Utilities.getUuid();
    setScriptProp_("AUTH_SESSION_SECRET", secret);
  }
  return secret;
}

function constantTimeEquals_(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function signSessionPayload_(payloadObj) {
  const payloadB64 = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  const sigBytes = Utilities.computeHmacSha256Signature(
    payloadB64,
    getSessionSecret_(),
  );
  const sigB64 = Utilities.base64EncodeWebSafe(sigBytes);
  return `${payloadB64}.${sigB64}`;
}

function verifySessionToken_(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return {
      ok: false,
      code: "AUTH_REQUIRED",
      error: "Vui lòng đăng nhập để tiếp tục.",
    };
  }
  const parts = token.split(".");
  if (parts.length !== 2) {
    return {
      ok: false,
      code: "AUTH_REQUIRED",
      error: "Phiên đăng nhập không hợp lệ.",
    };
  }
  const [payloadB64, sigB64] = parts;
  const expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(payloadB64, getSessionSecret_()),
  );
  if (!constantTimeEquals_(sigB64, expectedSig)) {
    return {
      ok: false,
      code: "AUTH_REQUIRED",
      error: "Chữ ký phiên đăng nhập không hợp lệ.",
    };
  }

  let payload;
  try {
    const rawJson = Utilities.newBlob(
      Utilities.base64DecodeWebSafe(payloadB64),
    ).getDataAsString("UTF-8");
    payload = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      code: "AUTH_REQUIRED",
      error: "Dữ liệu phiên đăng nhập bị lỗi.",
    };
  }

  if (!payload || !payload.exp || Date.now() > Number(payload.exp)) {
    return {
      ok: false,
      code: "AUTH_EXPIRED",
      error: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.",
    };
  }
  if (!isEmailAllowed_(payload.email)) {
    return {
      ok: false,
      code: "AUTH_FORBIDDEN",
      error: "Email không có quyền truy cập hệ thống.",
    };
  }
  return {
    ok: true,
    email: payload.email,
    name: payload.name || payload.email,
    exp: payload.exp,
  };
}

function requireAuth_(token) {
  return verifySessionToken_(token);
}

function loginWithGoogle_(idToken) {
  if (!idToken || typeof idToken !== "string") {
    return {
      ok: false,
      code: "AUTH_REQUIRED",
      error: "Thiếu mã xác thực Google ID Token.",
    };
  }

  const expectedClientId = getGoogleClientId_();
  if (!expectedClientId) {
    return {
      ok: false,
      code: "AUTH_MISCONFIGURED",
      error:
        "Apps Script chưa cấu hình GOOGLE_CLIENT_ID trong ScriptProperties hoặc CONFIG.",
    };
  }

  const res = UrlFetchApp.fetch(
    "https://oauth2.googleapis.com/tokeninfo?id_token=" +
      encodeURIComponent(idToken),
    { muteHttpExceptions: true },
  );
  if (res.getResponseCode() !== 200) {
    return {
      ok: false,
      code: "AUTH_INVALID",
      error: "Xác thực Google thất bại hoặc token đã hết hạn.",
    };
  }

  const info = JSON.parse(res.getContentText() || "{}");
  const validIss =
    info.iss === "https://accounts.google.com" ||
    info.iss === "accounts.google.com";
  if (!validIss) {
    return {
      ok: false,
      code: "AUTH_INVALID",
      error: "Nguồn phát hành token Google không hợp lệ.",
    };
  }
  if (String(info.aud || "").trim() !== expectedClientId) {
    return {
      ok: false,
      code: "AUTH_INVALID",
      error: "Client ID của Google Token không khớp cấu hình.",
    };
  }
  if (!(info.email_verified === true || info.email_verified === "true")) {
    return {
      ok: false,
      code: "AUTH_INVALID",
      error: "Email Google chưa được xác minh.",
    };
  }
  if (Number(info.exp || 0) * 1000 <= Date.now()) {
    return {
      ok: false,
      code: "AUTH_EXPIRED",
      error: "Token đăng nhập Google đã hết hạn.",
    };
  }

  const email = String(info.email || "")
    .trim()
    .toLowerCase();
  if (!isEmailAllowed_(email)) {
    return {
      ok: false,
      code: "AUTH_FORBIDDEN",
      error: `Tài khoản ${email} chưa được cấp quyền truy cập cổng thông tin khoa.`,
    };
  }

  const now = Date.now();
  const expiresAt = now + (CONFIG.SESSION_TTL_MS || 12 * 60 * 60 * 1000);
  const name = String(info.name || email);
  const sessionToken = signSessionPayload_({
    email,
    name,
    iat: now,
    exp: expiresAt,
  });

  return {
    ok: true,
    sessionToken,
    expiresAt,
    user: { email, name, picture: info.picture || "" },
  };
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

/**
 * Chuẩn hóa chuỗi ngày (YYYY-MM-DD hoặc dd/MM/yyyy) về mốc tua trực 07:00 D -> 07:00 D+1 (+07:00)
 */
function buildShiftWindow_(dateInput) {
  const s = (dateInput || "").toString().trim();
  let y, m, d;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const parts = s.split("-");
    y = parts[0];
    m = parts[1];
    d = parts[2];
  } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    const parts = s.split("/");
    d = parts[0].padStart(2, "0");
    m = parts[1].padStart(2, "0");
    y = parts[2];
  } else {
    const today = formatYmd_(new Date()).split("-");
    y = today[0];
    m = today[1];
    d = today[2];
  }

  const start = new Date(`${y}-${m}-${d}T07:00:00+07:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  const startDmy = Utilities.formatDate(start, CONFIG.TIMEZONE, "dd/MM/yyyy");
  const endDmy = Utilities.formatDate(end, CONFIG.TIMEZONE, "dd/MM/yyyy");
  const startDash = Utilities.formatDate(start, CONFIG.TIMEZONE, "dd-MM-yyyy");

  return {
    ymd: `${y}-${m}-${d}`,
    start,
    end,
    startDmy,
    endDmy,
    startDash,
    shiftRangePpt: `07H ${startDmy} - 07H ${endDmy}`,
    shiftRangeDoc: `07h ${startDmy} - 07h ${endDmy}`,
  };
}

function formatYmd_(date) {
  return Utilities.formatDate(date, CONFIG.TIMEZONE, "yyyy-MM-dd");
}

function parseDateValue_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  if (typeof val === "string") {
    const s = val.trim();
    if (!s) return null;
    // dd/MM/yyyy HH:mm:ss hoặc dd/MM/yyyy
    const m = s.match(
      /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/,
    );
    if (m) {
      const dd = m[1].padStart(2, "0");
      const mm = m[2].padStart(2, "0");
      const yyyy = m[3];
      const hh = (m[4] || "00").padStart(2, "0");
      const mi = (m[5] || "00").padStart(2, "0");
      const ss = (m[6] || "00").padStart(2, "0");
      return new Date(`${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}+07:00`);
    }
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

function findColumnIndex_(headers, keywords) {
  for (let i = 0; i < headers.length; i++) {
    const h = (headers[i] || "").toString().trim().toLowerCase();
    for (let k = 0; k < keywords.length; k++) {
      if (h.includes(keywords[k])) return i;
    }
  }
  return -1;
}

function mapColumns_(headers) {
  return {
    timestamp: findColumnIndex_(headers, ["dấu thời gian", "timestamp"]),
    ngay: findColumnIndex_(headers, ["ngày làm thủ thuật", "ngày"]),
    loai: findColumnIndex_(headers, [
      "chương trình hay cấp cứu",
      "phân loại",
      "loại ca",
    ]),
    ten: findColumnIndex_(headers, ["họ và tên", "tên bệnh nhân", "họ tên"]),
    namsinh: findColumnIndex_(headers, ["năm sinh"]),
    tuoi: findColumnIndex_(headers, ["tuổi"]),
    mahs: findColumnIndex_(headers, [
      "mã số hồ sơ",
      "mã hồ sơ",
      "mã bn",
      "mã số",
    ]),
    lamsang: findColumnIndex_(headers, ["triệu chứng", "lâm sàng"]),
    tiencan: findColumnIndex_(headers, ["tiền căn"]),
    wbc: findColumnIndex_(headers, ["bạch cầu", "wbc"]),
    bili: findColumnIndex_(headers, ["bili", "bilirubin"]),
    clskhac: findColumnIndex_(headers, ["kết quả khác", "xét nghiệm khác"]),
    hinhanh: findColumnIndex_(headers, ["msct", "siêu âm", "mri", "hình ảnh"]),
    chandoan: findColumnIndex_(headers, ["chẩn đoán"]),
    dieutri: findColumnIndex_(headers, [
      "phương pháp",
      "điều trị",
      "can thiệp",
    ]),
    bacsi: findColumnIndex_(headers, [
      "bác sĩ",
      "bs thực hiện",
      "người thực hiện",
    ]),
  };
}

function cellText_(row, idx, fallback, displayRow, coercedDateSep) {
  if (idx === -1 || idx >= row.length) return fallback || "";
  const v = row[idx];
  if (v === null || v === undefined) return fallback || "";
  if (v instanceof Date) {
    const disp =
      displayRow && idx < displayRow.length
        ? String(displayRow[idx] || "").trim()
        : "";
    if (/^\d{1,2}[./]\d{1,2}$/.test(disp)) {
      return disp;
    }
    const dmy = Utilities.formatDate(v, CONFIG.TIMEZONE, "dd/MM/yyyy");
    if (coercedDateSep) {
      const parts = dmy.split("/");
      return `${parseInt(parts[0], 10)}${coercedDateSep}${parseInt(parts[1], 10)}`;
    }
    return dmy;
  }
  const s = v.toString().trim();
  return s || fallback || "";
}

function computeAge_(namSinhStr, tuoiStr) {
  if (tuoiStr) return tuoiStr;
  const yr = parseInt(namSinhStr, 10);
  if (!isNaN(yr) && yr > 1900 && yr <= 2100) {
    const curYear = parseInt(
      Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy"),
      10,
    );
    return String(curYear - yr);
  }
  return "";
}

function readSheetRows_(spreadsheetId) {
  const ss = SpreadsheetApp.openById(spreadsheetId);
  const sheet = ss.getSheetByName(CONFIG.DATA_SHEET_NAME) || ss.getSheets()[0];
  const range = sheet.getDataRange();
  const values = range.getValues();
  if (!values || values.length < 2) {
    return { col: {}, rows: [], displayRows: [] };
  }
  const displayValues =
    typeof range.getDisplayValues === "function"
      ? range.getDisplayValues()
      : null;
  return {
    col: mapColumns_(values[0]),
    rows: values.slice(1),
    displayRows: displayValues ? displayValues.slice(1) : [],
  };
}

function buildErcpCaseInfo_(row, displayRow, col, ten) {
  const namsinh = cellText_(row, col.namsinh, "", displayRow);
  return {
    thoiGian: formatTimeHmDm_(row, col),
    ten: ten.toUpperCase(),
    namsinh,
    tuoi: computeAge_(namsinh, cellText_(row, col.tuoi, "", displayRow)),
    mahs: cellText_(row, col.mahs, "", displayRow),
    lamsang: cellText_(row, col.lamsang, "Không ghi nhận", displayRow),
    tiencan: cellText_(row, col.tiencan, "Chưa ghi nhận", displayRow),
    // Ngăn Google Sheets biến số thập phân (vd: 11.8) hoặc tỉ số (7/2) thành dd/MM/yyyy
    wbc: cellText_(row, col.wbc, "Chưa có", displayRow, "."),
    bili: cellText_(row, col.bili, "Chưa có", displayRow, "/"),
    clskhac: cellText_(row, col.clskhac, "", displayRow),
    hinhanh: cellText_(row, col.hinhanh, "Chưa có", displayRow),
    chandoan: cellText_(row, col.chandoan, "", displayRow),
    dieutri: cellText_(row, col.dieutri, "", displayRow),
    bacsi: cellText_(row, col.bacsi, "", displayRow),
  };
}

function isInShiftWindow_(row, col, win) {
  const ts = col.timestamp !== -1 ? parseDateValue_(row[col.timestamp]) : null;
  if (ts) {
    return (
      ts.getTime() >= win.start.getTime() && ts.getTime() < win.end.getTime()
    );
  }
  // Fallback nếu không có Timestamp: kiểm tra cột Ngày làm thủ thuật trùng ngày bắt đầu tua
  const procDate = col.ngay !== -1 ? parseDateValue_(row[col.ngay]) : null;
  if (procDate) {
    return (
      Utilities.formatDate(procDate, CONFIG.TIMEZONE, "dd/MM/yyyy") ===
      win.startDmy
    );
  }
  return false;
}

function formatTimeHmDm_(row, col) {
  const ts = col.timestamp !== -1 ? parseDateValue_(row[col.timestamp]) : null;
  if (!ts) return "";
  return Utilities.formatDate(ts, CONFIG.TIMEZONE, "HH:mm dd/MM");
}

function getShiftData_(shiftDateInput) {
  const win = buildShiftWindow_(shiftDateInput);

  // 1. Đọc ERCP cấp cứu trong tua 07:00 D -> 07:00 D+1
  const ercpData = readSheetRows_(CONFIG.ERCP_SPREADSHEET_ID);
  const ercpEmergency = [];
  const doctorSet = {};
  const ercpDoctors = [];

  ercpData.rows.forEach((row, rowIdx) => {
    const displayRow =
      ercpData.displayRows && rowIdx < ercpData.displayRows.length
        ? ercpData.displayRows[rowIdx]
        : null;
    const ten = cellText_(row, ercpData.col.ten, "", displayRow);
    if (!ten) return;
    if (!isInShiftWindow_(row, ercpData.col, win)) return;

    const loai = cellText_(row, ercpData.col.loai, "", displayRow).toLowerCase();
    if (!loai.includes("cấp cứu")) return;

    const caInfo = buildErcpCaseInfo_(row, displayRow, ercpData.col, ten);
    if (caInfo.bacsi && !doctorSet[caInfo.bacsi]) {
      doctorSet[caInfo.bacsi] = true;
      ercpDoctors.push(caInfo.bacsi);
    }

    ercpEmergency.push(caInfo);
  });

  // 2. Đọc Nội soi can thiệp cấp cứu trong tua 07:00 D -> 07:00 D+1
  const endoData = readSheetRows_(CONFIG.ENDO_EMERGENCY_SPREADSHEET_ID);
  const endoEmergency = [];

  endoData.rows.forEach((row) => {
    const ten = cellText_(row, endoData.col.ten, "");
    if (!ten) return;
    if (!isInShiftWindow_(row, endoData.col, win)) return;

    endoEmergency.push({
      thoiGian: formatTimeHmDm_(row, endoData.col),
      ten: ten.toUpperCase(),
      mahs: cellText_(row, endoData.col.mahs, ""),
      namsinh: cellText_(row, endoData.col.namsinh, ""),
      chandoan: cellText_(row, endoData.col.chandoan, ""),
      dieutri: cellText_(row, endoData.col.dieutri, ""),
      bacsi: cellText_(row, endoData.col.bacsi, ""),
    });
  });

  return {
    ok: true,
    shiftDate: win.startDmy,
    shiftDateDash: win.startDash,
    shiftDateYmd: win.ymd,
    shiftRangePpt: win.shiftRangePpt,
    shiftRangeDoc: win.shiftRangeDoc,
    suggestedDoctor: ercpDoctors.join(", "),
    ercpEmergency,
    endoEmergency,
  };
}

function getOrCreateProjectSubfolder_(folderName) {
  const rootFolder = DriveApp.getFolderById(CONFIG.PROJECT_ROOT_FOLDER_ID);
  const existing = rootFolder.getFoldersByName(folderName);
  return existing.hasNext()
    ? existing.next()
    : rootFolder.createFolder(folderName);
}

function getOrCreatePptxSubfolder_() {
  return getOrCreateProjectSubfolder_(CONFIG.PPTX_SUBFOLDER_NAME);
}

function savePptxToDrive_(fileName, base64Data) {
  if (!base64Data) {
    return { ok: false, error: "Thiếu dữ liệu file PPTX" };
  }
  const safeName = (
    fileName || "Bao-cao-truc-" + formatYmd_(new Date()) + ".pptx"
  ).replace(/[\\/:*?"<>|]/g, "-");
  const folder = getOrCreatePptxSubfolder_();
  const bytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(
    bytes,
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    safeName,
  );
  const file = folder.createFile(blob);

  return {
    ok: true,
    fileId: file.getId(),
    fileName: file.getName(),
    fileUrl: file.getUrl(),
    folderName: folder.getName(),
    folderUrl: folder.getUrl(),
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

  ercpData.rows.forEach((row, rowIdx) => {
    const displayRow =
      ercpData.displayRows && rowIdx < ercpData.displayRows.length
        ? ercpData.displayRows[rowIdx]
        : null;
    const ten = cellText_(row, col.ten, "", displayRow);
    if (!ten) return;

    const loai = cellText_(row, col.loai, "", displayRow).toLowerCase();
    const isEmergency = loai.includes("cấp cứu");

    const caInfo = buildErcpCaseInfo_(row, displayRow, col, ten);

    if (isEmergency) {
      if (isInShiftWindow_(row, col, win)) {
        capCuuList.push(caInfo);
      }
    } else {
      const procDate = col.ngay !== -1 ? parseDateValue_(row[col.ngay]) : null;
      const strNgay = procDate
        ? Utilities.formatDate(procDate, CONFIG.TIMEZONE, "dd/MM/yyyy")
        : cellText_(row, col.ngay, "");
      if (strNgay === win.startDmy) {
        chuongTrinhList.push(caInfo);
      }
    }
  });

  const folder = DriveApp.getFolderById(CONFIG.ERCP_DOCS_FOLDER_ID);
  const createdFiles = [];

  if ((mode === "all" || mode === "capcuu") && capCuuList.length > 0) {
    const docTitle = `${win.startDash} - ERCP CẤP CỨU (TUA TRỰC)`;
    const doc = createErcpDoc_(
      docTitle,
      "ERCP CẤP CỨU",
      `TUA TRỰC: ${win.shiftRangeDoc}`,
      capCuuList,
      folder,
      true,
    );
    createdFiles.push({
      title: docTitle,
      type: "Cấp cứu (tua trực)",
      count: capCuuList.length,
      docId: doc.getId(),
      docUrl: doc.getUrl(),
      docxDownloadUrl: `https://docs.google.com/document/d/${doc.getId()}/export?format=docx`,
    });
  }

  if (
    (mode === "all" || mode === "chuongtrinh") &&
    chuongTrinhList.length > 0
  ) {
    const docTitle = `${win.startDash} - ERCP CHƯƠNG TRÌNH`;
    const doc = createErcpDoc_(
      docTitle,
      "ERCP CHƯƠNG TRÌNH",
      `NGÀY ${win.startDmy}`,
      chuongTrinhList,
      folder,
      false,
    );
    createdFiles.push({
      title: docTitle,
      type: "Chương trình",
      count: chuongTrinhList.length,
      docId: doc.getId(),
      docUrl: doc.getUrl(),
      docxDownloadUrl: `https://docs.google.com/document/d/${doc.getId()}/export?format=docx`,
    });
  }

  return {
    ok: true,
    shiftDate: win.startDmy,
    shiftRangeDoc: win.shiftRangeDoc,
    folderUrl: folder.getUrl(),
    files: createdFiles,
  };
}

function createErcpDoc_(
  docTitle,
  headerTitle,
  subTitle,
  danhSachCa,
  folder,
  includeTimestamp,
) {
  const doc = DocumentApp.create(docTitle);
  const body = doc.getBody();

  const pTitle = body.appendParagraph(headerTitle);
  pTitle.setFontSize(16);
  pTitle.setBold(true);
  pTitle.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  pTitle.setFontFamily("Arial");

  const pSub = body.appendParagraph(subTitle);
  pSub.setFontSize(12);
  pSub.setBold(true);
  pSub.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  pSub.setFontFamily("Arial");
  body.appendParagraph("");

  danhSachCa.forEach((ca, idx) => {
    appendErcpCaseBlock_(body, ca, idx, includeTimestamp, false);
  });

  doc.saveAndClose();
  DriveApp.getFileById(doc.getId()).moveTo(folder);
  return doc;
}

function appendErcpCaseBlock_(
  body,
  ca,
  idx,
  includeTimestamp,
  includeDoctor,
) {
  const timeSuffix =
    includeTimestamp && ca.thoiGian ? `   [Lúc ${ca.thoiGian}]` : "";
  const agePart = ca.tuoi ? ` (${ca.tuoi} tuổi)` : "";
  const pHeader = body.appendParagraph(
    `${idx + 1}. ${ca.ten}    ${ca.namsinh}${agePart} - Mã HS: ${ca.mahs}${timeSuffix}`,
  );
  styleParagraphText_(pHeader, { size: 11, bold: true });

  appendLabeledLine_(body, "   Triệu chứng lâm sàng: ", ca.lamsang);
  appendLabeledLine_(body, "   Tiền căn: ", ca.tiencan);

  const pCls = body.appendParagraph("   Cận lâm sàng:");
  styleParagraphText_(pCls, { size: 10.5, bold: true });
  appendLabeledLine_(body, "      - WBC: ", ca.wbc);
  appendLabeledLine_(body, "      - Bilirubin TP/TT: ", ca.bili);
  if (ca.clskhac) {
    appendLabeledLine_(body, "      - Kết quả khác: ", ca.clskhac);
  }
  appendLabeledLine_(body, "      - MSCT / Siêu âm: ", ca.hinhanh);

  appendLabeledLine_(body, "   Chẩn đoán: ", ca.chandoan);
  appendLabeledLine_(body, "   Phương pháp điều trị: ", ca.dieutri);
  if (includeDoctor) {
    appendLabeledLine_(
      body,
      "   Bác sĩ thực hiện: ",
      ca.bacsi || "Chưa ghi nhận",
    );
  }

  const pDiv = body.appendParagraph(
    "--------------------------------------------------------------------------------",
  );
  styleParagraphText_(pDiv, { size: 10.5, bold: false, italic: false });
}

function exportShiftDocx_(shiftDateInput, doctorOnCallInput) {
  const shiftData = getShiftData_(shiftDateInput);
  const doctorName =
    String(doctorOnCallInput || "").trim() ||
    shiftData.suggestedDoctor ||
    "Chưa phân công";
  const folder = getOrCreateProjectSubfolder_(CONFIG.DOCX_SUBFOLDER_NAME);
  const docTitle = `Bao-cao-truc-NSTH-${shiftData.shiftDateDash}`;
  const doc = createShiftReportDoc_(docTitle, shiftData, doctorName, folder);

  return {
    ok: true,
    docId: doc.getId(),
    title: docTitle,
    docUrl: doc.getUrl(),
    docxDownloadUrl: `https://docs.google.com/document/d/${doc.getId()}/export?format=docx`,
    folderName: folder.getName(),
    folderUrl: folder.getUrl(),
    shiftDate: shiftData.shiftDate,
    shiftRangeDoc: shiftData.shiftRangeDoc,
    doctorOnCall: doctorName,
    endoCount: shiftData.endoEmergency.length,
    ercpCount: shiftData.ercpEmergency.length,
    totalCount:
      shiftData.endoEmergency.length + shiftData.ercpEmergency.length,
  };
}

function getCellParagraphs_(cell) {
  const out = [];
  const count = cell.getNumChildren();
  for (let i = 0; i < count; i++) {
    const child = cell.getChild(i);
    if (child.getType() === DocumentApp.ElementType.PARAGRAPH) {
      out.push(child.asParagraph());
    }
  }
  return out;
}

function styleParagraphText_(para, opts) {
  const o = opts || {};
  if (o.align !== undefined && o.align !== null) {
    para.setAlignment(o.align);
  }
  const text = para.editAsText();
  text.setFontFamily(o.fontFamily || "Arial");
  if (o.size !== undefined) text.setFontSize(o.size);
  if (o.bold !== undefined) text.setBold(!!o.bold);
  text.setItalic(!!o.italic);
  if (o.color) text.setForegroundColor(o.color);
  return para;
}

function styleTableCell_(cell, opts) {
  const o = opts || {};
  if (o.bgColor) cell.setBackgroundColor(o.bgColor);
  const paras = getCellParagraphs_(cell);
  for (let i = 0; i < paras.length; i++) {
    styleParagraphText_(paras[i], o);
  }
}

function styleTableHeaderRow_(table, bgColor) {
  const headerRow = table.getRow(0);
  const numCells = headerRow.getNumCells();
  for (let c = 0; c < numCells; c++) {
    styleTableCell_(headerRow.getCell(c), {
      bgColor,
      size: 10,
      bold: true,
      align: DocumentApp.HorizontalAlignment.CENTER,
    });
  }
}

function createShiftReportDoc_(docTitle, shiftData, doctorName, folder) {
  const doc = DocumentApp.create(docTitle);
  const body = doc.getBody();
  body.setMarginTop(48);
  body.setMarginBottom(48);
  body.setMarginLeft(52);
  body.setMarginRight(52);

  // 1. Header hành chính 2 cột không viền
  const headerTbl = body.appendTable([
    [
      "SỞ Y TẾ TP. HỒ CHÍ MINH\nBỆNH VIỆN BÌNH DÂN\nKHOA NỘI SOI TIÊU HÓA",
      "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc",
    ],
  ]);
  headerTbl.setBorderWidth(0);
  for (let c = 0; c < 2; c++) {
    styleTableCell_(headerTbl.getRow(0).getCell(c), {
      size: 10,
      bold: true,
      align: DocumentApp.HorizontalAlignment.CENTER,
    });
  }

  body.appendParagraph("");

  // 2. Tiêu đề chính (chữ đen tự động)
  styleParagraphText_(body.appendParagraph("BÁO CÁO TUA TRỰC"), {
    size: 16,
    bold: true,
    align: DocumentApp.HorizontalAlignment.CENTER,
  });

  styleParagraphText_(
    body.appendParagraph(`Tua trực: ${shiftData.shiftRangeDoc}`),
    {
      size: 11,
      bold: true,
      align: DocumentApp.HorizontalAlignment.CENTER,
    },
  );

  styleParagraphText_(body.appendParagraph(`Bác sĩ trực: ${doctorName}`), {
    size: 11,
    bold: true,
    align: DocumentApp.HorizontalAlignment.CENTER,
  });

  body.appendParagraph("");

  // 3. Phần I - Tổng kết số ca trong tua
  const endoCount = shiftData.endoEmergency.length;
  const ercpCount = shiftData.ercpEmergency.length;
  const totalCount = endoCount + ercpCount;

  styleParagraphText_(body.appendParagraph("I. TỔNG KẾT SỐ CA TRONG TUA"), {
    size: 12,
    bold: true,
  });

  const summaryTbl = body.appendTable([
    ["Phân hệ cấp cứu (07h – 07h)", "Số lượng"],
    ["Nội soi can thiệp cấp cứu", `${endoCount} ca`],
    ["ERCP cấp cứu", `${ercpCount} ca`],
    ["Tổng cộng ca cấp cứu trong tua", `${totalCount} ca`],
  ]);
  summaryTbl.setBorderColor("#4b5563");
  styleTableHeaderRow_(summaryTbl, "#f3f4f6");
  for (let r = 1; r < summaryTbl.getNumRows(); r++) {
    const isTotal = r === summaryTbl.getNumRows() - 1;
    for (let c = 0; c < 2; c++) {
      styleTableCell_(summaryTbl.getRow(r).getCell(c), {
        bgColor: isTotal ? "#f9fafb" : "",
        size: 10.5,
        bold: isTotal,
        align:
          c === 1
            ? DocumentApp.HorizontalAlignment.CENTER
            : DocumentApp.HorizontalAlignment.LEFT,
      });
    }
  }

  body.appendParagraph("");

  // 4. Phần II - Nội soi can thiệp cấp cứu
  styleParagraphText_(
    body.appendParagraph(`II. NỘI SOI CAN THIỆP CẤP CỨU (${endoCount} ca)`),
    {
      size: 12,
      bold: true,
    },
  );

  if (endoCount === 0) {
    styleParagraphText_(
      body.appendParagraph("Không có ca nội soi can thiệp cấp cứu trong tua trực."),
      { size: 10.5, italic: true },
    );
  } else {
    const endoRows = [
      [
        "STT",
        "Họ & Tên",
        "Mã HS",
        "Năm sinh",
        "Chẩn đoán",
        "Phương pháp điều trị",
        "BS thực hiện",
      ],
    ];
    shiftData.endoEmergency.forEach((ca, idx) => {
      endoRows.push([
        String(idx + 1),
        ca.ten || "",
        ca.mahs || "",
        ca.namsinh || "",
        ca.chandoan || "",
        ca.dieutri || "",
        ca.bacsi || "",
      ]);
    });
    const endoTbl = body.appendTable(endoRows);
    endoTbl.setBorderColor("#4b5563");
    styleTableHeaderRow_(endoTbl, "#f3f4f6");
    for (let r = 1; r < endoTbl.getNumRows(); r++) {
      for (let c = 0; c < 7; c++) {
        styleTableCell_(endoTbl.getRow(r).getCell(c), {
          size: 10,
          align:
            c === 0 || c === 2 || c === 3
              ? DocumentApp.HorizontalAlignment.CENTER
              : DocumentApp.HorizontalAlignment.LEFT,
        });
      }
    }
  }

  body.appendParagraph("");

  // 5. Phần III - ERCP cấp cứu
  styleParagraphText_(
    body.appendParagraph(`III. ERCP CẤP CỨU (${ercpCount} ca)`),
    {
      size: 12,
      bold: true,
    },
  );

  if (ercpCount === 0) {
    styleParagraphText_(
      body.appendParagraph("Không có ca ERCP cấp cứu trong tua trực."),
      { size: 10.5, italic: true },
    );
  } else {
    shiftData.ercpEmergency.forEach((ca, idx) => {
      appendErcpCaseBlock_(body, ca, idx, true, true);
    });
  }

  body.appendParagraph("");

  // 6. Dòng ngày tháng năm cuối trang (không có phần ký ghi tên)
  const nowParts = Utilities.formatDate(
    new Date(),
    CONFIG.TIMEZONE,
    "dd/MM/yyyy",
  ).split("/");
  const dateTbl = body.appendTable([
    [
      "",
      `TP. Hồ Chí Minh, ngày ${nowParts[0]} tháng ${nowParts[1]} năm ${nowParts[2]}`,
    ],
  ]);
  dateTbl.setBorderWidth(0);
  styleTableCell_(dateTbl.getRow(0).getCell(1), {
    size: 10.5,
    italic: true,
    align: DocumentApp.HorizontalAlignment.CENTER,
  });

  doc.saveAndClose();
  DriveApp.getFileById(doc.getId()).moveTo(folder);
  return doc;
}

function appendLabeledLine_(body, label, value) {
  const p = body.appendParagraph(label + value);
  const text = p.editAsText();
  text.setFontFamily("Arial");
  text.setFontSize(10.5);
  text.setItalic(false);
  text.setBold(false);
  text.setBold(0, label.length - 1, true);
}

function normalizePatientLookupKey_(name) {
  return String(name || "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function formatUtcYmd_(dateObj) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatUtcDmy_(dateObj) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getUTCDate()).padStart(2, "0");
  return `${d}/${m}/${y}`;
}

function addDaysUtc_(dateObj, days) {
  const dt = new Date(dateObj.getTime());
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt;
}

function getMondayYmdFromYmd_(ymd) {
  const parts = String(ymd || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return "";
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const dow = dt.getUTCDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  return formatUtcYmd_(addDaysUtc_(dt, diff));
}

function resolveMondayDateFromDm_(day, month, refYear) {
  const candidates = [refYear, refYear + 1, refYear - 1];
  for (let i = 0; i < candidates.length; i++) {
    const dt = new Date(Date.UTC(candidates[i], month - 1, day));
    if (
      dt.getUTCMonth() === month - 1 &&
      dt.getUTCDate() === day &&
      dt.getUTCDay() === 1
    ) {
      return dt;
    }
  }
  return new Date(Date.UTC(refYear, month - 1, day));
}

function isRecognizedMethodLabel_(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s || /^https?:\/\//.test(s)) return false;
  return (
    s.includes("ercp") ||
    s.includes("esd") ||
    s.includes("nong") ||
    s.includes("eus") ||
    s.includes("siêu âm")
  );
}

function parsePatientCellText_(raw) {
  const text = String(raw || "").trim().replace(/\s+/g, " ");
  if (!text) return null;
  const m = text.match(/^(.*?)\s*\((\d{4})\)\s*$/);
  if (m && m[1].trim()) {
    return {
      ten: m[1].trim().toUpperCase(),
      namsinh: m[2],
    };
  }
  return {
    ten: text.toUpperCase(),
    namsinh: "",
  };
}

function findFormEnrichment_(formLookup, ten, namsinh, mondayYmd) {
  const nameKey = normalizePatientLookupKey_(ten);
  if (!nameKey) return null;
  const exactKey = namsinh ? `${nameKey}|${namsinh}` : "";
  const candidates =
    (exactKey && formLookup.byNameYear[exactKey]) ||
    formLookup.byName[nameKey] ||
    [];
  if (!candidates.length) return null;
  const sameWeek = candidates.find(
    (c) => getMondayYmdFromYmd_(c.ngayYmd) === mondayYmd,
  );
  return sameWeek || candidates[candidates.length - 1];
}

function parseWeeklyTabRows_(sheet, formLookup, refYear) {
  const values = sheet.getDataRange().getValues();
  if (!values || values.length < 4) return null;

  let dayRowIdx = -1;
  let dayCols = [];
  for (let r = 0; r < Math.min(values.length, 5); r++) {
    const row = values[r];
    const foundCols = [];
    for (let c = 1; c < row.length; c++) {
      const cell = String(row[c] || "").trim();
      const m = cell.match(/thứ\s*([2-6])\s*\(\s*(\d{1,2})\/(\d{1,2})\s*\)/i);
      if (m) {
        foundCols.push({
          colIdx: c,
          dowNum: Number(m[1]),
          day: Number(m[2]),
          month: Number(m[3]),
        });
      }
    }
    if (foundCols.length >= 1) {
      dayRowIdx = r;
      dayCols = foundCols;
      break;
    }
  }

  if (dayRowIdx === -1 || !dayCols.length) return null;

  const firstDay = dayCols[0];
  const mondayBase = resolveMondayDateFromDm_(
    firstDay.day,
    firstDay.month,
    refYear,
  );
  const mondayDate = addDaysUtc_(mondayBase, -(firstDay.dowNum - 2));
  const mondayYmd = formatUtcYmd_(mondayDate);
  const fridayDate = addDaysUtc_(mondayDate, 4);
  const label = `${formatUtcDmy_(mondayDate).slice(0, 5)} – ${formatUtcDmy_(fridayDate).slice(0, 5)}`;

  const dayMeta = dayCols.map((dc) => {
    const dt = addDaysUtc_(mondayDate, dc.dowNum - 2);
    return {
      colIdx: dc.colIdx,
      khoaIdx: dc.colIdx + 1,
      ngayYmd: formatUtcYmd_(dt),
      ngayDmy: formatUtcDmy_(dt),
    };
  });

  // Bỏ qua dòng sub-header ("Họ tên BN (Năm sinh) | Khoa") nếu có
  let startRow = dayRowIdx + 1;
  if (
    startRow < values.length &&
    String(values[startRow][dayCols[0].colIdx] || "")
      .toLowerCase()
      .includes("họ tên")
  ) {
    startRow++;
  }

  let currentMethod = "";
  const items = [];

  for (let r = startRow; r < values.length; r++) {
    const row = values[r];
    const rawColA = String(row[0] || "").trim();
    if (rawColA) {
      if (isRecognizedMethodLabel_(rawColA)) {
        currentMethod = rawColA;
      } else {
        continue;
      }
    }
    if (!currentMethod) continue;

    for (let d = 0; d < dayMeta.length; d++) {
      const dm = dayMeta[d];
      const rawPatient = row[dm.colIdx];
      if (!rawPatient || String(rawPatient).trim() === "") continue;
      const parsed = parsePatientCellText_(rawPatient);
      if (!parsed) continue;

      const khoa =
        dm.khoaIdx < row.length ? String(row[dm.khoaIdx] || "").trim() : "";
      const match = findFormEnrichment_(
        formLookup,
        parsed.ten,
        parsed.namsinh,
        mondayYmd,
      );

      items.push({
        ngayYmd: dm.ngayYmd,
        ngayDmy: dm.ngayDmy,
        ten: parsed.ten,
        namsinh: parsed.namsinh || (match ? match.namsinh : ""),
        mahs: match ? match.mahs : "",
        khoa: khoa || (match ? match.khoa : ""),
        phuongPhap: currentMethod,
        bacSi: match ? match.bacSi : "",
        source: "tab",
      });
    }
  }

  return {
    mondayYmd,
    label,
    tabName: sheet.getName(),
    items,
  };
}

const SCHEDULE_CACHE_KEY = "SCHEDULE_DATA_V1";
const SCHEDULE_CACHE_TTL_SEC = 120;
const CACHE_CHUNK_SIZE = 90000;
const MAX_CACHE_CHUNKS = 8;

function getScriptCacheSafe_() {
  try {
    return typeof CacheService !== "undefined" ? CacheService.getScriptCache() : null;
  } catch {
    return null;
  }
}

function getScriptCacheJson_(key) {
  const cache = getScriptCacheSafe_();
  if (!cache) return null;
  try {
    const raw = cache.get(key);
    if (!raw) return null;
    const meta = JSON.parse(raw);
    if (meta && typeof meta === "object" && Number.isInteger(meta.__chunks)) {
      let joined = "";
      for (let i = 0; i < meta.__chunks; i++) {
        const part = cache.get(`${key}_c${i}`);
        if (part === null || part === undefined) return null;
        joined += part;
      }
      return JSON.parse(joined);
    }
    return meta;
  } catch {
    return null;
  }
}

function putScriptCacheJson_(key, obj, ttlSec) {
  const cache = getScriptCacheSafe_();
  if (!cache) return false;
  try {
    const raw = JSON.stringify(obj);
    if (raw.length <= CACHE_CHUNK_SIZE) {
      cache.put(key, raw, ttlSec);
      return true;
    }
    const totalChunks = Math.ceil(raw.length / CACHE_CHUNK_SIZE);
    if (totalChunks > MAX_CACHE_CHUNKS) return false;
    for (let i = 0; i < totalChunks; i++) {
      const chunk = raw.slice(i * CACHE_CHUNK_SIZE, (i + 1) * CACHE_CHUNK_SIZE);
      cache.put(`${key}_c${i}`, chunk, ttlSec);
    }
    cache.put(key, JSON.stringify({ __chunks: totalChunks }), ttlSec);
    return true;
  } catch {
    return false;
  }
}

function clearScriptCacheJson_(key) {
  const cache = getScriptCacheSafe_();
  if (!cache) return;
  const keys = [key];
  for (let i = 0; i < MAX_CACHE_CHUNKS; i++) {
    keys.push(`${key}_c${i}`);
  }
  try {
    if (typeof cache.removeAll === "function") {
      cache.removeAll(keys);
    } else {
      keys.forEach((k) => cache.remove(k));
    }
  } catch {}
}

/**
 * Đọc lịch thủ thuật: ưu tiên các tab "Tuần ..." (nếu đã tạo), đối chiếu bổ sung Mã HS & Bác sĩ
 * từ "Câu trả lời biểu mẫu 3", và tự động lấy từ Form 3 cho các tuần chưa có tab riêng.
 */
function getScheduleData_(forceRefresh) {
  if (!forceRefresh) {
    const cached = getScriptCacheJson_(SCHEDULE_CACHE_KEY);
    if (cached && cached.ok && Array.isArray(cached.items)) {
      return {
        ok: true,
        items: cached.items,
        weekSummaries: Array.isArray(cached.weekSummaries) ? cached.weekSummaries : [],
        cached: true,
      };
    }
  }

  const ss = SpreadsheetApp.openById(CONFIG.SCHEDULE_SPREADSHEET_ID);
  const formSheet =
    ss.getSheetByName(CONFIG.SCHEDULE_SHEET_NAME) || ss.getSheets()[0];
  const formValues = formSheet ? formSheet.getDataRange().getValues() : [];

  const formItems = [];
  const formLookup = { byNameYear: {}, byName: {} };
  let maxYear = parseInt(
    Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy"),
    10,
  );

  if (formValues && formValues.length >= 2) {
    const headers = formValues[0];
    const col = {
      ngayHen: findColumnIndex_(headers, ["ngày hẹn", "ngày"]),
      ten: findColumnIndex_(headers, ["họ và tên", "tên bệnh nhân", "họ tên"]),
      namsinh: findColumnIndex_(headers, ["năm sinh"]),
      mahs: findColumnIndex_(headers, ["mã số hồ sơ", "mã hồ sơ", "mã số"]),
      khoa: findColumnIndex_(headers, ["khoa"]),
      phuongPhap: findColumnIndex_(headers, ["phương pháp"]),
      bacSi: findColumnIndex_(headers, ["bác sĩ", "bs thực hiện"]),
    };

    for (let i = 1; i < formValues.length; i++) {
      const row = formValues[i];
      const ten = cellText_(row, col.ten, "");
      if (!ten) continue;

      const rawDate =
        col.ngayHen !== -1 ? parseDateValue_(row[col.ngayHen]) : null;
      const ngayYmd = rawDate
        ? Utilities.formatDate(rawDate, CONFIG.TIMEZONE, "yyyy-MM-dd")
        : "";
      if (!ngayYmd) continue;

      const yr = parseInt(ngayYmd.slice(0, 4), 10);
      if (!isNaN(yr) && yr > maxYear) maxYear = yr;

      const item = {
        ngayYmd,
        ngayDmy: Utilities.formatDate(rawDate, CONFIG.TIMEZONE, "dd/MM/yyyy"),
        ten: ten.toUpperCase(),
        namsinh: cellText_(row, col.namsinh, "").replace(/\.0$/, ""),
        mahs: cellText_(row, col.mahs, "").replace(/\.0$/, ""),
        khoa: cellText_(row, col.khoa, ""),
        phuongPhap: cellText_(row, col.phuongPhap, ""),
        bacSi: cellText_(row, col.bacSi, ""),
        source: "form",
      };
      formItems.push(item);

      const nameKey = normalizePatientLookupKey_(item.ten);
      if (!formLookup.byName[nameKey]) formLookup.byName[nameKey] = [];
      formLookup.byName[nameKey].push(item);
      if (item.namsinh) {
        const nyKey = `${nameKey}|${item.namsinh}`;
        if (!formLookup.byNameYear[nyKey]) formLookup.byNameYear[nyKey] = [];
        formLookup.byNameYear[nyKey].push(item);
      }
    }
  }

  const mergedItems = [];
  const coveredWeekMondays = {};
  const weekSummaryMap = {};

  const allSheets = ss.getSheets();
  for (let s = 0; s < allSheets.length; s++) {
    const sh = allSheets[s];
    const sname = sh.getName();
    if (!/^tuần\s+/i.test(sname)) continue;
    const parsedTab = parseWeeklyTabRows_(sh, formLookup, maxYear);
    if (!parsedTab) continue;

    coveredWeekMondays[parsedTab.mondayYmd] = true;
    parsedTab.items.forEach((it) => mergedItems.push(it));
    weekSummaryMap[parsedTab.mondayYmd] = {
      mondayYmd: parsedTab.mondayYmd,
      label: parsedTab.label,
      count: parsedTab.items.length,
      source: "tab",
      tabName: parsedTab.tabName,
    };
  }

  formItems.forEach((it) => {
    const mon = getMondayYmdFromYmd_(it.ngayYmd);
    if (!mon) return;
    const parts = it.ngayYmd.split("-").map(Number);
    const dow = new Date(
      Date.UTC(parts[0], parts[1] - 1, parts[2]),
    ).getUTCDay();
    const isWeekend = dow === 0 || dow === 6;

    if (!coveredWeekMondays[mon] || isWeekend) {
      mergedItems.push(it);
      if (!weekSummaryMap[mon]) {
        const mParts = mon.split("-").map(Number);
        const monDt = new Date(Date.UTC(mParts[0], mParts[1] - 1, mParts[2]));
        const friDt = addDaysUtc_(monDt, 4);
        weekSummaryMap[mon] = {
          mondayYmd: mon,
          label: `${formatUtcDmy_(monDt).slice(0, 5)} – ${formatUtcDmy_(friDt).slice(0, 5)}`,
          count: 0,
          source: "form",
        };
      }
      if (!coveredWeekMondays[mon]) {
        weekSummaryMap[mon].count += 1;
      }
    }
  });

  const weekSummaries = Object.keys(weekSummaryMap)
    .sort((a, b) => b.localeCompare(a))
    .map((k) => weekSummaryMap[k]);

  const payload = { ok: true, items: mergedItems, weekSummaries };
  putScriptCacheJson_(SCHEDULE_CACHE_KEY, payload, SCHEDULE_CACHE_TTL_SEC);
  return payload;
}

function normalizeHeaderKey_(headerText) {
  return String(headerText || "")
    .trim()
    .toLowerCase();
}

function buildHeaderIndexMap_(headers) {
  const map = {};
  for (let i = 0; i < headers.length; i++) {
    const key = normalizeHeaderKey_(headers[i]);
    if (key && map[key] === undefined) {
      map[key] = i + 1; // 1-based column index
    }
  }
  return map;
}

function colIndexToLetter_(colIndex) {
  let col = colIndex;
  let letter = "";
  while (col > 0) {
    const rem = (col - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    col = Math.floor((col - 1) / 26);
  }
  return letter;
}

function findLastDataRow_(sheet, headerMap) {
  const maxRow = sheet.getLastRow();
  if (maxRow <= 1) return 1;

  const anchorCols = [
    headerMap["dấu thời gian"],
    headerMap["họ và tên bệnh nhân"],
    headerMap["ngày làm thủ thuật"],
    headerMap["ngày hẹn"],
    headerMap["mã số hồ sơ/ mã bệnh nhân"],
    headerMap["mã số hồ sơ"],
  ].filter(Boolean);

  const values = sheet.getDataRange().getValues();
  for (let r = values.length - 1; r >= 1; r--) {
    const row = values[r];
    const hasAnchorData = anchorCols.length
      ? anchorCols.some((colIdx) => String(row[colIdx - 1] || "").trim() !== "")
      : row.some((cell) => String(cell || "").trim() !== "");
    if (hasAnchorData) {
      return r + 1;
    }
  }
  return 1;
}

function parseSheetDateOnly_(val) {
  if (!val) return null;
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(`${s}T00:00:00+07:00`);
  }
  return parseDateValue_(s);
}

function saveCaseAttachments_(folderId, attachments, dateYmd, mahs) {
  if (!folderId || !Array.isArray(attachments) || !attachments.length)
    return [];
  if (attachments.length > 5) {
    throw new Error("Chỉ hỗ trợ tối đa 5 tệp đính kèm mỗi lần gửi.");
  }

  const allowedMime = {
    "image/jpeg": true,
    "image/jpg": true,
    "image/png": true,
    "image/webp": true,
    "image/gif": true,
    "application/pdf": true,
  };

  const folder = DriveApp.getFolderById(folderId);
  const safeMahs = String(mahs || "BN").replace(/[^a-zA-Z0-9_-]/g, "");
  const prefix = `${dateYmd || formatYmd_(new Date())}_${safeMahs || "BN"}`;
  const urls = [];

  attachments.forEach((att, idx) => {
    if (!att || !att.base64Data) return;
    const mimeType = String(att.mimeType || "image/jpeg").toLowerCase();
    if (!allowedMime[mimeType]) {
      throw new Error("Định dạng tệp không được hỗ trợ: " + mimeType);
    }
    const bytes = Utilities.base64Decode(att.base64Data);
    if (bytes.length > 5 * 1024 * 1024) {
      throw new Error("Tệp vượt quá giới hạn 5MB: " + (att.name || idx + 1));
    }
    const safeName = String(att.name || `anh-${idx + 1}.jpg`).replace(
      /[\\/:*?"<>|]/g,
      "-",
    );
    const blob = Utilities.newBlob(bytes, mimeType, `${prefix}_${safeName}`);
    const file = folder.createFile(blob);
    urls.push(`https://drive.google.com/open?id=${file.getId()}`);
  });

  return urls;
}

function getActiveShiftYmd_(dateObj) {
  const dt = dateObj instanceof Date ? dateObj : new Date();
  const formatted = Utilities.formatDate(
    dt,
    CONFIG.TIMEZONE,
    "dd/MM/yyyy HH:mm:ss",
  );
  const hour = parseInt(formatted.slice(11, 13), 10);
  const baseDt =
    !isNaN(hour) && hour < 7
      ? new Date(dt.getTime() - 24 * 60 * 60 * 1000)
      : dt;
  return formatYmd_(baseDt);
}

function resolveCaseTimestamp_(procedureKey, fields, requestedShiftDate, now) {
  const isEmergencyCase =
    procedureKey === "capcuu" ||
    (procedureKey === "ercp" &&
      String(fields["Chương trình hay cấp cứu"] || "")
        .trim()
        .toLowerCase()
        .includes("cấp cứu"));
  const liveShiftYmd = getActiveShiftYmd_(now);
  const reqShift = String(requestedShiftDate || "").trim();

  if (!isEmergencyCase || !reqShift) {
    return {
      timestamp: now,
      shiftDate: isEmergencyCase ? liveShiftYmd : "",
      timestampAdjusted: false,
    };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(reqShift)) {
    return {
      error: "Định dạng ngày tua trực không hợp lệ (YYYY-MM-DD).",
    };
  }

  if (reqShift === liveShiftYmd) {
    return {
      timestamp: now,
      shiftDate: liveShiftYmd,
      timestampAdjusted: false,
    };
  }

  const win = buildShiftWindow_(reqShift);
  return {
    timestamp: new Date(win.end.getTime() - 60 * 1000),
    shiftDate: win.ymd,
    timestampAdjusted: true,
  };
}

function submitCase_(payload) {
  const procedureKey = String((payload && payload.procedureKey) || "")
    .trim()
    .toLowerCase();
  const proc = PROCEDURE_CONFIGS[procedureKey];
  if (!proc) {
    return {
      ok: false,
      error: "Phân hệ thủ thuật không hợp lệ: " + procedureKey,
    };
  }

  const rawFields =
    payload && payload.fields && typeof payload.fields === "object"
      ? payload.fields
      : payload && typeof payload === "object"
        ? payload
        : {};
  const fields = {};
  Object.keys(rawFields).forEach((k) => {
    const val = rawFields[k];
    fields[k] = val === null || val === undefined ? "" : String(val).trim();
  });

  for (let i = 0; i < proc.requiredFields.length; i++) {
    const reqKey = proc.requiredFields[i];
    if (!fields[reqKey]) {
      return {
        ok: false,
        error: `Vui lòng nhập đầy đủ trường bắt buộc: ${reqKey}`,
      };
    }
  }

  const procDate = parseSheetDateOnly_(fields["Ngày làm thủ thuật"]);
  if (!procDate || isNaN(procDate.getTime())) {
    return { ok: false, error: "Ngày làm thủ thuật không hợp lệ." };
  }

  const now = new Date();
  const shiftResolution = resolveCaseTimestamp_(
    procedureKey,
    fields,
    payload && payload.shiftDate,
    now,
  );
  if (shiftResolution.error) {
    return { ok: false, error: shiftResolution.error };
  }
  const writeTimestamp = shiftResolution.timestamp;

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.openById(proc.spreadsheetId);
    const sheet = ss.getSheetByName(proc.sheetName) || ss.getSheets()[0];
    const lastCol = sheet.getLastColumn();
    if (lastCol < 1) {
      return { ok: false, error: "Bảng tính đích chưa có dòng tiêu đề." };
    }

    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    const headerMap = buildHeaderIndexMap_(headers);
    const targetRow = findLastDataRow_(sheet, headerMap) + 1;
    const procYmd = Utilities.formatDate(
      procDate,
      CONFIG.TIMEZONE,
      "yyyy-MM-dd",
    );

    const attachmentUrls = saveCaseAttachments_(
      proc.filesFolderId,
      payload && payload.attachments,
      procYmd,
      fields["Mã số hồ sơ/ Mã bệnh nhân"],
    );
    if (attachmentUrls.length) {
      const existingImg = fields["Hình ảnh"] || fields["Hình ảnh "] || "";
      fields["Hình ảnh"] = existingImg
        ? `${existingImg}, ${attachmentUrls.join(", ")}`
        : attachmentUrls.join(", ");
    }

    const tsCol = headerMap["dấu thời gian"];
    if (tsCol) {
      sheet.getRange(targetRow, tsCol).setValue(writeTimestamp);
    }

    Object.keys(fields).forEach((fieldName) => {
      const normalizedKey = normalizeHeaderKey_(fieldName);
      const colIdx = headerMap[normalizedKey];
      if (!colIdx) return;
      const cell = sheet.getRange(targetRow, colIdx);
      if (cell.getFormula()) return;
      if (normalizedKey === "ngày làm thủ thuật") {
        cell.setValue(procDate);
      } else {
        const val = fields[fieldName];
        const keepNumeric =
          normalizedKey === "năm sinh" && /^\d{4}$/.test(val);
        if (!keepNumeric && typeof cell.setNumberFormat === "function") {
          cell.setNumberFormat("@");
        }
        cell.setValue(val);
      }
    });

    // Giữ công thức tính Tuổi nếu sheet có cột Tuổi trống
    const tuoiCol = headerMap["tuổi"];
    const birthCol = headerMap["năm sinh"];
    if (tuoiCol && birthCol && !fields["Tuổi"]) {
      const tuoiCell = sheet.getRange(targetRow, tuoiCol);
      const existingFormula = tuoiCell.getFormula();
      const existingVal = tuoiCell.getValues()[0][0];
      if (
        !existingFormula &&
        existingVal === "" &&
        /^\d{4}$/.test(fields["Năm sinh"] || "")
      ) {
        tuoiCell.setFormula(
          `=YEAR(TODAY())-${colIndexToLetter_(birthCol)}${targetRow}`,
        );
      }
    }

    return {
      ok: true,
      procedureKey,
      label: proc.label,
      rowNumber: targetRow,
      shiftDate: shiftResolution.shiftDate,
      timestampAdjusted: shiftResolution.timestampAdjusted,
      timestamp: Utilities.formatDate(
        writeTimestamp,
        CONFIG.TIMEZONE,
        "dd/MM/yyyy HH:mm:ss",
      ),
      attachmentUrls,
    };
  } finally {
    lock.releaseLock();
  }
}

function findWeeklyTabNameForYmd_(ss, apptYmd) {
  const mondayYmd = getMondayYmdFromYmd_(apptYmd);
  if (!mondayYmd) return "";
  const refYear = Number(apptYmd.slice(0, 4)) || new Date().getFullYear();
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    const name = String(sheets[i].getName() || "").trim();
    const m = name.match(/^Tuần\s*(\d{2})(\d{2})\s*-\s*(\d{2})(\d{2})$/i);
    if (!m) continue;
    const mondayDt = resolveMondayDateFromDm_(Number(m[1]), Number(m[2]), refYear);
    if (formatUtcYmd_(mondayDt) === mondayYmd) {
      return name;
    }
  }
  return "";
}

function submitScheduleRegistration_(payload) {
  const rawFields =
    payload && payload.fields && typeof payload.fields === "object"
      ? payload.fields
      : payload && typeof payload === "object"
        ? payload
        : {};
  const normalizedInput = {};
  Object.keys(rawFields).forEach((k) => {
    const val = rawFields[k];
    normalizedInput[normalizeHeaderKey_(k)] =
      val === null || val === undefined ? "" : String(val).trim();
  });

  const requiredSpec = [
    { key: "ngày hẹn", label: "Ngày hẹn" },
    { key: "họ và tên bệnh nhân", label: "Họ và Tên bệnh nhân" },
    { key: "năm sinh", label: "Năm sinh" },
    { key: "mã số hồ sơ", label: "Mã số hồ sơ" },
    { key: "khoa", label: "Khoa" },
    { key: "phương pháp", label: "Phương pháp" },
    { key: "bác sĩ thực hiện", label: "Bác sĩ thực hiện" },
  ];

  for (let i = 0; i < requiredSpec.length; i++) {
    if (!normalizedInput[requiredSpec[i].key]) {
      return {
        ok: false,
        error: `Vui lòng nhập đầy đủ trường bắt buộc: ${requiredSpec[i].label}`,
      };
    }
  }

  const apptDate = parseSheetDateOnly_(normalizedInput["ngày hẹn"]);
  if (!apptDate || isNaN(apptDate.getTime())) {
    return { ok: false, error: "Ngày hẹn không hợp lệ." };
  }

  const birthYearStr = normalizedInput["năm sinh"];
  if (!/^(19|20)\d{2}$/.test(birthYearStr)) {
    return { ok: false, error: "Năm sinh phải gồm 4 chữ số hợp lệ (VD: 1982)." };
  }

  const patientName = normalizedInput["họ và tên bệnh nhân"]
    .replace(/\s+/g, " ")
    .toUpperCase();
  const rawMahs = normalizedInput["mã số hồ sơ"];
  const mahsVal = /^\d+$/.test(rawMahs) ? Number(rawMahs) : rawMahs;

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.openById(CONFIG.SCHEDULE_SPREADSHEET_ID);
    const sheet =
      ss.getSheetByName(CONFIG.SCHEDULE_SHEET_NAME) || ss.getSheets()[0];
    const lastCol = sheet.getLastColumn();
    if (lastCol < 1) {
      return { ok: false, error: "Bảng tính Lịch thủ thuật chưa có dòng tiêu đề." };
    }

    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    const headerMap = buildHeaderIndexMap_(headers);
    const targetRow = findLastDataRow_(sheet, headerMap) + 1;
    const now = new Date();
    const rowValues = new Array(lastCol).fill("");

    const valuesByHeader = {
      "dấu thời gian": now,
      "ngày hẹn": apptDate,
      "họ và tên bệnh nhân": patientName,
      "năm sinh": Number(birthYearStr),
      "mã số hồ sơ": mahsVal,
      khoa: normalizedInput["khoa"],
      "phương pháp": normalizedInput["phương pháp"],
      "bác sĩ thực hiện": normalizedInput["bác sĩ thực hiện"],
    };

    Object.keys(valuesByHeader).forEach((normKey) => {
      const colIdx = headerMap[normKey];
      if (colIdx) {
        rowValues[colIdx - 1] = valuesByHeader[normKey];
      }
    });

    sheet.getRange(targetRow, 1, 1, lastCol).setValues([rowValues]);
    clearScriptCacheJson_(SCHEDULE_CACHE_KEY);

    const apptYmd = Utilities.formatDate(apptDate, CONFIG.TIMEZONE, "yyyy-MM-dd");
    const existingWeeklyTab = findWeeklyTabNameForYmd_(ss, apptYmd);

    return {
      ok: true,
      rowNumber: targetRow,
      apptYmd,
      apptDmy: Utilities.formatDate(apptDate, CONFIG.TIMEZONE, "dd/MM/yyyy"),
      existingWeeklyTab,
      timestamp: Utilities.formatDate(
        now,
        CONFIG.TIMEZONE,
        "dd/MM/yyyy HH:mm:ss",
      ),
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Chạy thủ công hàm này 1 lần trong Apps Script Editor để kích hoạt xin đủ quyền
 * (bao gồm UrlFetchApp.fetch, SpreadsheetApp, DriveApp, DocumentApp).
 */
function authorizePermissions() {
  getSessionSecret_();
  UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo", {
    muteHttpExceptions: true,
  });
  DriveApp.getFolderById(CONFIG.PROJECT_ROOT_FOLDER_ID).getName();
  SpreadsheetApp.openById(CONFIG.SCHEDULE_SPREADSHEET_ID).getName();
  return "OK - Đã đủ quyền cho toàn bộ ứng dụng";
}

const DUTY_SPREADSHEET_TITLE = "Lịch công tác Bác sĩ & Điều dưỡng";
const DUTY_SHEET_HEADERS = [
  "weekMondayYmd",
  "dutyType",
  "dataJson",
  "updatedAt",
  "updatedBy",
];

function getOrCreateDutySheet_() {
  let ssId = getScriptProp_("DUTY_SPREADSHEET_ID");
  if (!ssId) {
    const folder = DriveApp.getFolderById(CONFIG.PROJECT_ROOT_FOLDER_ID);
    const existing = folder.getFilesByName(DUTY_SPREADSHEET_TITLE);
    while (existing.hasNext()) {
      const f = existing.next();
      if (f.getMimeType() === MimeType.GOOGLE_SHEETS) {
        ssId = f.getId();
        break;
      }
    }
    if (!ssId) {
      const created = SpreadsheetApp.create(DUTY_SPREADSHEET_TITLE);
      ssId = created.getId();
      DriveApp.getFileById(ssId).moveTo(folder);
      const firstSheet = created.getSheets()[0];
      firstSheet.getRange(1, 1, 1, DUTY_SHEET_HEADERS.length).setValues([DUTY_SHEET_HEADERS]);
    }
    setScriptProp_("DUTY_SPREADSHEET_ID", ssId);
  }

  const ss = SpreadsheetApp.openById(ssId);
  const sheet = ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, DUTY_SHEET_HEADERS.length).setValues([DUTY_SHEET_HEADERS]);
  }
  return sheet;
}

function getDutySchedule_(weekMondayYmd) {
  const weekKey = String(weekMondayYmd || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekKey)) {
    return { ok: false, error: "Thiếu hoặc sai định dạng weekMondayYmd (YYYY-MM-DD)." };
  }

  const sheet = getOrCreateDutySheet_();
  const values = sheet.getDataRange().getValues();
  let doctors = null;
  let nurses = null;
  let updatedAt = "";
  let updatedBy = "";

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (String(row[0] || "").trim() !== weekKey) continue;
    const dtype = String(row[1] || "").trim().toLowerCase();
    try {
      const parsed = JSON.parse(String(row[2] || "{}"));
      if (dtype === "doctors") doctors = parsed;
      if (dtype === "nurses") nurses = parsed;
      updatedAt = String(row[3] || "");
      updatedBy = String(row[4] || "");
    } catch {
      // Ignore malformed JSON row
    }
  }

  return {
    ok: true,
    weekMondayYmd: weekKey,
    doctors,
    nurses,
    updatedAt,
    updatedBy,
  };
}

function saveDutySchedule_(payload, userEmail) {
  const weekKey = String((payload && payload.weekMondayYmd) || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekKey)) {
    return { ok: false, error: "weekMondayYmd không hợp lệ (cần YYYY-MM-DD)." };
  }
  const dutyType = String((payload && payload.dutyType) || "").trim().toLowerCase();
  if (dutyType !== "doctors" && dutyType !== "nurses") {
    return { ok: false, error: "dutyType không hợp lệ (cần doctors hoặc nurses)." };
  }
  if (!payload || !payload.rows || typeof payload.rows !== "object") {
    return { ok: false, error: "Thiếu dữ liệu bảng lịch công tác." };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sheet = getOrCreateDutySheet_();
    const values = sheet.getDataRange().getValues();
    const nowStr = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "dd/MM/yyyy HH:mm:ss");
    const editor = String(userEmail || "");
    const serialized = JSON.stringify(payload.rows);

    let targetRow = -1;
    for (let i = 1; i < values.length; i++) {
      if (
        String(values[i][0] || "").trim() === weekKey &&
        String(values[i][1] || "").trim().toLowerCase() === dutyType
      ) {
        targetRow = i + 1;
        break;
      }
    }

    if (targetRow === -1) {
      sheet.appendRow([weekKey, dutyType, serialized, nowStr, editor]);
    } else {
      sheet.getRange(targetRow, 1, 1, 5).setValues([
        [weekKey, dutyType, serialized, nowStr, editor],
      ]);
    }

    return {
      ok: true,
      weekMondayYmd: weekKey,
      dutyType,
      updatedAt: nowStr,
      updatedBy: editor,
    };
  } finally {
    lock.releaseLock();
  }
}
