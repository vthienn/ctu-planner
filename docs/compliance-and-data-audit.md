# Báo cáo Kiểm toán Dữ liệu, API & Đánh giá Pháp lý — CTU Planner & Sổ Điểm Sync

> **Phiên bản đối chiếu:** Web App (`https://ctu-planner.pages.dev`) & Extension **Sổ Điểm Sync v0.2.1** (Manifest V3)  
> **Ngày lập:** 16/12/2026  
> **Lưu ý:** Tài liệu này tổng hợp đầy đủ 100% thông số kỹ thuật thực tế trong mã nguồn để phục vụ rà soát tuân thủ pháp luật, quy định nội bộ nhà trường và nộp duyệt Store. Phần nhận định pháp lý mang tính tham khảo kỹ thuật — khi cần xác nhận chính thức, nên gửi kèm tài liệu này cho bộ phận pháp chế hoặc Trung tâm Quản trị Hệ thống của Trường.

---

## 1. Tổng quan Kiến trúc & Dòng chảy Dữ liệu

```
[Trình duyệt của sinh viên — đã tự đăng nhập CTU]
        │
        │  (1) Sinh viên tự bấm "Đồng bộ dữ liệu" + xác nhận ConsentModal
        ▼
[Extension: Sổ Điểm Sync (MV3 — chạy 100% cục bộ trên máy sinh viên)]
        │  - Chỉ đọc (Read-Only) dữ liệu của CHÍNH phiên đăng nhập đó
        │  - Không lưu mật khẩu, không lưu cookie/token ra ổ cứng
        │  - Gửi dữ liệu cục bộ qua chrome.runtime.onMessageExternal
        ▼
[Web App tĩnh trên Cloudflare Pages: https://ctu-planner.pages.dev/app/]
        │  - Không có máy chủ backend, không có database trung tâm
        │  - Lưu cục bộ duy nhất trong IndexedDB trên trình duyệt sinh viên
        │  - Không analytics, không tracking, không quảng cáo
        ▼
[Thiết bị của sinh viên — có nút "Xóa toàn bộ dữ liệu" 1 bấm]
```

**Cam kết kiến trúc cốt lõi (đã kiểm chứng trên mã nguồn):**
- **Zero Backend:** Tác giả/nhà phát triển **không sở hữu bất kỳ máy chủ lưu dữ liệu nào**, không bao giờ nhận, xem, lưu trữ hay trung chuyển dữ liệu sinh viên.
- **Strictly Read-Only:** Extension **không bao giờ** thực hiện hành động ghi/sửa/xóa trên hệ thống CTU (không đăng ký học phần hộ, không rút học phần, không sửa KHHT, không nộp phiếu rèn luyện).
- **Zero Content Scripts:** Không chèn script hay chỉnh sửa giao diện (DOM) của bất kỳ trang web nào thuộc `*.ctu.edu.vn`.
- **User-Initiated Only:** Không chạy nền tự động, không có cron/polling định kỳ; chỉ gửi request đúng lúc sinh viên tự bấm nút **Đồng bộ**.

---

## 2. Danh sách Đầy đủ Quyền Extension (`apps/extension/manifest.json`)

