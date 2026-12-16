# Architecture & Decision Log — Khoa Nội soi Tiêu hóa Portal

## 1. System Overview
- **Frontend:** Static single-page portal ([index.html](index.html)) hosted on GitHub Pages (`https://skidrow-creator.github.io/khoanoisoitieuhoabd/`).
- **Template Asset:** [template-bao-cao-truc.pptx](template-bao-cao-truc.pptx) — sanitized 4-slide template derived from `Giao-ban-tua-trực-TQ-BS-Quyết-14-06.pptx` (hospital master theme/logos preserved, all historical patient PII removed).
- **Backend API:** Google Apps Script Web App ([apps-script/Code.gs](apps-script/Code.gs)) deployed under the department Google account to read private/internal Google Sheets, generate ERCP Google Docs/DOCX exports, and save generated `.pptx` files to Google Drive.

## 2. Data Sources & Shift Filtering
- **Procedure Schedule (`1P8Gj1p2tKNJDISZdwJn-PRFrW9snnYK0qWrDmgT3efA`):**
  - Rendered natively inside `index.html` as a Weekly T2–T6 matrix grouped by method (`ERCP`, `ESD`, `Nong`, `EUS`), alongside two weekly duty roster tabs (`Lịch công tác Bác sĩ` and `Lịch công tác Điều dưỡng`).
  - Loaded exclusively via authenticated Apps Script `GET action=getSchedule` (replacing public `gviz/tq` so department Sheets can remain restricted).
  - **Hybrid Merge Strategy (Option 1):** `getScheduleData_()` scans all `Tuần ddMM - ddMM` tabs as the authoritative weekly schedule for weeks that have a dedicated tab (preserving manual day moves/edits), enriches `mahs` and `bacSi` by matching patient name/birth-year against `Câu trả lời biểu mẫu 3`, and falls back to `Câu trả lời biểu mẫu 3` for weeks without a `Tuần ...` tab (plus weekend Sat/Sun entries). Returns `weekSummaries` for quick week jumping in the UI.
- **Shift window:** `07:00:00` on selected date `D` to `06:59:59.999` (exclusive of `07:00:00`) on `D + 1`, timezone `Asia/Ho_Chi_Minh`.
- **ERCP Source (`1oWRURhpbdDEXiJZj_yePCMCA88LPKYpESyMQVqlYVys`, tab `Câu trả lời biểu mẫu 1`):**
  - Filter emergency shift cases where `Chương trình hay cấp cứu` contains `"cấp cứu"` and `Dấu thời gian` falls inside `[07:00 D, 07:00 D+1)`.
  - Elective ERCP export (`Chương trình`) filters by `Ngày làm thủ thuật == D` and `!loai.includes('cấp cứu')`.
- **Emergency Endoscopy Source (`15c1Wd-VS0VMQyuM_2bC7aQ9YwXfl8c1a3m1xRvijeFc`, tab `Câu trả lời biểu mẫu 1`):**
  - Filter cases where `Dấu thời gian` falls inside `[07:00 D, 07:00 D+1)`.

## 3. PPTX Generation Design (Hybrid Approach)
- **Decision:** Use browser-side `JSZip` XML manipulation on `template-bao-cao-truc.pptx` rather than Google Slides conversion or drawing slides from scratch.
- **Slide structure:**
  1. **Slide 1 (Cover):** `BÁO CÁO TRỰC NỘI SOI TIÊU HÓA`, `07H dd/MM/yyyy - 07H dd+1/MM/yyyy`, `BS trực: <unique doctors from ERCP emergency cases, editable>`.
  2. **Table slides (Emergency Endoscopy):** 5 cases per slide (`STT | Họ & Tên | Mã HS | Năm sinh | Chẩn đoán | Phương pháp điều trị`). Clones template Slide 2 as needed (minimum 1 slide showing `0 TH` if empty).
  3. **Detail slides (ERCP Emergency):** 1 dedicated slide per ERCP emergency case cloned from template Slide 3 (patient header, clinical symptoms, history, lab/imaging results, diagnosis, procedure, performing doctor). Omitted if 0 ERCP emergency cases.
  4. **Final slide:** Thank-you slide (template Slide 4).
- **CORS handling:** Frontend sends `POST` requests to Google Apps Script using `Content-Type: text/plain;charset=utf-8` so browsers do not issue unsupported `OPTIONS` preflight requests.

