# Plan – kiến trúc & công nghệ

## Kiến trúc
```
[CTU: dkmh / dkmhfe / ...]  <-- fetch (credentials: include, chỉ đọc) --  [Extension service worker + adapters]
                                                                              |  chrome.runtime.onMessageExternal
                                                                              v
                                                      [Web app (origin cố định)  -- IndexedDB, domain logic, UI]
```
Monorepo (pnpm workspaces):
```
packages/
  schema/        # type + zod validation của SyncBundle (dùng chung)
  domain/        # GPA, what-if, điểm mục tiêu, tiên quyết, lộ trình, TKB/xung đột, dự báo (thuần, không DOM)
  regulations/   # regulations.v1.json + loader
  ui-tokens/     # CSS variables sáng/tối, bảng 8 màu học phần + hàm hash mã HP → màu (dùng chung web & popup extension)
apps/
  extension/     # WXT + TypeScript, MV3, Chromium
  web/           # React + Vite + TypeScript (tuân thủ specs/design.md)
  landing/       # Trang giới thiệu tĩnh + chính sách riêng tư (xây bằng kit design-taste-frontend, kiểm bằng gate.mjs)
fixtures/        # HTML/JSON ẩn danh cho test adapter
```

## Công nghệ
| Phần | Chọn | Lý do |
|---|---|---|
| Extension | WXT (MV3) + TS | build Chrome/Edge/Brave/Cốc Cốc từ một codebase |
| Parse HTML | `DOMParser` (trong offscreen document) hoặc `linkedom` | service worker không có DOM → dùng offscreen doc cho parse |
| Web | React + Vite + TS, Zustand, Tailwind (map CSS variables từ `packages/ui-tokens` theo `design.md`) | đơn giản, build tĩnh, sáng/tối thống nhất, host được ở bất kỳ đâu |
| Font & Icon | `@fontsource/be-vietnam-pro`, `@fontsource/jetbrains-mono` (subset `vietnamese` + `latin`), `lucide-react` | tự host, hỗ trợ tiếng Việt có dấu ổn định, một bộ icon thống nhất |
| Đa ngôn ngữ (i18n) | `i18next` + `react-i18next` | tách chuỗi từ P0 (`vi` mặc định, `en` sau P1) |
| Lưu trữ | IndexedDB qua `idb`/Dexie | local-first |
| Validate | zod | chặn dữ liệu sai/độc hại từ extension hoặc file import |
| Biểu đồ | Recharts / uPlot | |
| Import | SheetJS (xlsx/csv), pdf.js (best-effort) | |
| Xuất | `ics` lib, `html-to-image` (ảnh chia sẻ TKB 4:5 & 9:16), `pdf-lib`/print CSS | |
| Landing | Kit `design-taste-frontend` (HTML/CSS tĩnh + `gate.mjs`) | đảm bảo chất lượng trang giới thiệu công khai trước khi phát hành |
| Test | Vitest (domain, adapter bằng fixture), Playwright (web), kiểm thử thủ công extension | |

## Luồng đồng bộ (Extension)
1. Web gọi `chrome.runtime.sendMessage(EXT_ID, {type:'PING'})`. Không phản hồi → hiển thị hướng dẫn cài / dùng import.
2. Web gửi `{type:'SYNC', scopes:[...], consentToken}`. Extension kiểm tra `sender.origin` thuộc allowlist.
3. Extension hiển thị popup/overlay xác nhận (liệt kê dữ liệu), chỉ chạy khi người dùng bấm.
4. Mỗi adapter: `fetch` trang (GET hoặc POST form) với `credentials:'include'` → phát hiện chưa đăng nhập (redirect về trang login hoặc thiếu thẻ đặc trưng) → parse → validate zod.
5. Gộp thành `SyncBundle`, trả về web (chunk nếu > 64 MB giới hạn message; thực tế nhỏ).
6. Web validate lần nữa, ghi IndexedDB nếu người dùng đồng ý lưu.