| Loại quyền | Giá trị khai báo | Mục đích sử dụng thực tế |
| :--- | :--- | :--- |
| `permissions` | `["storage"]` | Lưu bản snapshot đồng bộ gần nhất (`chrome.storage.local`) cục bộ trên máy người dùng để xuất file JSON dự phòng. |
| `optional_permissions` | `["cookies"]` | **Không yêu cầu lúc cài.** Chỉ xin khi người dùng tự bấm *"Bật đồng bộ Thời khóa biểu"* trong popup. Dùng để đọc cookie `access_token` trên `dkmhfe.ctu.edu.vn` trong bộ nhớ RAM (chỉ dùng cho header `Authorization: Bearer` khi gọi `dkmhback.ctu.edu.vn`, tuyệt đối không lưu ra ổ cứng hay gửi đi đâu khác). |
| `host_permissions` | `["https://dkmh.ctu.edu.vn/*"]` | Đọc các trang HTML hồ sơ cơ bản, KHHT, bảng điểm cá nhân `D5050A0`, điểm học kỳ hiện tại và lịch thi. |
| `optional_host_permissions` | `["https://dkmhfe.ctu.edu.vn/*", "https://dkmhback.ctu.edu.vn/*"]` | **Không yêu cầu lúc cài.** Chỉ xin khi người dùng bật đồng bộ Thời khóa biểu để đọc lịch học, danh sách nhóm lớp mở và học phí tạm. |
| `externally_connectable` | `["https://ctu-planner.pages.dev/*"]` | Chỉ cho phép đúng 1 origin ứng dụng web đi kèm giao tiếp với extension. |
| `content_scripts` | *(Không có)* | Không can thiệp vào bất kỳ trang web nào. |
| `tabs` / `history` / `webRequest` | *(Không có)* | Không đọc lịch sử duyệt web hay theo dõi tab đang mở. |

---

## 3. Danh sách Đầy đủ Endpoint / API mà Extension Gọi

Tất cả các lời gọi bên dưới đều được đặt giãn cách (`delay 120ms – 180ms` giữa mỗi request) và chỉ chạy khi sinh viên tự bấm **Đồng bộ**.

### Nhóm A: Hệ thống Quản lý Đào tạo (`https://dkmh.ctu.edu.vn`) — Dùng cookie phiên có sẵn (`credentials: 'include'`)

| STT | Method | URL chính xác | Tham số / Body | Bản chất (Read/Write) | Dữ liệu trích xuất |
| :-: | :---: | :--- | :--- | :---: | :--- |
| 1 | `GET` | `https://dkmh.ctu.edu.vn/htql/sinhvien/hindex.php` | *(Không)* | **Chỉ đọc** | MSSV, Họ tên, Lớp, Ngành, Khóa, Khoa/Trường, Tên cố vấn học tập. *(Không đọc CCCD, SĐT, địa chỉ, ngày sinh, mật khẩu)* |
| 2 | `GET` | `https://dkmh.ctu.edu.vn/htql/sinhvien/ctdt/codes/sindex.php?mID=S101` | *(Không)* | **Chỉ đọc** | Danh sách KHHT đã lập: Mã HP, Tên HP, Số TC, Năm học, Học kỳ. |
| 3 | `GET` | `https://dkmh.ctu.edu.vn/htql/sinhvien/qldiem/codes/index.php?mID=101` | *(Không)* | **Chỉ đọc** | Đọc các trường ẩn của form `formInDiem` (`maxNH`, `maxHK`, `fileIn`, `MaSinhVien`, `maHDDT`, `__ncforminfo`) phục vụ bước 4. |
| 4 | `POST` | `https://dkmh.ctu.edu.vn/htql/sinhvien/qldiem/codes/HamInBangDiemSinhVien.php` | `application/x-www-form-urlencoded`: các trường ẩn bước 3 + `IN=tatca&rdoInDiem=rdoInTatCa` | **Chỉ đọc (xuất báo cáo in)** | HTML Bảng điểm cá nhân mẫu `D5050A0`: tên chương trình, danh sách học kỳ đã chốt, mã HP, tên HP, TC, nhóm, điểm thi, điểm tổng hợp, điểm chữ, ĐTB HK, ĐTB tích lũy, TC tích lũy, ĐRL. |
| 5 | `GET` | `https://dkmh.ctu.edu.vn/htql/sinhvien/qldiem/codes/index.php?mID=201` | *(Không)* | **Chỉ đọc** | Điểm học kỳ hiện tại chưa chốt tổng kết. |
| 6 | `GET` | `https://dkmh.ctu.edu.vn/htql/sv/sinhvien/lichthi/xemlichthi` | *(Không)* | **Chỉ đọc** | Bảng lịch thi cá nhân (`table#tb_xemlichthi`): Mã HP, Tên HP, Nhóm, Ngày thi, Giờ thi, Thời lượng, Tiết, Phòng thi. *(Chạy sau cùng, tùy chọn, không ảnh hưởng nếu lỗi).* |