## 4. Drive Storage Targets
- **Project root folder:** `11EtXK6sHWeBV2mAIzb_qFhXnUU8G03_F` (`Các lịch của khoa`).
- **PPTX archive subfolder:** Auto-created/reused subfolder `Báo cáo trực PPTX theo ngày` inside the project root folder.
- **ERCP Docs folder:** `1RX4g1P61gFmT7Dm8oMIK6T5qZ4kQZAoy` (`Báo cáo ERCP theo ngày`).

## 5. Security Decisions
- Historical `.pptx` containing real patient data (`Giao-ban-tua-trực-TQ-BS-Quyết-14-06.pptx`) is excluded via `.gitignore` and never committed to the public GitHub repository.
- Only the sanitized empty `template-bao-cao-truc.pptx` is committed.

## 6. Web Case Entry Architecture (Approved: Option B)
- **Scope:** Replace external redirects for the 5 procedure forms (`Can thiệp cấp cứu`, `ERCP`, `ESD`, `Nong`, `EUS`) with an in-portal modal form in [index.html](index.html), while keeping `Mở Google Form gốc (dự phòng)` links available inside the modal and keeping `Đăng ký Lịch thủ thuật` unchanged.
- **Design Decision (Option B):**
  - **Frontend schema & UI:** Define declarative field schemas for all 5 procedures inside the frontend so modals open instantaneously with tailored layouts, client-side validation, `localStorage` draft persistence, and a `Chọn ca từ Lịch thủ thuật` picker that auto-fills common patient metadata (`Họ và tên`, `Năm sinh`, `Mã HS`, `Khoa`, `Bác sĩ thực hiện`, `Ngày làm thủ thuật`).
  - **Backend persistence (`apps-script/Code.gs`):** Add `POST action=submitCase` with `LockService.getScriptLock()`, server-side validation for required/typed fields, automatic `Dấu thời gian` generation (`Asia/Ho_Chi_Minh`), and header-name matching on row 1 of the target Google Sheet so column reordering never shifts data.
- **Verified Form & Spreadsheet Mapping (`Câu trả lời biểu mẫu 1`):**
  - `capcuu` (`15c1Wd-VS0VMQyuM_2bC7aQ9YwXfl8c1a3m1xRvijeFc`): `Dấu thời gian`, `Ngày làm thủ thuật`, `Bác sĩ thực hiện`, `Họ và Tên bệnh nhân`, `Năm sinh`, `Mã số hồ sơ/ Mã bệnh nhân`, `Chẩn đoán`, `Phương pháp điều trị`.
  - `ercp` (`1oWRURhpbdDEXiJZj_yePCMCA88LPKYpESyMQVqlYVys`): `Dấu thời gian`, `Ngày làm thủ thuật`, `Chương trình hay cấp cứu`, `Họ và Tên bệnh nhân`, `Năm sinh`, `Tuổi` (formula column preserved), `Mã số hồ sơ/ Mã bệnh nhân`, `Triệu chứng lâm sàng`, `Tiền căn`, `Bạch cầu`, `Bili TP/TT`, `Các kết quả xét nghiệm khác (nếu có)`, `Kết quả MSCT/Siêu âm/MRI`, `Chẩn đoán`, `Phương pháp điều trị`, `Bác sĩ thực hiện`.
  - `esd` (`1Z2-kFCybN22QJTc8TmvW7HfRXG1ZP-QVYcN075bSRcc`, files folder `11RUYtn-0kXDc_yaxyqbsa7ESi_o7eTgxBQ2dixtTAVMiMI4gH-IJlyR7JS9IRg6-XMcsuRme`): `Dấu thời gian`, `Ngày làm thủ thuật`, `Bác sĩ thực hiện`, `Họ và Tên bệnh nhân`, `Năm sinh`, `Mã số hồ sơ/ Mã bệnh nhân`, `Tiền căn`, `Kết quả nội soi tiêu hoá`, `Kết quả nội soi siêu âm`, `Kết quả MSCT/Siêu âm/MRI`, `Chẩn đoán`, `Phương pháp điều trị`, `Kết quả giải phẫu bệnh`, `Tường trình thủ thuật`, `Hình ảnh `.
  - `nong` (`12e52ZXHJ-X8078gonAc-lBNq-_hf1PQccC0LkWJe1R0`, files folder `12s2SA9Ml3TuTgpzbfpE27gSUsSGwjA3HkVgm9SLWkm91wDj1UE_ThyB4ACal1rRbIaaR-S1q`): `Dấu thời gian`, `Ngày làm thủ thuật`, `Bác sĩ thực hiện`, `Họ và Tên bệnh nhân`, `Năm sinh`, `Mã số hồ sơ/ Mã bệnh nhân`, `Tiền căn`, `Kết quả nội soi`, `Kết quả MSCT/Siêu âm/MRI`, `Chẩn đoán`, `Phương pháp điều trị`, `Hình ảnh `.
  - `eus` (`1OmxmI6SgvIhiLjfnAJQ_lfrjVSFiRsRoPggxx08F3fA`): `Dấu thời gian`, `Ngày làm thủ thuật`, `Bác sĩ thực hiện`, `Họ và Tên bệnh nhân`, `Năm sinh`, `Mã số hồ sơ/ Mã bệnh nhân`, `Tiền căn`, `Kết quả nội soi`, `Kết quả MSCT/Siêu âm/MRI`, `Chẩn đoán`, `Phương pháp điều trị`, `Kết quả giải phẫu bệnh`.

