# Tasks

Thứ tự thực hiện; `[P]` = có thể làm song song. Mỗi task kèm điều kiện hoàn thành (DoD).

## Giai đoạn 0 – Khởi tạo & chốt dữ liệu
- [x] T0.1 Tạo monorepo (pnpm, TS strict, lint, vitest). DoD: `pnpm test` chạy được.
- [x] T0.2 Script ẩn danh HTML mẫu → `fixtures/` (thay tên, MSSV, SĐT, địa chỉ, email). DoD: grep không còn dữ liệu thật; `.gitignore` chặn `Downloads/daihoichidoan`.
- [ ] T0.3 Thu thập mẫu còn thiếu (xem `research/sample-analysis.md` §4) và Network tab trang `dkmhfe`. DoD: Open items 1, 3, 5 có câu trả lời.
- [ ] T0.4 Xác minh quy chế với văn bản CTU, cập nhật `regulations.v1.json` (`verified:true`). DoD: bảng điểm, xếp loại, giới hạn TC đều có nguồn trích dẫn.

## Giai đoạn 1 – Nền (P0)
- [x] T1.0 `packages/ui-tokens`: định nghĩa CSS variables sáng/tối, font `@fontsource/be-vietnam-pro` + `@fontsource/jetbrains-mono`, bảng 8 màu học phần + hàm hash mã HP, kèm trang xem thử token theo `design.md` §2. DoD: bật/tắt sáng tối mượt, đo contrast chữ và accent đạt ≥ 4.5:1.
- [x] T1.1 `packages/schema`: type + zod cho `SyncBundle`. DoD: validate được bundle mẫu, từ chối bundle sai.
- [x] T1.2 [P] Adapter `profile` + test fixture. DoD: không trả về trường nhạy cảm.
- [x] T1.3 [P] Adapter `plan` (KHHT) + test: 27 học phần, tổng 70 TC, `(*)` → `isCondition`.
- [x] T1.4 [P] Adapter `grades` + test: HK Hè 2025-2026 (6 học phần có điểm + hàng tổng kết), HK1 2026-2027 (học phần chưa có điểm). Hỗ trợ POST `%`.
- [x] T1.4b Adapter `transcript` (bảng điểm cá nhân, POST `rdoInTatCa`) + test bằng fixture ẩn danh dựng theo ảnh mẫu D5050A0: parse khối học kỳ (`Học Kỳ N - Năm Học YY-YY (lớp)`), cột Thi/L2/T.Hợp/Q-Đổi/*, ô điểm trống, học phần 0 TC. DoD: HK1 26-27 ra 3 học phần có điểm (CT053H 7.6 B, CT173H 5.5 C, CT177H 8.5 B+) và 4 chưa có điểm. Luồng: GET form → POST in tất cả (xem `sample-analysis.md` §3c). Parser gom theo tiêu đề học kỳ vì header trang lặp lại giữa các học kỳ; không dùng cột `*` để suy "thuộc CTĐT" ở học kỳ chưa chốt. DoD bổ sung: phát hiện phản hồi rỗng (< 1 KB / thiếu `Mẫu In D5050A0`) và báo lỗi rõ ràng; fixture đa học kỳ có header lặp.
- [x] T1.4c Test hồi quy GPA bằng bản in thật (fixture ẩn danh, 3 học kỳ): ĐTB học kỳ = 3.53 / 2.96 / 3.81; ĐTB tích lũy = 0.00 / 2.96 / 3.38; TC tích lũy = 15 / 27 / 43; rèn luyện 85 / 82 / 96. Ca biên: 3.375 → 3.38 (half-up, tránh lỗi số thực), không còn học phần hợp lệ → 0.00. Adapter phải đọc được cả header rút gọn ở giữa bản in. Thêm adapter/payload cho học kỳ chưa chốt (`rdoInMotSo` hoặc trang "Xem điểm học kỳ").
- [x] T1.5 Adapter `registration` (theo kết quả T0.3) + parser tiết/tuần. DoD: `123----------` → periods [1,2,3]; 19 ô tuần → weeks.
- [x] T1.6 Extension shell: popup, service worker, `linkedom` parser, `onMessageExternal` + allowlist origin, màn hình xác nhận dữ liệu. DoD: PING/SYNC sẵn sàng giữa web dev và extension.
- [x] T1.7 Phát hiện chưa đăng nhập + mở tab đăng nhập + thử lại. DoD: xử lý đầy đủ hai trạng thái.
- [x] T1.8 Web shell: IndexedDB, màn hình đồng ý/đồng bộ/xóa dữ liệu, import/export JSON, trạng thái "cập nhật lần cuối". DoD: US-0 AC1–AC10.
- [x] T1.9 [P] Popup extension UI (US-15, `design.md` §5.10): trạng thái đăng nhập CTU, lần đồng bộ cuối, nút mở web & đồng bộ ngay, dùng chung `packages/ui-tokens`.
- [x] T1.10 [P] Onboarding lần đầu (US-14, `design.md` §5.9): 4 bước đánh số 1–4, tự phát hiện extension, lối đi phụ nhập JSON.
- [x] T1.11 [P] Khung trạng thái dùng chung (`design.md` §5.11): component rỗng, đang tải (tĩnh, không shimmer), lỗi có hướng dẫn khắc phục, nhãn `Ước tính`.
- [x] T1.12 [P] Khung i18n (`i18next` + `react-i18next`) với file locale chuẩn `vi` và `en` (US-18).

## Giai đoạn 2 – Tính toán cốt lõi (P1)
- [x] T2.1 `domain/gpa.ts` + test: HK Hè 2025-2026 = 3.81; học kỳ chưa chốt = tạm tính. DoD: lệch với `official` được cảnh báo.
- [x] T2.2 UI GPA + what-if (US-1).
- [x] T2.3 `domain/progress.ts` + UI thanh tiến trình (US-2) ở chế độ KHHT; thêm chế độ CTĐT khi có dữ liệu.
- [x] T2.4 `domain/target.ts` + UI (US-3).
- [x] T2.5 `domain/components.ts` + UI (US-4).

## Giai đoạn 3 – Lập kế hoạch (P2)
- [x] T3.1 Import `curriculum` JSON (tiên quyết, nhóm, tổng TC).
- [x] T3.2 `domain/prereq.ts` + UI cảnh báo (US-6).
- [x] T3.3 Import kế hoạch cố vấn (.xlsx/.csv + mẫu chuẩn) (US-5 AC1).
- [x] T3.4 `domain/roadmap.ts` + UI lộ trình (US-5).
- [ ] T3.5 Adapter `openSections` (phụ thuộc mẫu thật từ CTU).
- [x] T3.6 `domain/timetable.ts`: lưới, xung đột có xét tuần, chấm điểm, tìm phương án. DoD: unit test có ca "cùng tiết khác tuần".
- [x] T3.7 UI TKB tương tác khi chọn nhóm (US-7) và quản lý nhiều phương án + so sánh (US-8), tuân thủ `design.md` §5.5: dải 13 ô tiết cho từng nhóm, trùng lịch có viền đỏ + gạch chéo + văn bản (không chỉ dựa vào màu), điều hướng bàn phím bằng phím mũi tên và bản danh sách cho trình đọc màn hình/mobile.

## Giai đoạn 4 – Hoàn thiện (P3)
- [x] T4.1 Biểu đồ (US-9).
- [x] T4.2 Dự báo tốt nghiệp (US-10).
- [x] T4.3 Xuất .ics (US-11) – cần ngày bắt đầu học kỳ; nhắc lịch.
- [x] T4.4 Xuất báo cáo PDF qua print CSS (US-12).
- [x] T4.5 Rèn luyện (US-13, tùy chọn).
- [x] T4.7 Ảnh chia sẻ TKB (US-17, `design.md` §5.12): khổ 1080×1350 và 1080×1920, mặc định ẩn họ tên/MSSV, chọn sáng/tối, xuất PNG bằng `html-to-image`.
- [x] T4.8 `apps/landing`: landing page + trang chính sách riêng tư theo `design.md` §6.
- [x] T4.9 Bản dịch tiếng Anh `en` và công tắc đổi ngôn ngữ (US-18 AC2–AC3).

## Cổng chất lượng trước phát hành
- [ ] Không còn dữ liệu cá nhân thật trong repo.
- [ ] Extension chỉ xin quyền tối thiểu; không có thao tác ghi lên CTU (rà soát toàn bộ `fetch`).
- [ ] Mọi số liệu suy ra hiển thị nhãn "ước tính" và giả định.
- [ ] Đạt toàn bộ checklist QA thiết kế (`design.md` §9) trên tất cả màn hình và vượt qua kiểm tra template (`design.md` §7).
- [ ] Kiểm thử thủ công trên Chrome, Edge, Cốc Cốc, Brave.