### Nhóm B: Cổng Đăng ký Học phần (`https://dkmhback.ctu.edu.vn`) — **Tùy chọn**, dùng `Authorization: Bearer <access_token>`

| STT | Method | URL chính xác | Tham số / Body | Bản chất (Read/Write) | Dữ liệu trích xuất |
| :-: | :---: | :--- | :--- | :---: | :--- |
| 7 | `POST` | `https://dkmhback.ctu.edu.vn/api/v1/dangkyhocphan/sinhvien/quydinhdangky` | `{}` | **Chỉ đọc** | Năm học/học kỳ đang mở ĐKHP và khung thời gian đợt đăng ký (để phân biệt chế độ *Đang mở ĐKHP* hay *Đã chốt*). |
| 8 | `POST` | `https://dkmhback.ctu.edu.vn/api/v1/dangkyhocphan/hocphandadangky` | `{}` | **Chỉ đọc** | Danh sách môn theo KHHT kỳ hiện tại, nhóm đã đăng ký, và mảng `data_nhom_hp[]` (tất cả nhóm lớp mở kèm sĩ số, sĩ số còn lại, thứ, tiết, phòng, tuần học, giảng viên). |
| 9 | `POST` | `https://dkmhback.ctu.edu.vn/api/v1/dangkyhocphan/initcalendar` | `{"dkmh_tu_dien_hoat_dong_dao_tao_ma":"CQ"}` | **Chỉ đọc** | Lịch học cố định toàn bộ các tuần trong học kỳ (từ tuần 1 trở đi). |
| 10 | `GET` | `https://dkmhback.ctu.edu.vn/api/v1/dangkyhocphan/sinhvien/danhmuchocphan` | `?dkmh_tu_dien_nien_khoa_nam_hoc=...&dkmh_tu_dien_hoc_ky_ma=...&dkmh_tu_dien_hoc_phan_ma=...` | **Chỉ đọc (dự phòng)** | Chỉ gọi dự phòng khi bước 8 không có nhóm mở và đang trong đợt ĐKHP; giới hạn tối đa 12 môn, giãn cách `120ms`/lần. |
| 11 | `POST` | `https://dkmhback.ctu.edu.vn/api/v1/dangkyhocphan/sinhvien/thongtinhocphitam` | `{}` | **Chỉ đọc** | Tóm tắt học phí tạm tính (tổng TC, tổng cộng, phải đóng). |

### Các Endpoint Tuyệt Đối KHÔNG Gọi
- Không gọi bất kỳ API ghi/sửa/xóa nào của CTU (đăng ký lớp, hủy lớp, đổi nhóm, nộp ĐRL, sửa thông tin cá nhân, đăng nhập/đăng xuất hộ).
- Không gọi API lấy dữ liệu của sinh viên khác.

---

## 4. Toàn bộ Kết nối Mạng Ngoài & Dữ liệu Lưu Cục bộ trên Web App

| Thành phần | Nơi lưu / Đích đến | Chi tiết |
| :--- | :--- | :--- |
| Dữ liệu học tập của sinh viên | `IndexedDB` (`ctu-planner-db`) trên trình duyệt máy người dùng | Bảng điểm, KHHT, file PDF cố vấn đã parse (parse 100% cục bộ bằng `pdfjs-dist`), điểm thành phần, giả định What-if, các phương án TKB, mốc nhắc lịch thủ công. |
| Snapshot dự phòng của Extension | `chrome.storage.local` trên máy người dùng | Bản đồng bộ gần nhất phục vụ nút xuất file `.json`. |
| Máy chủ Hosting tĩnh | `https://ctu-planner.pages.dev` (Cloudflare Pages) | Chỉ phát các file tĩnh HTML/CSS/JS/font/icon; **không nhận bất kỳ request POST/PUT dữ liệu sinh viên nào**. |
| Kết nối bên thứ 3 duy nhất | `https://fonts.googleapis.com` & `https://fonts.gstatic.com` | Tải font chữ `Inter` / `Plus Jakarta Sans` / `Be Vietnam Pro`. *(Có thể gỡ bỏ hoàn toàn nếu muốn 0 kết nối ngoài vì `@fontsource` đã được đóng gói cục bộ trong bundle).* |
| Analytics / Tracking / Ads | **Không có (0)** | Đã kiểm toán mã nguồn: 0 Google Analytics, 0 Meta Pixel, 0 Sentry, 0 script theo dõi. |