## 7. Authentication Architecture (Approved: Option 2 — Google Sign-In Gate)
- **Decision:** Integrate a blocking login gate directly inside [index.html](index.html) using Google Identity Services (`gsi/client`), paired with server-side token verification and HMAC-signed session tokens in [apps-script/Code.gs](apps-script/Code.gs).
- **Allowlist:** Restricted to `nhanthu0165@gmail.com` and `nsth.bvbd@gmail.com` (overridable via Apps Script `ScriptProperties` key `ALLOWED_EMAILS`, comma-separated).
- **Token Flow:**
  1. `index.html` hides `.portal-container` behind `#auth-gate` until authenticated.
  2. Google Sign-In returns an `idToken` (JWT), sent to `Code.gs` (`POST action=loginWithGoogle`).
  3. `Code.gs` verifies `idToken` against `https://oauth2.googleapis.com/tokeninfo` (audience, `email_verified`, issuer, expiration, and email allowlist) and issues a 12-hour HMAC-SHA256 `sessionToken` signed with an auto-generated secret stored in `ScriptProperties` (`AUTH_SESSION_SECRET`).
  4. All protected endpoints (`getSchedule`, `getShiftData`, `savePptx`, `exportErcp`, `submitCase`) require a valid `sessionToken`. Schedule loading uses authenticated `action=getSchedule` instead of public `gviz/tq` so department Sheets can be locked to private/restricted access.
## 8. Tracking Board & Weekly Duty Rosters (Doctors & Nurses)
- **Layout (`KHỐI 3` in [index.html](index.html)):**
  - Replaced the `Danh sách chi tiết` view and inline `Nhập ca` buttons in the weekly procedure grid with 3 synchronized tabs sharing the weekly navigator (`Tuần trước / Tuần này / Tuần sau`), keeping the method filter (`#schedule-method-filter`) and patient search box (`#schedule-search`) active on the `Lịch thủ thuật (T2–T6)` tab:
    1. `Lịch thủ thuật (T2–T6)` (weekly procedure matrix with method filter & search)
    2. `Lịch công tác Bác sĩ` (11 assignment rows × 7 days `Thứ Hai → CN`)
    3. `Lịch công tác Điều dưỡng` (14 assignment sub-rows across 10 groups × 7 days `Thứ Hai → CN`, preserving yellow morning highlight and green rest/compensation row)
- **Persistence (`apps-script/Code.gs`):**
  - `GET action=getDutySchedule&weekMondayYmd=YYYY-MM-DD` and `POST action=saveDutySchedule` (authenticated + `LockService`) read/upsert weekly roster JSON by `(weekMondayYmd, dutyType)` into a dedicated Google Sheet `Lịch công tác Bác sĩ & Điều dưỡng` inside `PROJECT_ROOT_FOLDER_ID` (cached via `ScriptProperties` `DUTY_SPREADSHEET_ID`).
  - Supports in-web weekly editing and `Sao chép từ tuần trước`, with default seed data for week `2026-11-30`.

