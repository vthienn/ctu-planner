# Spec – CTU Planner

Bộ công cụ gồm **Extension (Chromium, MV3)** lấy dữ liệu từ hệ thống CTU và **Web app** dùng dữ liệu đó để lập kế hoạch học tập. Xem `constitution.md` cho nguyên tắc, `design.md` cho toàn bộ thiết kế giao diện, và `research/sample-analysis.md` cho dữ liệu thật đã quan sát.

## Người dùng & mục tiêu
Sinh viên CTU muốn: biết mình còn thiếu bao nhiêu tín chỉ, GPA đang/sẽ ra sao, xếp thời khóa biểu và học kỳ tới nên học gì – mà không phải nhập tay dữ liệu.
Tiêu chí UX chung: một thao tác "Đồng bộ" là có dữ liệu; dùng được ngay cả khi không có extension; mọi con số có giải thích nguồn gốc.

## Phạm vi theo giai đoạn
| Giai đoạn | Nội dung |
|---|---|
| **P0 – Nền** | Schema, extension đồng bộ hồ sơ + KHHT + điểm, web lưu IndexedDB, màn hình đồng ý/xóa dữ liệu, import/export JSON, US-14 Onboarding, US-15 Popup extension, khung trạng thái rỗng/lỗi/tải, khung i18n (`vi`) |
| **P1** | US-1 GPA & what-if, US-2 Tiến trình tín chỉ, US-3 Điểm mục tiêu, US-4 Điểm thành phần |
| **P2** | US-5 Lộ trình học kỳ, US-6 Kiểm tra tiên quyết/song hành, US-7 Thời khóa biểu & trùng lịch, US-8 Nhiều phương án TKB |
| **P3** | US-9 Biểu đồ, US-10 Dự báo tốt nghiệp, US-11 Nhắc lịch/.ics, US-12 Xuất báo cáo PDF, US-13 Rèn luyện (tùy chọn), US-16 Landing page + chính sách riêng tư, US-17 Ảnh chia sẻ TKB, US-18 Tiếng Anh (sau P1) |

Ngoài phạm vi v1: đăng ký/rút học phần tự động, lưu mật khẩu, Firefox/Safari, app di động, server lưu dữ liệu, tự động đăng nhập.

## Đồng bộ & đồng ý (P0)
**US-0 Đồng bộ dữ liệu từ CTU**
- Là sinh viên, tôi bấm "Đồng bộ từ CTU" trên web; extension (đã cài) lấy dữ liệu và trả về web.
- AC1: Lần đầu, hiện hộp thoại liệt kê dữ liệu sẽ lấy (hồ sơ cơ bản, KHHT, điểm các học kỳ, học phần đăng ký học kỳ hiện tại) và dữ liệu **không** lấy (thông tin gia đình, địa chỉ, SĐT, ngày sinh). Phải bấm "Đồng ý".
- AC2: Có ô tùy chọn "Lưu dữ liệu trên máy này cho lần sau" (mặc định bật sau khi đồng ý). Tắt = chỉ giữ trong phiên.
- AC3: Chưa đăng nhập CTU → extension mở tab đăng nhập CTU và báo "Hãy đăng nhập rồi bấm Thử lại". Không bao giờ yêu cầu hoặc lưu mật khẩu.
- AC4: Hiển thị tiến độ từng bước (Hồ sơ → KHHT → Điểm → Đăng ký) và lỗi theo từng bước; lỗi một trang không làm mất dữ liệu các trang khác.
- AC5: Dữ liệu hiển thị kèm "Cập nhật lần cuối: …" và nút làm mới.
- AC6: "Xóa toàn bộ dữ liệu" xóa IndexedDB và trạng thái đồng ý; có xác nhận.
- AC7: Không có extension → import file JSON (xuất từ extension) hoặc nhập tay; web vẫn hoạt động đầy đủ.
- AC8: Mọi dữ liệu có `source` (`ctu-sync` | `import` | `manual`) và `fetchedAt`.
- AC9: Điểm được lấy từ **bảng điểm cá nhân** (in tất cả học kỳ) làm nguồn chính; các dòng tổng kết chính thức (ĐTB, TC tích lũy) lấy từ trang "Xem điểm học kỳ" để đối chiếu. Nếu hai nguồn lệch, hiển thị cảnh báo thay vì tự chọn.
- AC10: Người dùng không cần chọn ngày tháng/học kỳ; extension tự gọi "In tất cả học kì". Với import thủ công, web chấp nhận bảng điểm đã lưu (.html) hoặc bản copy-paste của bảng điểm.
- AC chung cho mọi màn hình: Mỗi màn hình có đủ trạng thái rỗng, đang tải, lỗi và dấu thời gian cập nhật theo `design.md` §5.11.

