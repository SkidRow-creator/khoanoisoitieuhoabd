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
- [x] Viết và chạy vượt qua toàn bộ unit tests (`tests/auth.test.mjs`, `tests/case-entry.test.mjs`, `tests/duty-schedule.test.mjs` — 13/13 pass)

## Việc cần làm tiếp (Phiên sau)
- [ ] Xác nhận trên live (`https://skidrow-creator.github.io/khoanoisoitieuhoabd/` & `localhost:8080`):
  - [ ] Kiểm tra Google Cloud Console (`OAuth consent screen`) đã thêm `nsth.bvbd@gmail.com` vào Test users hoặc Publish App
  - [ ] Kiểm tra nút `Lưu lịch tuần` ở 2 tab Bác sĩ / Điều dưỡng tạo & ghi đúng vào Sheet `Lịch công tác Bác sĩ & Điều dưỡng`
  - [ ] Gửi thử 1 ca cho từng phân hệ (Cấp cứu, ERCP, ESD, Nong, EUS) và kiểm tra dữ liệu thực tế trên Google Sheets
- [ ] Khóa quyền chia sẻ các Google Sheets khoa sang chế độ Riêng tư / Chỉ người được chia sẻ (tắt public view)
- [ ] Tạo link rút gọn `https://tinyurl.com/khoansthbd` trên giao diện TinyURL (alias còn trống)
- [ ] Bảo trì & tối ưu dài hạn (tùy chọn khi mở rộng):
  - [ ] Tách `index.html` (~3.500 dòng) thành module `css/` và `js/`, self-host `jszip.min.js` vào `vendor/`
  - [ ] Cấu hình `clasp` đồng bộ `apps-script/Code.gs` trực tiếp với Script Project trên Google
  - [ ] Thiết lập GitHub Actions tự động chạy `node --test` khi push/PR