## 9. Procedure Schedule Registration Architecture (Approved: Option A)
- **Scope:** Replace external redirect on `➕ Đăng ký Lịch thủ thuật` with a dedicated in-portal modal (`#schedule-reg-modal`) triggered from both the top banner and the schedule toolbar (`+ Đăng ký ca`), while keeping `Mở Google Form gốc (dự phòng)` (`1t7C7mM0fSZeEbYLcP-pSesn_siHJG_GuYPwEn8ggwlI/viewform`) inside the modal.
- **Spreadsheet Target (`1P8Gj1p2tKNJDISZdwJn-PRFrW9snnYK0qWrDmgT3efA`, tab `Câu trả lời biểu mẫu 3`):**
  - Columns written by `POST action=submitScheduleRegistration` -> `submitScheduleRegistration_(fields)` (authenticated, `LockService`, header-indexed via `buildHeaderIndexMap_()`):
    - `Dấu thời gian` (auto-generated Date), `Ngày hẹn` (required Date), `Họ và Tên bệnh nhân` (required uppercase text), `Năm sinh` (required 4-digit year), `Mã số hồ sơ` (required), `Khoa ` (required: `TQ1`, `TQ1B`, `TQ2`, `TQ2B`, `TQ4`, `Ung bướu` + `Mục khác`), `Phương pháp` (required: `ERCP`, `Nong`, `ESD`, `EUS` + `Mục khác`), `Bác sĩ thực hiện` (required: `Bs Hùng`, `Bs Sang`, `Bs Đức`, `Bs Khôi`, `Bs Thịnh`, `Bs Danh`, `Bs Nhân`, `Bs An` + `Mục khác`).
  - Only appends to `Câu trả lời biểu mẫu 3` (matching Google Form behavior) without mutating manual `Tuần ddMM - ddMM` tabs; UI displays a soft warning for weekend/past dates, keeps modal open after save for consecutive entries, persists drafts in `localStorage`, refreshes `loadScheduleData(true)`, and notifies if the selected week already has a dedicated `Tuần ...` tab.

## 10. Mobile Responsive & Day-Card Architecture (Approved: Option 1 + Option A UI Polish)
- **Scope:** Single-URL responsive design inside [index.html](index.html) preserving the desktop matrix layout at `> 768px` while transforming phone viewports (`<= 768px`, iOS Safari & Android Chrome) into a thumb-first mobile app experience informed by `mobile-design` and `ui-ux-pro-max`.
- **Header, Chip Strip & Surface (`<= 768px`):**
  - Light `#f1f5f9` canvas surface separating elevated `#ffffff` cards; inline SVG icons replace UI emojis across action buttons.
  - Compact `.portal-header` collapsing secondary report/Drive tools behind a compact toggle/row so header height stays minimal.
  - `.procedure-grid` turns into a single-row horizontal scroll-snap chip strip (`flex`, `overflow-x: auto`) at `<= 768px`, bringing `KHỐI 3` (`Lịch thủ thuật & Công tác`) immediately above/near the fold on phone screens.
- **Bottom Thumb Navigation (`#mobile-bottom-nav`):**
  - Fixed bottom navigation inside `#portal-root` (shown only at `<= 768px` with `env(safe-area-inset-bottom)`) offering 5 one-handed actions: `Lịch TT`, `Bác sĩ`, `Điều dưỡng`, `Nhập ca`, and `+ Đăng ký`, synchronized with `setScheduleView()`.
- **Mobile Day-Switcher Card Views (`.mobile-day-strip` & `.mobile-cards-list`):**
  - Shown at `<= 768px` (CSS toggles `.schedule-table` off and `.mobile-schedule-view` on, keeping full DOM parity and desktop behavior intact).
  - Supports switching `T2..T6` + `Cả tuần` for `Lịch thủ thuật` and `T2..CN` for `Lịch công tác Bác sĩ` / `Lịch công tác Điều dưỡng`, defaulting to today's weekday when within the displayed week (otherwise Monday / index `0`), and supporting direct day editing when `isDutyEditing` is active.
- **Touch, Motion, Accessibility & Print Safeguards:**
  - `viewport-fit=cover` + `safe-area-inset-bottom`, `touch-action: manipulation`, `:active` tap scale feedback, `:focus-visible` focus rings, `cursor: pointer` on `.proc-card`, `overscroll-behavior: contain` on `.modal-body`, `@media (prefers-reduced-motion: reduce)`, minimum `44px` touch targets, `16px` mobile inputs to prevent iOS Safari auto-zoom, and bottom-sheet modals at `<= 680px`.
  - `<title>` + inline SVG favicon, shimmer skeleton loading (`buildScheduleSkeletonHtml`), sticky first columns on desktop/tablet tables (`.method-cell`, `.duty-table td.duty-label-cell`), per-day case counts on `.mobile-day-pill`, 1-row mobile filter grid, and landscape `@media print` styling for clean ward schedule printing.

