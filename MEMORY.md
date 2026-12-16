# MEMORY — Handoff Context (2026-12-02)

## 1. Trạng thái triển khai hiện tại
- **GitHub Repo (Public):** `https://github.com/SkidRow-creator/khoanoisoitieuhoabd.git` (nhánh `main`, commit mới nhất trước handoff: `bd2bcc1`).
- **GitHub Pages (Live):** `https://skidrow-creator.github.io/khoanoisoitieuhoabd/` (`https_enforced: true`, `status: built`).
- **Local Dev Server:** Chạy thử nghiệm bằng `E:\python\python.exe -m http.server 8080 -d "d:\alldevneeds\Lich-khoa-nsth"` tại `http://localhost:8080/`.
- **Apps Script Web App URL đang dùng:** `https://script.google.com/macros/s/AKfycbySoKMK3nX93oHGH5tvuLkzX1zf2_t6rbGBYLqKt2RhoC7y0cnMf70a1SY1YZUuhiuw/exec` (Deployment `@15`, đã xác nhận `action=ping` trả về `ok: true, authRequired: true, clientIdConfigured: true`).
- **Apps Script `clasp` CLI:** Đã cấu hình `.clasp.json` (`scriptId: 1iiiQufwkxrM5PxORo6ATIGoKlssIn-awmFJqUKYSu5JwvERvrXSMLKK9`, `rootDir: "apps-script"`) và `apps-script/appsscript.json`; `.clasprc.json` đã được chặn trong `.gitignore`. Để đẩy & cập nhật bản triển khai sau này: `clasp push --force` rồi `clasp deploy -i AKfycbySoKMK3nX93oHGH5tvuLkzX1zf2_t6rbGBYLqKt2RhoC7y0cnMf70a1SY1YZUuhiuw -d "..."`.
- **Google OAuth Client ID (Web):** `409275792679-2jaugju9lj7go98ifc3f3f18fkcf2c01.apps.googleusercontent.com`
  - File `client_secret_*.json` nằm cục bộ trên máy, **đã được chặn bởi `.gitignore` (`client_secret*.json`)** và chưa bao giờ commit lên Git.
- **Email được phép đăng nhập (`ALLOWED_EMAILS`):** `nhanthu0165@gmail.com`, `nsth.bvbd@gmail.com`, `binhanstu14@gmail.com` (có thể ghi đè qua `ScriptProperties` trên Apps Script với key `ALLOWED_EMAILS`).

## 2. Kiến trúc & Quy tắc dữ liệu quan trọng
- **Xác thực (`auth`):**
  - Toàn bộ giao diện bị khóa sau `#auth-gate` trong `index.html`; chỉ tải dữ liệu sau khi `loginWithGoogle` hoặc `verifySession` trả về `sessionToken` HMAC-SHA256 hợp lệ (thời hạn 12 giờ, bí mật tự sinh trong `ScriptProperties` `AUTH_SESSION_SECRET`).
  - Lịch thủ thuật không còn đọc qua `gviz/tq` công khai; mọi request đi qua `Code.gs` kèm `token`.
- **Nhập liệu 5 phân hệ ca bệnh (`submitCase`):**
  - 5 thẻ thủ thuật mở Modal `#case-modal` ngay trên web, vẫn giữ link `Form gốc ↗` dự phòng.
  - `Code.gs` map cột theo tiêu đề dòng 1 (`buildHeaderIndexMap_` có `trim()`, hỗ trợ `"Hình ảnh "` có khoảng trắng cuối ở ESD/Nong), dùng `LockService`, tìm dòng cuối qua cột dữ liệu chính (`findLastDataRow_`) để không nhảy qua công thức cột `Tuổi` (`=2026-E...`) ở sheet ERCP. Riêng `ERCP Cấp cứu` và `Can thiệp cấp cứu` có thêm `#case-shift-box` (`shiftDate`, Phương án A): khi nhập bù sau `07:00` sáng cho tua trực hôm trước, `resolveCaseTimestamp_` tự ghi `Dấu thời gian` về `06:59:00` sáng hôm sau thuộc cửa sổ tua đó để Báo cáo trực PPTX và ERCP Docs gom đúng ngày.
- **Đăng ký Lịch thủ thuật (`submitScheduleRegistration`):**
  - Modal `#schedule-reg-modal` trong `index.html` mở từ nút `➕ Đăng ký Lịch thủ thuật` trên banner hoặc `+ Đăng ký ca` ở góc bảng Lịch thủ thuật, giữ link `Mở Google Form gốc (dự phòng)` (`1t7C7mM0fSZeEbYLcP-pSesn_siHJG_GuYPwEn8ggwlI/viewform`).
  - `Code.gs` (`submitScheduleRegistration_`) ghi 8 cột chuẩn vào tab `Câu trả lời biểu mẫu 3` (`Dấu thời gian`, `Ngày hẹn`, `Họ và Tên bệnh nhân` IN HOA, `Năm sinh` 4 số, `Mã số hồ sơ`, `Khoa `, `Phương pháp`, `Bác sĩ thực hiện`) với `LockService`, không ghi đè tab `Tuần ...` (báo nhắc nhẹ nếu tuần đó đã có tab riêng).