**US-14 Onboarding lần đầu (P0)**
- AC1: Hiển thị trình tự 4 bước đánh số rõ ràng: (1) Cài tiện ích → (2) Đăng nhập hệ thống CTU → (3) Đồng bộ dữ liệu → (4) Xem GPA và kế hoạch học tập.
- AC2: Tự phát hiện trạng thái đã cài tiện ích (`PING`) để đánh dấu xong bước 1.
- AC3: Có lối đi phụ rõ ràng "Không cài được tiện ích? Nhập file JSON" cho người dùng không cài extension.

**US-15 Popup extension (P0)**
- AC1: Hiển thị trạng thái đăng nhập CTU hiện tại (đã đăng nhập / chưa đăng nhập) và thời điểm đồng bộ gần nhất.
- AC2: Có nút chính "Mở CTU Planner" (mở hoặc chuyển sang tab web app) và nút phụ "Đồng bộ ngay".
- AC3: Hiển thị liên kết chính sách quyền riêng tư và tuyên bố không chính thức; dùng chung tokens giao diện (`packages/ui-tokens`).

## P1

**US-1 GPA & mô phỏng "what-if"**
- AC1: Hiển thị GPA học kỳ, GPA tích lũy (thang 4), tổng TC tích lũy. Công thức: Σ(điểm thang 4 × TC) / Σ TC theo `grading.config`.
- AC2: Học phần đang học (chưa có điểm) cho phép gán điểm dự kiến (điểm số hoặc chữ); GPA cập nhật tức thì, hiển thị chênh lệch so với hiện tại.
- AC3: Với học kỳ đã chốt, so sánh số tự tính với số của trường; lệch > 0.01 thì cảnh báo và nêu nguyên nhân khả dĩ (học phần điều kiện, cải thiện điểm…).
- AC4: Quy tắc tính đọc từ config và đã khớp 100% dữ liệu thật: ĐTB học kỳ tính cả học phần `(*)`; ĐTB tích lũy loại học phần `(*)` (GDQP, tiếng Anh) nhưng vẫn cộng tín chỉ tích lũy; làm tròn half-up 2 chữ số. Học lại/cải thiện/F chờ xác minh.
- AC5: Có thể hoàn tác mọi giả định ("Đặt lại").

**US-2 Tiến trình tín chỉ tốt nghiệp**
- AC1: Thanh tiến trình tổng: TC tích lũy / TC yêu cầu của chương trình; chia theo nhóm học phần khi có khung CTĐT.
- AC2: Khi chưa có khung CTĐT (chỉ có KHHT), hiển thị tiến trình theo KHHT và ghi rõ "Chưa có tổng TC tốt nghiệp"; cho phép nhập tay tổng TC yêu cầu hoặc import CTĐT.
- AC3: Danh sách học phần còn thiếu, đã đạt, đang học, đã rớt.
- AC4: Học phần điều kiện (GDQP, chứng chỉ ngoại ngữ…) hiển thị riêng với trạng thái đạt/chưa.

**US-3 Điểm mục tiêu**
- AC1: Người dùng chọn mục tiêu xếp loại (Khá/Giỏi/Xuất sắc – ngưỡng từ config) hoặc nhập GPA mong muốn.
- AC2: Tính GPA trung bình cần đạt cho số TC còn lại; báo "không khả thi" nếu vượt 4.0, kèm GPA tối đa có thể đạt.
- AC3: Gợi ý phân bổ điểm theo từng học phần còn lại (đều, hoặc nhập trọng tâm học phần ưu tiên).

**US-4 Điểm thành phần**
- AC1: Mỗi học phần cho phép khai báo các thành phần (chuyên cần, giữa kỳ, cuối kỳ…) với trọng số tổng 100%; lưu theo học phần.
- AC2: Nhập điểm đã có → tính điểm cuối kỳ tối thiểu để đạt: qua môn (≥ ngưỡng config), hoặc một điểm chữ mong muốn.
- AC3: Báo "không thể đạt" nếu yêu cầu > 10; cho biết điểm tổng tối đa khả dĩ.
- AC4: Có preset trọng số thường gặp (ví dụ 30/70, 20/20/60) nhưng luôn sửa được; kết quả liên thông với what-if của US-1.

## P2

**US-5 Gợi ý lộ trình học kỳ**
- AC1: Nguồn kế hoạch theo thứ tự ưu tiên: KHHT từ hệ thống → file kế hoạch cố vấn import (.xlsx/.csv, có mẫu chuẩn) → tự sinh từ CTĐT + tiên quyết.
- AC2: Đề xuất danh sách học phần cho học kỳ tới = học phần KHHT của kỳ đó + học phần nợ/rớt + học phần còn thiếu; loại học phần chưa đủ điều kiện (US-6).
- AC3: Hiển thị tổng TC so với giới hạn tối thiểu/tối đa từ config (mặc định nạp từ quy chế CTU; sửa được); cảnh báo vượt/thiếu.
- AC4: Giải thích lý do từng gợi ý ("có trong KHHT", "học lại vì F", "tiên quyết của CT…").
- AC5: Import PDF là *best-effort*; không đảm bảo, luôn cho người dùng chỉnh lại.