## 11. Duty Schedule PNG Export (Approved: Template 2 + Preview Modal)
- **Scope:** Export action (`#btn-export-duty-image`) strictly enabled only for **`Lịch công tác Bác sĩ`** and **`Lịch công tác Điều dưỡng`**, hidden on `Lịch thủ thuật (T2–T6)`.
- **Rendering & Preview Flow (Option B):**
  - Renders **Template 2 (Modern Medical Card)** on an offscreen HTML5 `<canvas>` (`1560px` logical width at `2x` pixel scale -> `3120px` crisp PNG) with zero external libraries.
  - Preserves `#f1f5f9` card canvas, navy medical gradient banner (`#0f172a -> #1e3a8a`), soft rounded table cells, highlighted today column, red assignment labels, yellow morning rows, green `NGHỈ — BÙ (CHIỀU)` row, grouped 2-row nurse labels, automatic text wrapping, and live draft values when `isDutyEditing` is active.
  - Opens `#duty-image-modal` displaying the generated PNG preview (`<img>`), image metadata, and explicit `Tải ảnh PNG` download action (`Lich-cong-tac-Bac-si_dd-MM-yyyy.png` / `Lich-cong-tac-Dieu-duong_dd-MM-yyyy.png`).

## 12. Emergency Shift Date Override (`submitCase` Option A)
- **Scope:** Strictly applies to `capcuu` (`Can thiệp cấp cứu`) and `ercp` when `Chương trình hay cấp cứu` contains `cấp cứu`; never alters `Chương trình` ERCP (which filters by `Ngày làm thủ thuật`) or ESD/Nong/EUS.
- **No Schema Mutation on Sheets:** Keeps original Google Form/Sheet columns untouched (`Dấu thời gian` stays the shift-window filter key in `isInShiftWindow_`).
- **Behavior:**
  - Frontend `#case-shift-box` (`#case-shift-date` + 1-click previous-shift button) defaults to `getActiveShiftYmd(new Date())` (`hour < 7` -> previous calendar day, `hour >= 7` -> today).
  - If left on the active shift, no override is sent and `submitCase_` logs real server `now`.
  - When overridden to another shift date (e.g., entering a late night/early morning `15/12` emergency case after `07:00` on `16/12`), `resolveCaseTimestamp_` records `Dấu thời gian = 06:59:00` on `shiftDate + 1` (`new Date(win.end.getTime() - 60 * 1000)`), ensuring `getShiftData_` (PPTX report) and `exportErcpReports_` (ERCP Docs) both group the case into the intended shift automatically.

## 13. Shift Report DOCX Export (Approved: Phase 1 — Shift Summary + Drive Docs)
- **Trigger & UI:** `#btn-export-shift-docx` (`Xuất báo cáo trực (.docx)`) inside `#panel-shift` alongside `#btn-export-pptx`, calling `handleExportShiftDocx()` -> `POST action=exportShiftDocx`.
- **Backend Generation (`apps-script/Code.gs` -> `exportShiftDocx_`, `createShiftReportDoc_`):**
  - Reuses `getShiftData_(shiftDate)` (`07:00 D -> < 07:00 D+1`), creates an A4 Google Doc in `CONFIG.DOCX_SUBFOLDER_NAME` (`"Báo cáo trực DOCX theo ngày"` under `PROJECT_ROOT_FOLDER_ID`) via shared `getOrCreateProjectSubfolder_()`, and returns Google Doc URL, `.docx` export link, and folder URL.
  - Sections: Borderless 2-column administrative header (`BỆNH VIỆN BÌNH DÂN` / `KHOA NỘI SOI TIÊU HÓA` + National Motto), `BÁO CÁO TUA TRỰC` title & `Bác sĩ trực` (Template 1 with automatic black text, neutral `#f3f4f6` table headers for crisp black-and-white printing, and a bottom-right date line without signature block), Part I Summary Table (Endo emergency, ERCP emergency, total — cleanly extensible to Phase 2 daytime scheduled counts later), Part II Endo emergency 7-column table, and Part III ERCP emergency blocks via shared `appendErcpCaseBlock_()`.
