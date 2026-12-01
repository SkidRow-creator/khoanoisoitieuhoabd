# Architecture & Decision Log — Khoa Nội soi Tiêu hóa Portal

## 1. System Overview
- **Frontend:** Static single-page portal ([index.html](index.html)) hosted on GitHub Pages (`https://skidrow-creator.github.io/khoanoisoitieuhoabd/`).
- **Template Asset:** [template-bao-cao-truc.pptx](template-bao-cao-truc.pptx) — sanitized 4-slide template derived from `Giao-ban-tua-trực-TQ-BS-Quyết-14-06.pptx` (hospital master theme/logos preserved, all historical patient PII removed).
- **Backend API:** Google Apps Script Web App ([apps-script/Code.gs](apps-script/Code.gs)) deployed under the department Google account to read private/internal Google Sheets, generate ERCP Google Docs/DOCX exports, and save generated `.pptx` files to Google Drive.

## 2. Data Sources & Shift Filtering
- **Procedure Schedule (`1P8Gj1p2tKNJDISZdwJn-PRFrW9snnYK0qWrDmgT3efA`, tab `Câu trả lời biểu mẫu 3`):**
  - Rendered natively inside `index.html` in two synchronized views (Weekly T2–T6 matrix grouped by method `ERCP`, `ESD`, `Nong`, `EUS`, and searchable detailed list).
  - Loaded via Google Visualization JSONP (`gviz/tq`) with automatic fallback to Apps Script `action=getSchedule` so it works across `file://`, Google Sites, and static hosting without CORS issues.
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