**US-6 Kiểm tra tiên quyết / song hành**
- AC1: Với mỗi học phần chọn đăng ký, báo trạng thái: đủ điều kiện / thiếu tiên quyết (nêu mã) / song hành chưa chọn.
- AC2: Nguồn quan hệ tiên quyết: CTĐT lấy từ hệ thống nếu có, hoặc import; nếu không có dữ liệu thì hiển thị "Không rõ" thay vì "đủ điều kiện".
- AC3: Phân biệt "đã đạt" với "đang học" (tiên quyết đang học chỉ hợp lệ nếu quy chế cho phép – config).

**US-7 Thời khóa biểu khi chọn học phần**
- AC1: Lưới tuần (Thứ 2–CN × tiết 1–13) hiển thị các nhóm học phần đang chọn; chọn nhóm khác thì cập nhật ngay.
- AC2: Phát hiện trùng lịch **có xét tuần học** (hai nhóm cùng tiết nhưng khác tuần thì không trùng) và tô màu cảnh báo.
- AC3: Với mỗi học phần chưa chọn nhóm, liệt kê các nhóm khả dụng (khi có dữ liệu nhóm mở) kèm số xung đột.
- AC4: Bộ lọc/tối ưu: ít ngày đến trường, tránh tiết sáng sớm/tối, ngày nghỉ cố định, gom địa điểm (khu), tránh trùng thời gian di chuyển.
- AC5: Tự động đề xuất các phương án không xung đột, xếp theo điểm ưu tiên của người dùng.
- AC6: Chuỗi tiết `123----------` và 19 ô tuần được parse chính xác (test bằng fixture).

**US-8 Nhiều phương án TKB**
- AC1: Lưu nhiều phương án đặt tên; nhân bản, đổi tên, xóa.
- AC2: So sánh cạnh nhau: tổng TC, số ngày đến trường, tiết sáng/tối, số xung đột, khu di chuyển.
- AC3: Đánh dấu một phương án là "đang dùng" (so khớp với đăng ký thực tế nếu có).

## P3
**US-9 Biểu đồ:** GPA theo học kỳ, phân bố điểm chữ, TC theo nhóm/học kỳ; tất cả xuất được thành ảnh.
**US-10 Dự báo tốt nghiệp:** tốc độ TC/học kỳ (trung bình, hoặc theo KHHT) → học kỳ dự kiến tốt nghiệp; nêu giả định; kịch bản "nếu học vượt/hè".
**US-11 Nhắc lịch & .ics:** xuất TKB (lặp theo tuần học thật) và lịch thi ra .ics (Google Calendar/Outlook); mốc đăng ký học phần, học phí được nhập tay hoặc lấy từ hệ thống khi có nguồn; nhắc qua thông báo trình duyệt (tùy chọn).
**US-12 Xuất báo cáo:** PDF (tóm tắt GPA, tiến trình, TKB); không chứa thông tin nhạy cảm trừ khi người dùng chọn.
**US-13 Rèn luyện (tùy chọn):** hiển thị điểm rèn luyện theo học kỳ (có sẵn ở dòng tổng kết điểm) và gợi ý tiêu chí còn có thể cộng.

**US-16 Landing page & chính sách riêng tư**
- AC1: Landing page ngắn giới thiệu sản phẩm (hành động chính: cài tiện ích cho Chrome; phụ: mở ứng dụng web), hiển thị giao diện thật của app trong `app-frame` với dữ liệu mẫu ẩn danh.
- AC2: Xây dựng theo `design.md` §6 (`design-taste-frontend`), đạt `GATE: PASS` trước khi phát hành.
- AC3: Trang chính sách quyền riêng tư công khai, dùng chung hệ chữ/màu, nêu rõ mô hình local-first, không lưu mật khẩu, chỉ đọc.

**US-17 Ảnh chia sẻ thời khóa biểu**
- AC1: Hỗ trợ hai khổ ảnh cố định: `1080 × 1350` (4:5) và `1080 × 1920` (story), xuất định dạng `.png`.
- AC2: Mặc định **ẩn** họ tên và MSSV; có công tắc để người dùng tự bật nếu muốn.
- AC3: Cho phép chọn chế độ Sáng hoặc Tối riêng cho ảnh xuất ra.