- **Bảng theo dõi 3 tab (`KHỐI 3`):**
  - Đã bỏ `Danh sách chi tiết` và nút `Nhập ca` trên thẻ lịch tuần; giữ bộ lọc phương pháp (`#schedule-method-filter`), ô tìm kiếm bệnh nhân (`#schedule-search`), thêm dropdown chọn tuần nhanh (`#schedule-week-jump`) và chip nhảy nhanh tới các tuần sắp tới trong `#schedule-stats` trên tab `Lịch thủ thuật (T2–T6)`.
  - Đồng bộ lịch thủ thuật (`getScheduleData_` trong `Code.gs`) dùng chiến lược Hybrid Merge: ưu tiên đọc mọi tab `Tuần ddMM - ddMM` cho tuần đã lập sheet tuần (giữ nguyên các ca chuyển ngày/thêm tay), tự ghép `mahs` và `bacSi` từ `Câu trả lời biểu mẫu 3` theo `Họ tên + Năm sinh`, và fallback về `Câu trả lời biểu mẫu 3` cho tuần chưa tạo tab tuần (kèm trả về `weekSummaries`). Kết quả được cache trong `CacheService` (phân mảnh <=90KB/chunk, TTL 120s, tự xóa khi `submitScheduleRegistration_` chạy, `refresh=1` bỏ qua cache). Lúc mở trang khi đã có `sessionToken`, `verifyStoredSessionOnBoot()` gọi thẳng `GET action=getSchedule` (trả kèm `user`) thay vì chặn tuần tự qua `verifySession`, đồng thời lưu cache `nsth_schedule_cache_v1` trong `localStorage` (xóa khi đăng xuất/hết hạn).
  - Tab 1: `Lịch thủ thuật (T2–T6)` | Tab 2: `Lịch công tác Bác sĩ` (11 hàng × 7 ngày) | Tab 3: `Lịch công tác Điều dưỡng` (14 tiểu mục × 7 ngày).
  - Seed mặc định tuần `2026-11-30` (`30/11 - 06/12/2026`) trong `DEFAULT_DUTY_SEED`; chỉnh sửa/sao chép tuần lưu vào Google Sheet `Lịch công tác Bác sĩ & Điều dưỡng` trong thư mục `11EtXK6sHWeBV2mAIzb_qFhXnUU8G03_F`.
  - Màu sắc `.duty-table` đã đồng bộ palette slate/blue/cream/teal của portal.
  - **Xuất ảnh PNG lịch công tác:** Chỉ hiển thị nút `#btn-export-duty-image` (`Lưu ảnh`) ở 2 tab Bác sĩ & Điều dưỡng (ẩn ở tab Lịch thủ thuật); dùng HTML5 `<canvas>` offscreen (`1560px` x `2` = `3120px`, Mẫu 2 "Thẻ Y khoa Hiện đại", giữ nguyên dòng vàng/xanh, chữ đỏ, cột hôm nay và dữ liệu đang sửa nháp) mở trong Modal xem trước `#duty-image-modal` trước khi tải về (`Lich-cong-tac-Bac-si_dd-MM-yyyy.png` / `Lich-cong-tac-Dieu-duong_dd-MM-yyyy.png`).
- **Giao diện điện thoại (`<= 768px` trong `index.html`):**
  - Rút gọn `.portal-header` (ẩn phụ đề desktop, action bar cuộn ngang gọn) + chuyển 5 thẻ nhập ca thành dải chip cuộn ngang 1 hàng (`scroll-snap-type: x mandatory`) để thấy ngay `Lịch thủ thuật` ở nửa trên màn hình.
  - Bổ sung thanh điều hướng cố định dưới đáy `#mobile-bottom-nav` (5 nút ngón cái: `Lịch TT | Bác sĩ | Điều dưỡng | Nhập ca | + Đăng ký`) đồng bộ với `setScheduleView()`.
  - Bảng Lịch thủ thuật (T2–T6) và Lịch công tác Bác sĩ/Điều dưỡng tự chuyển sang Thẻ theo từng ngày (`.mobile-day-strip` `T2..T6`/`T2..CN` + `Cả tuần`, hỗ trợ sửa trực tiếp khi bật `Chỉnh sửa lịch tuần`).
  - Nền `#f1f5f9` tách lớp card, thay emoji nút bằng SVG `.ui-icon`, `<title>` + SVG favicon, `:focus-visible`, sticky cột đầu trên tablet/laptop, `@media print` khổ A4 ngang, Skeleton loading, hiện số ca trực tiếp trên từng pill ngày mobile, gộp bộ lọc mobile 1 hàng, `viewport-fit=cover`, input `16px` chống zoom iOS, nút chạm `>= 44px`, `:active` feedback, `touch-action: manipulation`, `overscroll-behavior: contain`, `prefers-reduced-motion`, modal bottom-sheet (`<= 680px`).

