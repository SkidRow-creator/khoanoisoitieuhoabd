# TODO — Portal Khoa Nội soi Tiêu hóa

## Đã hoàn thành
- [x] Khảo sát mã nguồn `index.html`, `apps-script/Code.gs`, `ARCHITECTURE.md`
- [x] Khóa Understanding Lock & NFRs và chốt Phương án B cho 5 form ca bệnh
- [x] Thu thập đầy đủ Spreadsheet IDs, File-response Folder IDs và tiêu đề cột của 5 bảng tính (`capcuu`, `ercp`, `esd`, `nong`, `eus`)
- [x] Cập nhật `CONFIG`, `PROCEDURE_CONFIGS`, `submitCase_` (có `LockService`, validate, map header dòng 1, lưu ảnh vào Drive cho ESD/Nong) trong `apps-script/Code.gs`
- [x] Xây dựng Modal nhập liệu 5 phân hệ trong `index.html` (chọn ca từ Lịch thủ thuật trong Modal để auto-fill, lưu nháp `localStorage`, nút mở Google Form gốc dự phòng)
- [x] Tích hợp cổng đăng nhập Google Sign-In (`#auth-gate`) vào `index.html` + xác thực ID token & HMAC session token trên `Code.gs` (allowlist: `nhanthu0165@gmail.com`, `nsth.bvbd@gmail.com`)
- [x] Cấu hình Google OAuth 2.0 Web Client ID (`409275792679-2jaugju9lj7go98ifc3f3f18fkcf2c01.apps.googleusercontent.com`) và bật GitHub Pages (`https://skidrow-creator.github.io/khoanoisoitieuhoabd/`)
- [x] Cập nhật URL Apps Script Web App mới nhất (`AKfycbySoKMK3nX93oHGH5tvuLkzX1zf2_t6rbGBYLqKt2RhoC7y0cnMf70a1SY1YZUuhiuw`) vào `index.html`
- [x] Chuyển Khung theo dõi sang 3 tab (`Lịch thủ thuật (T2–T6)`, `Lịch công tác Bác sĩ`, `Lịch công tác Điều dưỡng`), bỏ `Danh sách chi tiết`/nút `Nhập ca` trên bảng tuần, giữ bộ lọc phương pháp & tìm kiếm bệnh nhân trên tab Lịch thủ thuật, tinh chỉnh bảng màu đồng bộ, thêm sửa & sao chép lịch công tác theo tuần lưu Google Sheets
- [x] Đồng bộ lịch thủ thuật từ các tab `Tuần ddMM - ddMM` (ưu tiên tab tuần + làm giàu `Mã HS`/`Bác sĩ` từ `Câu trả lời biểu mẫu 3` + fallback Form 3 cho tuần chưa có tab), bổ sung chọn tuần nhanh `#schedule-week-jump` và chip tuần sắp tới trong `index.html`
- [x] Viết và chạy vượt qua toàn bộ unit tests (`tests/auth.test.mjs`, `tests/case-entry.test.mjs`, `tests/duty-schedule.test.mjs`, `tests/schedule-sync.test.mjs` — 15/15 pass)
- [x] Cấu hình `clasp` (`.clasp.json`, `apps-script/appsscript.json`), đẩy `apps-script/Code.gs` và cập nhật bản triển khai `@7` vào đúng URL `/exec` hiện tại (`AKfycbySoKMK3nX93oHGH5tvuLkzX1zf2_t6rbGBYLqKt2RhoC7y0cnMf70a1SY1YZUuhiuw`)
- [x] Commit và đẩy các thay đổi (`index.html`, `apps-script/Code.gs`, `.clasp.json`, `apps-script/appsscript.json`, `.gitignore`, `tests/`, docs) lên GitHub Pages
- [x] Xây dựng Modal `#schedule-reg-modal` đăng ký Lịch thủ thuật ngay trên web (nút ở banner & bảng Lịch thủ thuật, giữ Google Form gốc dự phòng, ghi vào `Câu trả lời biểu mẫu 3`, `tests/schedule-reg.test.mjs` — 20/20 pass) và deploy `Code.gs` `@8`
- [x] Commit và đẩy tính năng Đăng ký Lịch thủ thuật (`index.html`, `apps-script/Code.gs`, `tests/schedule-reg.test.mjs`, docs) lên GitHub Pages
- [x] Tối ưu tốc độ tải Lịch thủ thuật lúc mở trang (bỏ vòng `verifySession` tuần tự, cache `CacheService` 120s phân mảnh trên `Code.gs` + `localStorage` trên `index.html`, xóa hàm trùng lặp, `tests/schedule-perf.test.mjs` — 23/23 pass) và deploy `Code.gs` `@9`
- [x] Commit và đẩy gói tối ưu tải lịch + cập nhật `MEMORY.md`/`case-entry.test.mjs` lên GitHub Pages
- [x] Tối ưu giao diện điện thoại trong `index.html` (header/5 thẻ 2 cột gọn, Thẻ theo từng ngày `.mobile-day-strip` cho 3 bảng tuần + chế độ sửa trực tiếp, input 16px chống zoom iOS, touch target >=44px, modal bottom-sheet, `tests/mobile-ui.test.mjs` — 25/25 pass)
- [x] Commit và đẩy bản tối ưu giao diện điện thoại (`index.html`, `tests/mobile-ui.test.mjs`, docs) lên GitHub Pages
- [x] Nâng cấp UI/UX mobile theo Phương án A (chuẩn `mobile-design` + `ui-ux-pro-max`: banner gọn + 5 chip nhập ca cuộn ngang 1 hàng, thanh điều hướng ngón cái `#mobile-bottom-nav`, SVG icon thay emoji, nền `#f1f5f9`, `touch-action`/`overscroll-behavior`/`prefers-reduced-motion`, 25/25 pass)
- [x] Commit và đẩy bản nâng cấp UI/UX mobile Phương án A (`ARCHITECTURE.md`, `MEMORY.md`, `TODO.md`, `index.html`, `tests/mobile-ui.test.mjs`) lên GitHub Pages
- [x] Hoàn thiện 6 điểm polish giao diện web (backup vào `backup/pre-ui-polish-20261211-2136/`, thêm `<title>` + SVG favicon, `cursor: pointer` + `:focus-visible`, dọn dead CSS, hiện số ca trên từng ngày mobile, gộp bộ lọc mobile 1 hàng + sticky cột đầu, `@media print` khổ ngang + Skeleton loading, `tests/ui-polish.test.mjs` — 27/27 pass)
- [x] Commit và đẩy bản polish giao diện (`ARCHITECTURE.md`, `MEMORY.md`, `TODO.md`, `index.html`, `tests/ui-polish.test.mjs`) lên GitHub Pages
- [x] Bổ sung tính năng Lưu ảnh PNG cho 2 bảng Lịch công tác Bác sĩ & Điều dưỡng (không áp dụng cho Lịch thủ thuật T2–T6): nút `#btn-export-duty-image`, renderer Canvas 2x `3120px` theo Mẫu 2 ("Thẻ Y khoa Hiện đại"), Modal xem trước `#duty-image-modal`, `tests/duty-image-export.test.mjs` — 29/29 pass
- [x] Sửa lỗi mất/cắt chữ cột 1 ở ảnh PNG Điều dưỡng (`groupSpan === 0` đè chữ gộp & lệch đường kẻ ngang, `30/30 pass`) và thêm quyền truy cập cho `binhanstu14@gmail.com` trong `Code.gs` (`31/31 pass`)
- [x] Bổ sung chọn tua trực `#case-shift-box` (`shiftDate` — Phương án A) cho `ERCP Cấp cứu` và `Can thiệp cấp cứu` khi nhập bù sau 07:00 sáng hôm sau (`tests/case-entry.test.mjs` — `33/33 pass`, deploy `@11`)
- [x] Sửa lỗi chồng chữ tiêu đề `BÁO CÁO TRỰC NỘI SOI TIÊU HÓA {{SHIFT_DATE}}` lên logo bệnh viện trên slide 2 và slide ERCP của `template-bao-cao-truc.pptx` + `#embedded-pptx-template` trong `index.html` (`tests/pptx-template.test.mjs` — `35/35 pass`)
- [x] Tạo Báo cáo trực `.docx` / Google Docs (`#btn-export-shift-docx` cạnh `.pptx`, `exportShiftDocx_` & `createShiftReportDoc_` chuẩn hành chính BV Bình Dân + tổng kết ca cấp cứu + bảng Can thiệp CC + chi tiết ERCP CC + chữ ký BS trực, `tests/shift-docx.test.mjs` — `38/38 pass`), đồng thời sửa chuẩn API `DocumentApp` (`getCellParagraphs_`, `styleParagraphText_`, deploy `@13`)
- [x] Nâng cấp `#case-shift-box` cho phép lùi/tiến nhiều tua liên tiếp (`stepCaseShiftDate(-1/+1)`), chọn nhanh 4 tua gần nhất (`#case-shift-presets`) hoặc chọn bất kỳ ngày nào (`tests/case-entry.test.mjs` — `39/39 pass`)
- [x] Xác minh endpoint live: GitHub Pages trả HTTP `200` (đã có bản mới nhất `2849f9a`) và Apps Script `@13` (`action=ping`) trả `ok: true, authRequired: true, clientIdConfigured: true`
- [x] Tạo link rút gọn `https://tinyurl.com/khoansthbd` trỏ về `https://skidrow-creator.github.io/khoanoisoitieuhoabd/`

