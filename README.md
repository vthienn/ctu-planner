# CTU Planner (Tên tạm)

> **Tuyên bố:** Dự án độc lập phục vụ sinh viên, **không phải sản phẩm chính thức của Trường Đại học Cần Thơ**.

Bộ công cụ local-first gồm **tiện ích trình duyệt Chromium (Manifest V3)** chỉ đọc dữ liệu từ hệ thống quản lý đào tạo CTU và **ứng dụng web** giúp sinh viên theo dõi GPA, mô phỏng điểm (what-if), kiểm tra tín chỉ tốt nghiệp, lập lộ trình học kỳ và xếp thời khóa biểu không trùng lịch.

## Cấu trúc monorepo

```text
packages/
  schema/       # TypeScript types + Zod validation cho SyncBundle v1.0
  regulations/  # Quy chế điểm CTU (config-driven, đã kiểm chứng khớp bảng điểm D5050A0)
  ui-tokens/    # CSS variables sáng/tối (Graphite + Xanh sổ điểm) + 8 màu học phần + đo WCAG AA
  domain/       # Logic thuần: GPA, what-if, mục tiêu, thành phần, tiến trình, tiên quyết, lộ trình, TKB, dự báo, .ics
  adapters/     # Parser HTML thuần (linkedom) kèm contract test trên 7 fixture ẩn danh
apps/
  extension/    # Chromium MV3 extension (Chrome, Edge, Brave, Cốc Cốc) — build ra apps/extension/dist
  web/          # React + Vite + Tailwind + Dexie (IndexedDB) + i18next (VI/EN) + Recharts
  landing/      # Trang giới thiệu tĩnh + chính sách quyền riêng tư (privacy.html)
fixtures/       # 7 file HTML mẫu đã ẩn danh hoàn toàn (0 dữ liệu cá nhân thật)
specs/          # Bộ đặc tả: constitution, spec, data-model, plan, design, tasks, research
```

## Chạy cục bộ

```bash
# Cài đặt phụ thuộc
pnpm install

# Chạy toàn bộ unit test & contract test (29 tests)
pnpm test

# Build toàn bộ packages, web app và extension MV3
pnpm build

# Chạy web app ở chế độ phát triển (http://localhost:5173)
pnpm dev:web
```

## Nạp tiện ích (Extension) vào trình duyệt Chromium

1. Chạy `pnpm --filter @ctu-planner/extension build`.
2. Mở `chrome://extensions` (hoặc `edge://extensions`), bật **Developer mode**.
3. Chọn **Load unpacked** và trỏ vào thư mục `apps/extension/dist`.
4. Sao chép **Extension ID** (32 ký tự) và dán vào mục **Dữ liệu & quyền riêng tư** trên web app để bật đồng bộ một chạm.
5. Nếu không cài tiện ích, bạn vẫn có thể nhập trực tiếp file **JSON** hoặc file **HTML bảng điểm D5050A0** ngay trên web app, hoặc bấm **Dùng dữ liệu mẫu ẩn danh (KTPM K51)** để trải nghiệm ngay.