**US-18 Đa ngôn ngữ (Tiếng Việt & Tiếng Anh)**
- AC1: Mọi chuỗi giao diện được tách vào file locale ngay từ P0 (kiến trúc i18n từ đầu); tiếng Việt (`vi`) là bản chuẩn mặc định.
- AC2: Bản dịch tiếng Anh (`en`) bổ sung sau khi hoàn tất P1; đổi ngôn ngữ ngay trong giao diện không cần tải lại trang.
- AC3: Định dạng ngày/giờ theo locale, nhưng điểm số và GPA luôn giữ dấu chấm thập phân (`3.38`, `7.6`) cho nhất quán với bảng điểm.

## Yêu cầu phi chức năng
- Hiệu năng: tính GPA/TKB < 100 ms với 200 học phần; đồng bộ đầy đủ < 30 s với mạng bình thường.
- Quyền extension tối thiểu: `host_permissions` chỉ các domain CTU cần thiết; `externally_connectable` chỉ domain web của dự án; không dùng `<all_urls>`.
- Giao diện & chủ đề: tuân thủ `design.md`; sáng mặc định, tối theo hệ thống (`prefers-color-scheme`) kèm công tắc thủ công; responsive tại các mốc `390`, `768`, `1024`, `1440` (desktop trước cho TKB/lộ trình, điện thoại đầy đủ cho GPA, tiến trình, TKB đã chốt).
- Đa ngôn ngữ (i18n): kiến trúc tách chuỗi từ P0, bản Việt chuẩn, bản Anh bổ sung sau P1.
- Nhận diện & tuyên bố: không dùng tên/logo CTU làm thương hiệu sản phẩm; hiển thị tuyên bố "Không phải sản phẩm chính thức của Trường Đại học Cần Thơ" ở landing page, footer ứng dụng web, popup extension và mô tả trên cửa hàng tiện ích.
- Khả năng truy cập: đạt chuẩn `design.md` §8 (contrast ≥ 4.5:1, dùng được bằng bàn phím, không dùng màu làm tín hiệu duy nhất, tôn trọng `prefers-reduced-motion`).
- Khả năng bảo trì: mỗi adapter có fixture + test; khi parse lỗi, extension báo "CTU có thể đã đổi giao diện" kèm phiên bản adapter.
- Quyền riêng tư: không telemetry mặc định; nếu thêm phải opt-in.

---

## Cập nhật sau phát hành & Redesign v2 (21/12/2026)

- **Phiên bản extension:** `Sổ Điểm Sync v0.2.2` (đã live trên Microsoft Edge Add-ons với CRX ID `meinpepnfmcmbhcccaghhgkningbpacb`). Đã sửa lỗi parse điểm âm (`-1`) đối với học phần miễn (`M`) hoặc chưa có điểm.
- **Thay đổi Web App (`/app/`):**
  - Bổ sung **Command Palette (`⌘K` / `Ctrl+K`)** tìm kiếm học phần và thao tác nhanh.
  - Bổ sung **Slide tổng kết học kỳ (`SemesterSlideDeckModal`)** 5 slide, hỗ trợ phím mũi tên và xuất PNG.
  - Thêm **Mobile Bottom Navigation** (`< 768px`) và **Mobile Compact Course Cards** cho `GradesView` / `RoadmapView`.
  - Thêm đường ngưỡng tham chiếu `3.20` (Giỏi) và `3.60` (Xuất sắc) trên biểu đồ GPA ở `OverviewView`.
  - Nâng cấp `RemindersView` (badge đếm ngược, bộ lọc danh mục, nhập lịch thi đồng bộ) và `DataPrivacyView` (4 ô thống kê IndexedDB, công tắc Reduced Motion).
  - Bỏ hoàn toàn particle, `SpotlightCard`, `BorderBeam`, emoji và từ `"AI"` trong UI (`"Xếp lịch tự động"`, `"Cân bằng tải tín chỉ"`).
  - Hỗ trợ song ngữ `VI | EN` đầy đủ hơn trong `apps/web/src/i18n.ts`.
- **Thay đổi Landing Folio (`/`) & Privacy (`/privacy`):**
  - Dựng lại theo hệ tokens 3 lớp (`packages/ui-tokens/tokens.css`), tích hợp Lenis smooth scroll, công tắc sáng/tối đồng bộ với `/app/`.
  - Thêm mục đối chiếu **Duarte Sparkline** (*5 tab rời rạc vs 1 cửa sổ CTU Planner*).
  - Gắn `og:image` trỏ tới `/assets/og-image.png` (`1200×630`).
- **Trạng thái Git:** Toàn bộ thay đổi Redesign v2 đang ở working tree (chưa commit/push); bản ổn định `v0.2.2` được lưu tại nhánh `backup/v0.2.2-stable` và tag `v0.2.2-stable`.