## Việc cần làm tiếp (Phiên sau)
- [ ] Xác nhận thao tác thực tế trên live (`https://skidrow-creator.github.io/khoanoisoitieuhoabd/`) bằng tài khoản Google của khoa:
  - [ ] Kiểm tra hiển thị và chọn nhanh tuần mới (ví dụ `14/12 – 18/12`) từ `#schedule-week-jump` và chip tuần sắp tới
  - [ ] Kiểm tra Google Cloud Console (`OAuth consent screen`) đã thêm `nsth.bvbd@gmail.com` và `binhanstu14@gmail.com` vào Test users (hoặc bấm Publish App)
  - [ ] Kiểm tra nút `Lưu lịch tuần` ở 2 tab Bác sĩ / Điều dưỡng tạo & ghi đúng vào Sheet `Lịch công tác Bác sĩ & Điều dưỡng`
  - [ ] Gửi thử 1 ca thật cho từng phân hệ (Cấp cứu, ERCP, ESD, Nong, EUS) + thử xuất Báo cáo trực `.pptx` / `.docx`
- [ ] Khóa quyền chia sẻ các Google Sheets khoa sang chế độ Riêng tư / Chỉ người được chia sẻ (tắt public view)
- [ ] Bảo trì & tối ưu dài hạn (tùy chọn — cần xác nhận trước khi làm):
  - [ ] Tách `index.html` (~5.500 dòng) thành module `css/` và `js/`, self-host `jszip.min.js` vào `vendor/`
  - [x] Cấu hình `clasp` đồng bộ `apps-script/Code.gs` trực tiếp với Script Project trên Google (`1iiiQufwkxrM5PxORo6ATIGoKlssIn-awmFJqUKYSu5JwvERvrXSMLKK9`)
  - [ ] Thiết lập GitHub Actions tự động chạy `node --test` khi push/PR (chỉ triển khai khi người dùng đồng ý sửa CI/CD)
