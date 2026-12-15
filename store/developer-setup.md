# Hướng dẫn đăng ký tài khoản & Nộp tiện ích Sổ Điểm Sync

> Thứ tự phát hành đã chốt: **Microsoft Edge Add-ons (Unlisted trước)** → kiểm thử thực tế với domain thật → **Chrome Web Store**.

---

## Phần A — Nộp lên Microsoft Edge Add-ons (Miễn phí, làm trước)

### 1. Đăng ký Microsoft Partner Center
1. Truy cập https://partner.microsoft.com/en-us/dashboard/microsoftedge/public/login
2. Đăng nhập bằng tài khoản Microsoft cá nhân (Outlook/Hotmail).
3. Đăng ký chương trình **Microsoft Edge** (hoàn toàn **miễn phí**, không cần thẻ tín dụng).
4. Hoàn tất xác minh email và điền thông tin nhà phát triển cá nhân (Display name, email liên hệ `thienb2505072@student.ctu.edu.vn`).

### 2. Tạo tiện ích mới & Upload bản prod
1. Trong Partner Center → chọn **Create new extension**.
2. Upload file `store/so-diem-sync-prod.zip` (đã tạo bằng lệnh `pnpm package:extension`).
3. **Quan trọng — Lấy Extension ID ngay sau khi upload:**
   - Sau khi Partner Center giải nén gói `.zip`, mở trang **Overview** hoặc **Extension identity** để copy **Extension ID** (32 ký tự chữ thường) và lưu lại **Public Key** (nếu cần cố định ID khi test).
4. Điền các mục bắt buộc:
   - **Properties:**
     - Category: `Productivity`
     - Privacy policy URL: `https://ctu-planner.pages.dev/privacy`
     - Support contact email: thay `thienb2505072@student.ctu.edu.vn` bằng email thật của bạn.
   - **Store listings** (tạo cả 2 ngôn ngữ `Vietnamese` và `English`):
     - Copy nội dung từ `store/listing.vi.md` và `store/listing.en.md`.
     - Upload icon `300x300` từ `apps/extension/icons/icon-300.png`.
     - Upload ảnh chụp `1280x800` từ `store/screenshots/01-popup-extension.png` đến `05-timetable.png`.
     - Upload ảnh promo nhỏ `440x280` từ `store/screenshots/promo-small-440x280.png`.
   - **Availability:**
     - Chọn chế độ **Hidden / Unlisted** (chỉ người có link trực tiếp mới cài được) cho đợt phát hành đầu tiên để bạn và nhóm bạn test thực tế an toàn.
   - **Notes for certification:**
     - Copy toàn bộ nội dung từ `store/reviewer-notes.md` (nhớ thay `thienb2505072@student.ctu.edu.vn`).
5. Bấm **Publish**.
   - Thời gian duyệt dự kiến trên Edge Add-ons: thường **2–5 ngày làm việc**.

---

## Phần B — Kết nối Extension ID thật vào Cloudflare Pages

Ngay khi bạn có **Edge Extension ID** (và sau này thêm **Chrome Extension ID**):
1. Vào **Cloudflare Pages** → Project `ctu-planner` → **Settings** → **Environment variables**.
2. Cập nhật `VITE_EXTENSION_IDS`:
   - Giai đoạn 1 (chỉ Edge): `<EDGE_EXTENSION_ID>`
   - Giai đoạn 2 (Edge + Chrome): `<EDGE_EXTENSION_ID>,<CHROME_EXTENSION_ID>`
3. Bấm **Retry deployment** để web production tự động `PING` và nhận diện tiện ích mà người dùng không cần dán tay.

---

## Phần C — Nộp lên Chrome Web Store (Làm sau khi Edge duyệt & test ổn)

### 1. Đăng ký Chrome Web Store Developer Dashboard
1. Truy cập https://chrome.google.com/webstore/devconsole
2. Đăng nhập tài khoản Google của bạn.
3. Đóng phí đăng ký nhà phát triển một lần **5 USD** (thẻ Visa/Mastercard/MoMo Visa).
4. Xác minh email liên hệ trong tab **Account** (điền email thật thay `thienb2505072@student.ctu.edu.vn`).

### 2. Tạo item mới & điền thông tin
1. Bấm **New Item** → Upload `store/so-diem-sync-prod.zip`.
2. **Store listing:**
   - Dán mô tả từ `store/listing.vi.md` (ngôn ngữ mặc định `Vietnamese`) và thêm bản `English` từ `store/listing.en.md`.
   - Upload icon `128x128` (`apps/extension/icons/icon-128.png`), ảnh `1280x800` (`store/screenshots/01..05*.png`) và ảnh promo nhỏ `440x280` (`store/screenshots/promo-small-440x280.png`).
3. **Privacy practices:**
   - Copy đầy đủ Single Purpose, giải trình từng quyền và khai báo Data Usage từ `store/permissions.md`.
   - Privacy Policy URL: `https://ctu-planner.pages.dev/privacy`.
   - Ghi chú reviewer: copy từ `store/reviewer-notes.md`.
4. **Distribution:**
   - Chọn **Unlisted** cho đợt kiểm thử đầu (hoặc **Public** khi đã sẵn sàng mở rộng).
5. Bấm **Submit for review**.
   - Sau khi upload xong, copy **Chrome Extension ID** (32 ký tự ở URL trang item) và ghép thêm vào `VITE_EXTENSION_IDS` trên Cloudflare Pages (phân tách bằng dấu phẩy).
   - Thời gian duyệt dự kiến trên Chrome Web Store: thường **1–4 ngày làm việc** (có thể tới 7 ngày nếu lần đầu xem xét `host_permissions`).

---

## Phần D — Checklist trước khi bấm Submit

- [ ] Đã thay mọi chuỗi `thienb2505072@student.ctu.edu.vn` bằng email thật của bạn (trong `apps/landing/privacy.html`, `store/listing.*.md`, `store/reviewer-notes.md`).
- [ ] Đã deploy Cloudflare Pages và kiểm tra mở thành công cả 3 URL: `/`, `/privacy`, `/app/`.
- [ ] Nếu domain Cloudflare Pages khác `https://ctu-planner.pages.dev`, đã chạy lại `$env:PROD_ORIGIN='...'; pnpm package:extension`.
- [ ] Đã test cài bản `apps/extension/dist` (prod build) bằng **Load unpacked** trên Edge và xác nhận kết nối đồng bộ thành công với domain thật.
- [ ] Không có dữ liệu cá nhân thật của sinh viên trong ảnh chụp hoặc file `.zip`.
