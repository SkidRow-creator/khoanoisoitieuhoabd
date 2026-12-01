# TODO — Triển khai Nhập liệu 5 Form Ca bệnh trên Web (Phương án B)

## Đã hoàn thành
- [x] Khảo sát mã nguồn `index.html`, `apps-script/Code.gs`, `ARCHITECTURE.md`
- [x] Khóa Understanding Lock & NFRs với người dùng
- [x] Chốt phương án thiết kế: Phương án B (Web Schema + `SpreadsheetApp` Header Mapping + Auto-fill từ Lịch + Nút Form gốc dự phòng)
- [x] Lấy đầy đủ Spreadsheet IDs, File-response Folder IDs và tiêu đề cột của cả 5 bảng tính (`capcuu`, `ercp`, `esd`, `nong`, `eus`)
- [x] Lưu Decision Log & Schema vào `ARCHITECTURE.md`
- [x] Cập nhật `CONFIG`, `PROCEDURE_CONFIGS` và thêm `submitCase_` (có `LockService`, validate, tìm dòng dữ liệu cuối bỏ qua công thức phụ, map header dòng 1, lưu ảnh vào Drive cho ESD/Nong) trong `apps-script/Code.gs`
- [x] Xây dựng Modal nhập liệu 5 phân hệ trong `index.html` (hỗ trợ `[Mục khác]`, checkbox, upload ảnh cho ESD/Nong, lưu nháp `localStorage`, nút mở Google Form gốc dự phòng)
- [x] Tích hợp chọn ca từ Lịch thủ thuật để auto-fill (trong Modal và nút `Nhập ca` trực tiếp trên bảng Lịch tuần & Danh sách chi tiết)
- [x] Tích hợp cổng đăng nhập Google Sign-In vào `index.html` + xác thực ID token & HMAC session token trên `Code.gs` (allowlist ban đầu: `nhanthu0165@gmail.com`, `nsth.bvbd@gmail.com`)
- [x] Cấu hình Google OAuth 2.0 Web Client ID vào `Code.gs` và `index.html`
- [x] Chuyển bảng theo dõi sang 3 tab (`Lịch thủ thuật (T2–T6)`, `Lịch công tác Bác sĩ`, `Lịch công tác Điều dưỡng`), bỏ `Danh sách chi tiết`/lọc/tìm kiếm/nút `Nhập ca`, thêm chỉnh sửa và sao chép lịch công tác theo tuần lưu Google Sheets
- [x] Viết và chạy vượt qua unit tests (`tests/case-entry.test.mjs`, `tests/auth.test.mjs`, `tests/duty-schedule.test.mjs`)

## Việc cần làm tiếp (Triển khai thực tế)
- [ ] Cập nhật & Deploy phiên bản mới cho `apps-script/Code.gs` trên Google Apps Script Web App
- [ ] Chuyển quyền chia sẻ các Google Sheets khoa sang chế độ Riêng tư / Nội bộ (tắt public view) để khóa đường vòng `gviz/tq`
- [ ] Kiểm thử đăng nhập thực tế với `nhanthu0165@gmail.com` và thử gửi 1 ca cho từng phân hệ