Điểm cần chốt khi xây:
- `externally_connectable.matches` = origin web (production + localhost dev). **EXT_ID cố định** → cần giữ key khi dev (`key` trong manifest) và khi xuất bản Chrome Web Store/Edge Add-ons.
- Rate-limit lịch sự: tuần tự, delay nhỏ giữa request, không chạy nền định kỳ ở v1 (chỉ khi người dùng bấm).
- Trang đăng ký là SPA: ưu tiên gọi API nội bộ mà SPA dùng (xem Open item 1); nếu API cần token trong storage của trang → dùng content script chạy trong trang đó để đọc dữ liệu hiển thị (DOM) thay vì lấy token.
- Không bao giờ log nội dung phản hồi CTU ra console ở bản build production.

## Adapter (mỗi adapter = `fetch` + `parse` thuần + fixture)
| Adapter | Đầu vào | Đầu ra | Giai đoạn |
|---|---|---|---|
| `profile` | `hindex.php` | `Student` | P0 |
| `plan` | `ctdt/codes/sindex.php` | `PlanEntry[]` | P0 |
| `transcript` | 2 bước: `GET qldiem/codes/index.php?mID=101` (lấy `formInDiem` + ô ẩn) → `POST qldiem/codes/HamInBangDiemSinhVien.php` (`IN=tatca`, `rdoInDiem=rdoInTatCa`, + ô ẩn) | `Enrollment[]` theo học kỳ + `programName` | P0 (**nguồn điểm chính**) |
| `grades` | `qldiem` POST (từng kỳ hoặc tất cả) | `TermResult.official` + dự phòng `enrollments` | P0 |
| `registration` | `dkmhfe` (API/DOM) | `Registration` | P0/P2 |
| `openSections` | màn hình chọn học phần | `Section[]` | P2 (chờ mẫu) |
| `curriculum` | `ctdt` / `kqtn` / "Danh mục học phần" | `Curriculum` | P1/P2 (chờ mẫu) |
| `exams`, `training` | `sv/fastlogin` host khác | `Exam[]`, điểm RL | P3 (chờ mẫu) |

Mỗi adapter xuất `version`; fixture lưu trong `fixtures/<adapter>/<yyyy-mm>.html` (ẩn danh). Một test "contract" chạy parse fixture → so snapshot JSON.

## Domain logic (packages/domain)
- `gpa.ts`: tính GPA học kỳ/tích lũy theo `regulations`; nhận điều chỉnh what-if; trả về breakdown (để giải thích).
- `target.ts`: GPA cần đạt, khả thi/không khả thi, phân bổ.
- `components.ts`: điểm cuối kỳ tối thiểu theo trọng số.
- `prereq.ts`: đồ thị tiên quyết, kiểm tra đủ điều kiện, phát hiện chu trình.
- `roadmap.ts`: gợi ý học kỳ tới, giới hạn TC.
- `timetable.ts`: parse tiết/tuần, xung đột có xét tuần, chấm điểm phương án, tìm phương án (backtracking có cắt tỉa; số nhóm thường nhỏ).
- `forecast.ts`: dự báo tốt nghiệp.
- `ics.ts`: sinh sự kiện lặp theo tuần học thực (cần mốc ngày bắt đầu học kỳ → nhập tay/cấu hình).
Mọi hàm thuần, có unit test; số liệu mẫu: HK Hè 2025-2026 phải ra 3.81 (xem `research/sample-analysis.md`).

## Triển khai & phát hành
- Web: static hosting (GitHub Pages / Cloudflare Pages / Netlify), không backend.
- Extension: v0 cài thủ công (Load unpacked) cho thử nghiệm → Chrome Web Store + Edge Add-ons (Cốc Cốc/Brave cài được từ store của Chrome).
- Chính sách quyền riêng tư công khai (bắt buộc khi lên store), nêu rõ không lưu mật khẩu, dữ liệu ở local.

