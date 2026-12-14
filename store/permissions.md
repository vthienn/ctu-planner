# Giải trình Quyền & Sử dụng Dữ liệu (Chrome Web Store & Microsoft Edge Add-ons)

Dùng trực tiếp các câu trả lời dưới đây khi điền tab **Privacy practices** (Chrome Web Store) và **Properties / Certification Notes** (Microsoft Edge Partner Center).

---

## 1. Single Purpose Description (Mục đích duy nhất)

**English (nên dán vào form):**
> Sổ Điểm Sync has a single purpose: to read a student's own academic transcript, study plan, and current course enrollments from their authenticated Can Tho University portal session (read-only) and transfer that normalized JSON snapshot locally to the companion web app for GPA calculation, credit progress tracking, and timetable planning.

**Tiếng Việt (tham khảo):**
> Sổ Điểm Sync có một mục đích duy nhất: đọc bảng điểm, kế hoạch học tập và danh sách học phần của chính sinh viên từ phiên đăng nhập sẵn có trên cổng đào tạo Đại học Cần Thơ (chế độ chỉ đọc) và chuyển bản JSON chuẩn hóa cục bộ sang ứng dụng web đi kèm để tính GPA, theo dõi tín chỉ và xếp thời khóa biểu.

---

## 2. Permission Justifications (Giải trình từng quyền trong manifest.json)

### `storage`
> Used exclusively to store two local keys in `chrome.storage.local` (`lastSyncAt` timestamp and the most recent normalized `lastBundle` JSON snapshot) so the popup can display the last sync time and let the user download a local JSON backup without re-fetching from the portal. No data is synced via `chrome.storage.sync` or sent to external servers.

### Host permission: `https://dkmh.ctu.edu.vn/*`
> Required solely to perform read-only `fetch(..., { credentials: 'include' })` requests against the student's existing authenticated session on the Can Tho University academic portal (`hindex.php`, `sindex.php?mID=S101`, `qldiem/codes/index.php?mID=101`, `qldiem/codes/HamInBangDiemSinhVien.php`, and `qldiem/codes/index.php?mID=201`) when the user explicitly clicks Sync. No content scripts are injected, and no write/mutation endpoints are ever called.

### `externally_connectable` (`https://ctu-planner.pages.dev/*`)
> Required so the companion web app hosted at `https://ctu-planner.pages.dev` can send `PING`, `SYNC`, and `OPEN_CTU_LOGIN` messages directly to the extension via `chrome.runtime.sendMessage`. The background service worker strictly validates `sender.origin` against an allowlist containing only the production origin.

### Are you using remote code?
> **No.** All extension JavaScript (`background.js`, `popup.js`) and CSS (`tokens.css`) are bundled statically inside the extension package at build time. No remote scripts, `eval`, or dynamically loaded code are used.

---

## 3. Data Usage Disclosures (Khai báo thu thập dữ liệu)

Trong mục **What user data do you plan to collect from users now or in the future?**:
- Vì dữ liệu được xử lý **100% cục bộ trên thiết bị người dùng** và **không bao giờ truyền về máy chủ của nhà phát triển**, bạn có thể chọn:
  - **Do you collect or transmit user data?** → Nếu form yêu cầu khai báo mọi dữ liệu đọc từ trang web kể cả xử lý cục bộ, đánh dấu:
    - **Personal communications:** No
    - **Health information:** No
    - **Financial and payment information:** No
    - **Authentication information:** No (không đọc/lưu mật khẩu hay cookie)
    - **Location:** No
    - **Web history:** No
    - **User activity:** No
    - **Website content:** Yes *(chỉ đọc nội dung bảng điểm & kế hoạch học tập trên `dkmh.ctu.edu.vn` theo yêu cầu người dùng và chỉ lưu cục bộ trên trình duyệt của người dùng)*
    - **Personally identifiable information:** Yes *(chỉ đọc MSSV và họ tên từ trang học vụ để hiển thị cục bộ cho chính người dùng; không thu thập ngày sinh, địa chỉ, SĐT; không gửi ra ngoài thiết bị)*
- **Bắt buộc tích cả 3 cam kết Limited Use (Chrome Web Store):**
  1. I do not sell or transfer user data to third parties, outside of the approved use cases.
  2. I do not use or transfer user data for purposes that are unrelated to the item's single purpose.
  3. I do not use or transfer user data to determine creditworthiness or for lending purposes.

## 4. Privacy Policy URL
`https://ctu-planner.pages.dev/privacy`