## 3. Bộ kiểm thử hiện có
- Chạy bằng: `node --test tests/auth.test.mjs tests/case-entry.test.mjs tests/duty-schedule.test.mjs tests/schedule-sync.test.mjs tests/schedule-reg.test.mjs tests/schedule-perf.test.mjs tests/mobile-ui.test.mjs tests/ui-polish.test.mjs tests/duty-image-export.test.mjs tests/pptx-template.test.mjs tests/shift-docx.test.mjs`
- Kết quả lần chạy cuối: **41/41 pass** (dùng `vm` sandbox và mock `SpreadsheetApp`, `DriveApp`, `DocumentApp`, `UrlFetchApp`, `PropertiesService`, `LockService`, `CacheService`).

## 4. Điểm lưu ý khi mở phiên làm việc tiếp theo
1. Kiểm tra mục `TODO.md` -> phần **Việc cần làm tiếp**.
2. Nếu người dùng deploy lại `Code.gs` bằng **Tạo bản triển khai mới** (thay vì *Quản lý các bản triển khai > Edit > Phiên bản mới*), URL `/exec` sẽ đổi và cần cập nhật `DEFAULT_APPS_SCRIPT_URL` trong `index.html`.
3. Tuyệt đối không commit `client_secret*.json`, `.env*`, hoặc file `.pptx` chứa dữ liệu bệnh nhân thật.

## 5. Bài học tránh lặp lỗi (Lessons Learned)
1. **CSS Grid 12 cột cho Modal Form (`.case-form-grid`):**
   - Trong `index.html`, `.case-form-grid` dùng `grid-template-columns: repeat(12, 1fr)` và CHỈ hỗ trợ các class `.col-3`, `.col-4`, `.col-6`, `.col-8`, `.col-12` (responsive xuống `col-12` ở `@media (max-width: 680px)`).
   - **Tuyệt đối không** dùng tên class tự chế như `half`/`full` (làm mọi trường co thành 1/12 cột đứng). Mọi modal form mới dùng `.case-form-grid` bắt buộc phải dùng `col-3|col-4|col-6|col-8|col-12` và có unit test kiểm tra `span` trong `tests/case-entry.test.mjs` / `tests/schedule-reg.test.mjs`.
2. **Header `.modal-head` khi modal cao gần bằng viewport:**
   - `.modal-card` phải giữ `max-height: 92vh; display: flex; flex-direction: column;` với `.modal-head { flex-shrink: 0; }` để thanh tiêu đề modal không bị đẩy ra ngoài mép trên màn hình nhỏ / iframe.
3. **Google Apps Script `DocumentApp` API thật (`TableCell`, `Text`, `Paragraph`):**
   - `TableCell` **không** có `.getParagraphs()`; bắt buộc dùng `getCellParagraphs_(cell)` qua `cell.getNumChildren()` + `cell.getChild(i)` kiểm tra `DocumentApp.ElementType.PARAGRAPH`.
   - `setFontFamily`, `setFontSize`, `setBold`, `setItalic`, `setForegroundColor` gọi trên `Text` (`para.editAsText()`) qua `styleParagraphText_()`, không gọi trực tiếp trên `Paragraph`. Mock trong `tests/shift-docx.test.mjs` không được giả lập `.getParagraphs()` và có guard tĩnh chặn `.getParagraphs(`.
4. **Chống kế thừa `italic` / `bold` khi dùng `body.appendParagraph()` trong Google Docs:**
   - `body.appendParagraph()` trên Google Docs tự kế thừa style `italic` / `bold` từ đoạn ngay trước đó (ví dụ dòng ghi chú `"Không có ca ..."` in nghiêng làm toàn bộ phần `III. ERCP CẤP CỨU` phía sau bị nghiêng theo).
   - Mọi helper format đoạn (`styleParagraphText_()`, `appendLabeledLine_()`) bắt buộc phải gọi tường minh `text.setItalic(!!o.italic)` / `text.setItalic(false)` và test mock phải mô phỏng kế thừa `lastBodyParaItalic` + kiểm tra trường hợp `Can thiệp CC = 0 ca` & `ERCP CC >= 1 ca`.
5. **Báo cáo trực Word (`.docx`) chuẩn in trắng đen:**
   - Dùng **chữ màu đen tự động** (tuyệt đối không truyền `color` / `setForegroundColor` trong `createShiftReportDoc_`), tiêu đề bảng dùng nền xám nhạt `#f3f4f6`, viền `#4b5563`, giữ dòng `TP. Hồ Chí Minh, ngày ...` cuối trang và không chèn khối ký tên.