## Rủi ro
| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| CTU đổi giao diện → parser hỏng | Cao | adapter cô lập, fixture, báo lỗi rõ, import file dự phòng |
| Trường không đồng ý việc tự động đọc dữ liệu | Trung bình | chỉ đọc, thao tác do người dùng bấm, có phiên đăng nhập của chính họ; liên hệ DIT/Phòng Đào tạo để thông báo |
| Quy chế/thang điểm sai | Cao | config có `verified`, đối chiếu dữ liệu thật, cảnh báo lệch với số của trường |
| SPA đăng ký thay đổi/cần token | Trung bình | ưu tiên DOM-reading qua content script; kiểm tra Network trước |
| Dữ liệu mẫu rò rỉ cá nhân | Trung bình | script ẩn danh fixture; `.gitignore` thư mục mẫu thô |

## Open items (cần trả lời trước khi code adapter/domain tương ứng)
1. **Network của trang đăng ký học phần (`dkmhfe`)**: có gọi API JSON không? Endpoint, phương thức, header xác thực.
2. **Quy chế chính thức**: bảng quy đổi điểm (đã suy ra, chưa xác nhận hết), ngưỡng xếp loại tốt nghiệp, giới hạn tín chỉ mỗi kỳ (tối thiểu/tối đa, học kỳ hè), chính sách học lại/cải thiện.
3. ~~ĐTB tích lũy có tính GDQP không?~~ **Đã giải quyết** (`sample-analysis.md` §3d): ĐTB tích lũy loại học phần `(*)`. Còn mở: học lại/cải thiện/F, GDTC, và **học kỳ chưa chốt không có trong bản in "tất cả"** (HK1 26-27 vắng mặt) → cần payload `rdoInMotSo` (hoặc dùng trang "Xem điểm học kỳ") để lấy học kỳ hiện tại. Lịch sử (không còn hiệu lực): Bản in "tất cả học kỳ" (đã có cách lấy) cho toàn bộ điểm → tự tính rồi so với số chính thức 3.38 / 43 TC để suy ra quy tắc. Cần 1 bản in "tất cả" thật.
3b. ~~Payload thật của form `formInDiem`~~ **Đã giải quyết** (xem `research/sample-analysis.md` §3c): `GET index.php?mID=101` → đọc form → `POST HamInBangDiemSinhVien.php` kèm `IN=tatca` + `rdoInDiem=rdoInTatCa` + mọi ô ẩn (gồm `__ncforminfo`). Còn thiếu: 1 bản HTML thật của bản in "tất cả" để làm fixture, và xác nhận học kỳ Hè có xuất hiện không.
3c. Extension `fetch` POST trực tiếp (không mở tab). Phát hiện lỗi: phản hồi < ~1 KB hoặc thiếu chuỗi `Mẫu In D5050A0` ⇒ coi là thất bại (thiếu `IN`, token hỏng, phiên hết hạn) và báo "chưa đăng nhập hoặc CTU đổi giao diện".
3d. `__ncforminfo` là token động do server sinh mỗi lần tải form; chưa rõ thời hạn/tính một lần. Luôn lấy mới ngay trước POST, không lưu.
4. **CTĐT ngành Kỹ thuật phần mềm K51**: tổng TC tốt nghiệp, nhóm học phần, tiên quyết (lấy từ trang nào của hệ thống, hay import).
5. **Danh sách nhóm học phần đang mở** (màn hình chọn học phần) và **trang TKB**.
6. **Ngày bắt đầu học kỳ, lịch thi, hạn đăng ký/học phí** lấy từ đâu (cho .ics và nhắc lịch).
7. Tên miền web chính thức (để cố định `externally_connectable`).
8. **Tên sản phẩm chính thức** thay cho tên tạm "CTU Planner" trước khi phát hành lên Chrome Web Store / Edge Add-ons.
9. **Mã màu accent cuối cùng** sau khi đo contrast thực tế (≥ 4.5:1) trên cả hai chế độ sáng và tối (`design.md` §2.2).
10. **Pháp lý tên gọi:** có cần liên hệ/xin phép Trường Đại học Cần Thơ khi nhắc tên "Đại học Cần Thơ" trong phần mô tả ứng dụng và trang giới thiệu không.