---

## 5. Phân tích Pháp lý, Quy định Nhà trường & Mức độ Rủi ro

### 5.1. Pháp luật Việt Nam về Bảo vệ Dữ liệu Cá nhân (Nghị định 13/2023/NĐ-CP)
- **Đánh giá: Mức rủi ro RẤT THẤP (tuân thủ tốt).**
- **Lý do:**
  - Ứng dụng không thu thập, không lưu trữ tập trung và không chuyển dữ liệu cá nhân ra khỏi thiết bị của sinh viên. Chủ thể dữ liệu (sinh viên) tự xử lý dữ liệu của chính mình cục bộ trên trình duyệt.
  - Có màn hình **xác nhận đồng ý (`ConsentModal`)** trước lần đồng bộ đầu tiên, có **Chính sách quyền riêng tư song ngữ** (`/privacy`), và có nút **Xóa toàn bộ dữ liệu** ngay lập tức.
- **Lưu ý nhỏ:** Nếu sau này thêm tính năng đồng bộ đám mây (cloud sync), đăng nhập tài khoản riêng, hoặc gắn Google Analytics → khi đó mới phát sinh nghĩa vụ của "Bên kiểm soát/xử lý dữ liệu cá nhân" theo Nghị định 13.

### 5.2. An toàn Thông tin Mạng & Tải Hệ thống Trường (Luật An toàn thông tin mạng / Luật An ninh mạng)
- **Đánh giá: Hợp pháp về mặt truy cập (authorized read-only access), NHƯNG có 2 điểm kỹ thuật cần lưu ý với Trường:**
  1. **Truy cập hợp lệ:** Extension không phá khóa, không vượt xác thực, không đánh cắp tài khoản hay truy cập dữ liệu của người khác — chỉ tự động đọc lại đúng các trang mà chính sinh viên đang có quyền xem bằng phiên đăng nhập của họ.
  2. **Rủi ro tải hệ thống (Load / Rate-limit) vào mùa ĐKHP:** Cổng `dkmhfe.ctu.edu.vn` / `dkmhback.ctu.edu.vn` thường rất nhạy cảm về tải vào tuần đầu đăng ký học phần. Hiện extension chỉ gửi ~4–5 request (nếu không cần fallback `danhmuchocphan`) với delay `120–180ms`, tương đương 1 sinh viên tự bấm mở trang. Tuy nhiên nếu hàng nghìn sinh viên bấm **Đồng bộ** liên tục cùng 1 phút, Trung tâm Quản trị Hệ thống có thể hiểu nhầm là bot/crawler nếu không biết trước công cụ này.
  3. **Cookie `access_token`:** Đọc `access_token` bằng `optional_permissions: ["cookies"]` là hợp lệ trên Edge/Chrome Store nếu minh bạch trong chính sách quyền riêng tư và không gửi token ra máy chủ thứ ba — **cần ghi rõ điều này trong `/privacy` nếu nộp bản `v0.2.1` lên Store**.

### 5.3. Sở hữu Trí tuệ, Tên gọi & Nhãn hiệu ("CTU" / "Trường Đại học Cần Thơ")
- **Đánh giá: Điểm nhạy cảm nhất nếu chia sẻ rộng công khai.**
- **Hiện trạng:**
  - Extension: Đã đặt tên trung lập là **`Sổ Điểm Sync`**, không dùng logo trường, không dùng từ "CTU" trong tên extension, có câu miễn trừ ở popup & store listing → **rất an toàn**.
  - Web App: Đang dùng tên **`CTU Planner`** và tên miền phụ **`ctu-planner.pages.dev`**. Dù đã ghi rõ *"Không phải sản phẩm chính thức của Trường Đại học Cần Thơ"*, theo Luật Sở hữu trí tuệ và quy định nhận diện thương hiệu của nhà trường, việc sử dụng chữ viết tắt **`CTU`** trong tên sản phẩm/domain có thể bị nhà trường yêu cầu đổi tên nếu không được chấp thuận.

### 5.4. Chính sách Microsoft Edge Add-ons & Chrome Web Store
- **Đạt chuẩn tốt:** Manifest V3, không remote code, không content script thừa, không thu thập dữ liệu, có Privacy Policy công khai, mô tả <= 132 ký tự, có Reviewer Notes hướng dẫn test không cần tài khoản CTU.
- **Lưu ý cần cập nhật trước khi nộp `v0.2.1` lên Store:** Cập nhật thêm 1 đoạn ngắn trong `apps/landing/privacy.html` và `store/reviewer-notes.md` giải thích rõ `optional_permissions: ["cookies"]` chỉ đọc `access_token` trong RAM để gọi `dkmhback.ctu.edu.vn` khi người dùng chủ động bật đồng bộ Thời khóa biểu.

---

## 6. Kết luận: Có cần xin phép Trường để hoạt động không?

| Quy mô triển khai | Có bắt buộc xin phép Trường không? | Khuyến nghị hành động |
| :--- | :--- | :--- |
| **1. Dùng cá nhân / nhóm bạn nhỏ (vài chục sinh viên test)** | **Không bắt buộc.** | An toàn sử dụng ngay. Đảm bảo không spam bấm đồng bộ liên tục trong giờ mở cổng ĐKHP. |
| **2. Công khai rộng rãi cho sinh viên toàn trường (đăng group/page, Store Public)** | **Không bắt buộc về luật nếu hoạt động độc lập, miễn phí & local-first**, NHƯNG **rất nên thông báo / xin ý kiến** (hoặc cân nhắc đổi tên web nếu hoạt động độc lập hoàn toàn). | Có 2 lựa chọn rõ ràng bên dưới. |
| **3. Gắn mác công cụ chính thức / phát hành qua kênh Khoa, Đoàn – Hội** | **Bắt buộc xin phép & thẩm định.** | Gửi trực tiếp tài liệu này kèm demo cho **Trường CNTT&TT (CICT)** hoặc **Trung tâm Quản trị Hệ thống CTU**. |

### Hai hướng đi an toàn nhất cho bạn chọn:
1. **Hướng A — Chủ động liên hệ xin ủng hộ/xác nhận từ Trường (Khuyên dùng nếu muốn lan tỏa mạnh & bền vững):**
   - Gửi tài liệu `.md` này + link `https://ctu-planner.pages.dev/` cho cố vấn học tập / Đoàn – Hội Trường CNTT&TT hoặc Trung tâm Quản trị Hệ thống CTU, trình bày rõ: *sản phẩm sinh viên phi lợi nhuận, mã nguồn minh bạch, 100% chỉ đọc (read-only), không lưu dữ liệu lên server, không can thiệp ĐKHP, chỉ hỗ trợ sinh viên xem GPA & lên kế hoạch học tập*.
   - Lợi ích: Được dùng tên thoải mái, không lo bị chặn API hay hiểu nhầm bot, thậm chí có thể phát triển thành đề tài NCKH sinh viên / dự án cộng đồng được trường ghi nhận.
2. **Hướng B — Hoạt động độc lập hoàn toàn (Independent Student Tool):**
   - Giữ nguyên nguyên tắc local-first, read-only, phi lợi nhuận, hiển thị câu miễn trừ rõ ràng.
   - Bổ sung cooldown (ví dụ chống bấm **Đồng bộ** quá 1 lần mỗi 30 giây) để bảo vệ máy chủ nhà trường.
   - Cân nhắc dùng tên trung lập (ví dụ **Sổ Điểm**) cho cả web nếu muốn tránh hoàn toàn rủi ro thương hiệu chữ `CTU`.
   - Cập nhật mục `optional_permissions: ["cookies"]` vào trang `/privacy` trước khi phát hành `v0.2.1` lên Store.
