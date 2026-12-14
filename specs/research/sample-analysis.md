# Phân tích 7 trang mẫu (lưu ngày 2026-12-13)

> Nguồn: `Downloads\daihoichidoan\*.html`. Các file này chứa dữ liệu cá nhân thật (họ tên, MSSV, ngày sinh, địa chỉ, SĐT). **Không copy nguyên vào repo**; chỉ dùng để tạo fixture ẩn danh.

## 1. Hạ tầng quan sát được
| Phần | Host / đường dẫn | Kiểu render | Cách lấy |
|---|---|---|---|
| Trang chủ SV (thông tin SV, cố vấn, menu) | `dkmh.ctu.edu.vn/htql/sinhvien/hindex.php` | HTML server-side (PHP) | GET + parse |
| Kế hoạch học tập toàn khóa (KHHT) | `…/sinhvien/ctdt/codes/sindex.php` (form `frmKeHoachHocTap`, POST) | HTML | POST + parse |
| Kết quả học tập | `…/sinhvien/qldiem/codes/index.php?mID=…` (form `frmXemDiem`, POST: `cmbKhoaHoc`, `cmbHocKy`) | HTML | POST + parse; `%` = "Tất cả" |
| Kết quả tốt nghiệp | `…/sinhvien/kqtn/codes/sindex.php` | chưa có mẫu | cần mẫu |
| Thời khóa biểu | `…/sinhvien/tkb/codes/index.php` | chưa có mẫu | cần mẫu |
| Đăng ký học phần | `dkmhfe.ctu.edu.vn/dangkyhocphan/sinhvien/dangkyhocphan` | **React + Ant Design (SPA)** | nhiều khả năng gọi API JSON → cần kiểm tra Network; fallback đọc DOM |
| Điểm rèn luyện, lịch thi, KTX, Đoàn viên… | form POST `../sv/fastlogin` (SSO sang hệ thống khác) | HTML, host khác | cần mẫu; làm sau |
| Phiếu đánh giá rèn luyện | host `…/sv/…` riêng (không phải dkmh) | HTML | tùy chọn P3 |

Hệ quả: extension cần `host_permissions` cho ít nhất `dkmh.ctu.edu.vn`, `dkmhfe.ctu.edu.vn` (và `qldiem.ctu.edu.vn` / host rèn luyện nếu dùng). Trang cũ dùng **POST form** → adapter phải tái tạo POST bằng `fetch(credentials:'include')`, không chỉ GET URL.

## 2. Cấu trúc dữ liệu từng trang

### 2.1 Trang chủ SV
Có: MSSV, họ tên, lớp (DI2596F2), ngành, khóa (51 – 2025), khoa/trường, cố vấn học tập (mã CB, họ tên).
**Chỉ thu thập:** MSSV, họ tên, lớp, ngành, khóa, khoa, cố vấn (tên). **Bỏ qua** phần thông tin gia đình, ngày sinh, địa chỉ, SĐT.

### 2.2 KHHT toàn khóa (= kế hoạch của cố vấn, đã có trên hệ thống)
Cột: STT, Mã HP, Tên HP, Số TC, Năm học, Học kỳ. Dấu `(*)` cuối tên = học phần điều kiện (GDQP, thi năng lực tiếng Anh).
Mẫu: 27 học phần, "Tổng số tín chỉ: 70", từ HK2 2025-2026 đến HK3 2026-2027.
- **Quan trọng:** KHHT này chỉ liệt kê tới HK3 2026-2027 (70 TC), *không phải toàn bộ CTĐT*. Tổng tín chỉ tốt nghiệp và nhóm học phần (đại cương/cơ sở/chuyên ngành/tự chọn) **không có** ở đây.
- Không có tiên quyết/song hành, không có nhóm học phần.
- Vì KHHT đã đọc được từ hệ thống nên **tính năng "đọc file kế hoạch cố vấn" trở thành phương án dự phòng**, không phải đường chính.

### 2.3 Kết quả học tập (theo học kỳ)
Bộ lọc: năm học (`cmbKhoaHoc`: 2026, 2025, `%`), học kỳ (`cmbHocKy`: 1, 2, 3, `%`). Học kỳ hè hiển thị là "Học kỳ Hè" (khả năng ứng với giá trị 3).
Cột: Stt, Mã HP, Tên HP, Điều kiện (`x`), Nhóm, Tín chỉ, Điểm chữ, Điểm số, Tích lũy (`*`).
Hàng tổng kết (chỉ xuất hiện khi học kỳ đã chốt): Tổng TC đăng ký, ĐTB học kỳ, TC tích lũy học kỳ, ĐTB tích lũy, Tổng TC tích lũy, Điểm rèn luyện.
Học phần chưa có điểm: ô điểm trống. `SHCVHT` (sinh hoạt cố vấn) 0 tín chỉ.

### 2.4 Đăng ký học phần (SPA)
- Danh sách học phần theo KHHT: Mã HP, tên, nhóm, tín chỉ, cán bộ giảng dạy, trạng thái.
- Chỉ số: "Đã đăng ký được: 12/12 tín chỉ", "Đã đăng ký nhu cầu: 0/12".
- **TKB học phần chọn đăng ký** – mỗi dòng: Mã HP, Tên, Nhóm, TC, **Thứ**, **Tiết học** (chuỗi 13 ký tự, vị trí = tiết 1–13, ví dụ `123----------` = tiết 1-3, `-----678-----` = tiết 6-8), **Phòng** (ví dụ `304ATL`, `LAB3`, `220/DI`, `101/KH`), **Tuần học** (19 ô, `x` = có học), Cán bộ giảng dạy. Học phần có 2 buổi/tuần dùng `rowspan=2`.
- Có học phần sinh hoạt lớp `SHCVHT`.
- Header tiêu đề cho biết học kỳ đang đăng ký ("Học kỳ: 2 – Năm học 2026-2027").
- **Chưa có:** danh sách *tất cả nhóm đang mở* của một học phần (cần để "chọn nhóm và xếp TKB"). Cần chụp màn hình "Danh mục học phần" / "Đăng ký học phần" khi mở danh sách nhóm.

### 2.5 Phiếu rèn luyện
Cây tiêu chí (I–V) với điểm tối đa, "Dữ liệu Khoa/Trường", "SV đánh giá", tổng 100 điểm. Trạng thái "Kết quả chưa được công bố". Ưu tiên thấp (P3).

## 3. Kiểm chứng thang điểm và công thức GPA bằng dữ liệu thật
| Điểm số | Điểm chữ quan sát |
|---|---|
| 10.0, 9.2, 9.1, 9.0 | A |
| 8.6, 8.5 | B+ |
| 7.4 | B |
| 5.5 | C |

⚠ **Bảng đề xuất ở lượt trước là sai** (đã đưa 8.5 = B+ nhưng 5.5 = D+). Dữ liệu thật cho thấy 5.5 = C, 8.5 = B+, 9.0 = A. Bảng đúng theo quy chế học vụ CTU (cần đối chiếu văn bản hiện hành, xem `plan.md` → Open items):

| Điểm số | Chữ | Thang 4 |
|---|---|---|
| 9.0 – 10 | A | 4.0 |
| 8.0 – 8.9 | B+ | 3.5 |
| 7.0 – 7.9 | B | 3.0 |
| 6.5 – 6.9 | C+ | 2.5 |
| 5.5 – 6.4 | C | 2.0 |
| 5.0 – 5.4 | D+ | 1.5 |
| 4.0 – 4.9 | D | 1.0 |
| < 4.0 | F | 0 |

**Kiểm tra công thức:** HK Hè 2025-2026: CT051H 4TC A, CT054H 4TC A, QP010E 2TC A, QP011E 2TC A, QP012 2TC B+, QP013 2TC B →
(4·4 + 4·4 + 2·4 + 2·4 + 2·3.5 + 2·3.0) / 16 = 61/16 = **3.8125 ≈ 3.81** — khớp ĐTB học kỳ trên hệ thống.
→ Trong điểm trung bình **học kỳ** của trường, các học phần GDQP (cột Điều kiện = `x`) **có được tính** (khác với giả định trước đó). Quy chế ghi "học phần Giáo dục thể chất không tính vào điểm bình chung". Cần kiểm tra thêm với ĐTB **tích lũy** (3.38 / 43 TC) – xem Open items.

Quan sát khác:
- Học kỳ chưa chốt (HK1 2026-2027): có học phần đã có điểm (CT173H = C, CT177H = B+) nhưng chưa có tổng kết → web tự tính "tạm tính" và đánh dấu rõ.
- Cột "Tích lũy" `*` xuất hiện ở học kỳ đã chốt.

## 3b. Bảng điểm cá nhân (In bảng điểm) – nguồn điểm chính (bổ sung 2026-12-13 19:42)
Nguồn: menu *Xem kết quả học tập → In bảng điểm cá nhân* (`qldiem/codes/index.php?mID=…`, mẫu in **D5050A0**).

**Form** `formInDiem`: `POST HamInBangDiemSinhVien.php`, `target=_blank` (mở ra tab mới chứa bảng điểm HTML).
- `rdoInDiem` = `rdoInTatCa` (in tất cả học kỳ) | `rdoInMotSo` (một số học kỳ)
- `cboTuNamHoc` (giá trị = năm bắt đầu, ví dụ `2026`), `cboTuHocKi` (1/2/3), `cboDenNamHoc`, `cboDenHocKi`
- Có thêm vài `<input type=hidden>` (bản lưu mất tên) → **phải lấy payload thật từ Network khi bấm "Đồng ý"** (Open item mới).
- Một lần "In tất cả học kì" trả toàn bộ lịch sử điểm chỉ bằng 1 request → thay thế việc lặp từng học kỳ.

**Nội dung bảng điểm** (theo ảnh mẫu, học kỳ 1 năm học 26-27):
- Đầu trang: "Mẫu In D5050A0", họ tên, mã số, ngày sinh, **ngành đầy đủ kèm hệ đào tạo** (`Kỹ thuật phần mềm (chương trình chất lượng cao) (DI2596F2)`).
- Mỗi học kỳ một khối: `Học Kỳ 1 - Năm Học 26-27 (DI2596F2)` (mã lớp kèm theo từng kỳ).
- Cột: `Mã HP | Tên Học Phần | Nhóm | TC | Thi | L2 | T.Hợp | Q/Đổi | *`
  - **Thi** = điểm thi, **L2** = điểm thi lần 2 (thi lại), **T.Hợp** = điểm tổng hợp cuối cùng (thang 10), **Q/Đổi** = điểm chữ quy đổi, **\*** = học phần thuộc chương trình đào tạo.
  - Học phần chưa có điểm: các ô điểm trống (CT191, CT509HE, ML016, SHCVHT).
- Điểm mẫu: CT053H 7.6 → **B** (xác minh 7.0–7.9 = B), CT173H 5.5 → C, CT177H 8.5 → B+. Khớp bảng quy đổi §3.
- Ghi chú cuối trang **xác nhận ngưỡng xếp loại** theo thang 4: Xuất sắc 3.60–4.00, Giỏi 3.20–3.59, Khá 2.50–3.19, Trung bình 2.00–2.49; "từ học kỳ 1 năm 2007-2008 sử dụng thang điểm 4".
- **Không** có dòng tổng kết ĐTB học kỳ, ĐTB tích lũy, tín chỉ tích lũy trên bản in → các số *chính thức* vẫn lấy từ trang "Xem điểm học kỳ" (§2.3) để đối chiếu.

**Phân vai hai nguồn điểm**
| Nguồn | Dùng cho |
|---|---|
| Bảng điểm cá nhân (in tất cả) | Toàn bộ lịch sử học phần + điểm thi/thi lại/tổng hợp/chữ; cơ sở tính GPA, tiến trình, học lại |
| "Xem điểm học kỳ" | Các dòng chính thức (ĐTB học kỳ, ĐTB tích lũy, TC tích lũy, điểm rèn luyện) để đối chiếu và cảnh báo lệch |

Bản in do hệ thống sinh (HTML dạng văn bản, không phải PDF) nên parse được bằng DOM; layout giống mẫu in giấy nên nhiều khả năng dùng `<table>` – cần lưu 1 bản HTML thật để viết adapter (Open item mới).

## 3c. Giao thức thật của "In bảng điểm cá nhân" (đã kiểm chứng bằng `fetch` ngày 2026-12-13)
Thay thế các phỏng đoán ở §3b về payload.

**Trang form:** `GET https://dkmh.ctu.edu.vn/htql/sinhvien/qldiem/codes/index.php?mID=101` → chứa `form[name=formInDiem]` (`method=post`, `action` = chính URL trên).
Nút `btnDongY` là `type=button`; `onclick` đổi `form.action` → `…/qldiem/codes/HamInBangDiemSinhVien.php`, đặt `form.target='_blank'`, gán ô ẩn `IN`, rồi `form.submit()`.

**Các phần tử của form (14):**
| name | type | giá trị |
|---|---|---|
| `IN` | hidden | rỗng khi tải; JS gán `tatca` khi in tất cả |
| `maxNH` | hidden | `2027` (năm học lớn nhất, dạng năm kết thúc) |
| `maxHK` | hidden | `1` |
| `fileIn` | hidden | `HamInBangDiemSinhVien.php` |
| `MaSinhVien` | hidden | MSSV của chính người dùng |
| `maHDDT` | hidden | `CQ` (hệ đào tạo: chính quy) |
| `rdoInDiem` | radio ×2 | `rdoInTatCa` / `rdoInMotSo` |
| `cboTuNamHoc`, `cboTuHocKi`, `cboDenNamHoc`, `cboDenHocKi` | select | chỉ gửi khi chọn "một số học kì" (bị disable khi in tất cả) |
| `btnDongY` | button | – |
| `__ncforminfo` | hidden | chuỗi mã hóa ~180 ký tự, **do server sinh cho mỗi lần tải form** (token động) |

**Request thật (in tất cả học kỳ):**
```
POST https://dkmh.ctu.edu.vn/htql/sinhvien/qldiem/codes/HamInBangDiemSinhVien.php
Content-Type: application/x-www-form-urlencoded
IN=tatca&maxNH=2027&maxHK=1&fileIn=HamInBangDiemSinhVien.php&MaSinhVien=<mssv>&maHDDT=CQ&rdoInDiem=rdoInTatCa&__ncforminfo=<token>
```
Kết quả kiểm thử `fetch(credentials:'include')`:
| Thử | Kết quả |
|---|---|
| Thiếu `IN=tatca` (chỉ `rdoInDiem=rdoInTatCa`) | 275 byte, vỏ HTML rỗng, không có `Mẫu In D5050A0` |
| Đủ `IN=tatca` + `rdoInDiem` + các ô ẩn đọc từ form vừa tải | 11 910 byte, có `Mẫu In D5050A0` = toàn bộ bảng điểm |

**Kết luận:** không cần header đặc biệt, chỉ cần **cookie phiên + toàn bộ ô ẩn lấy mới từ form** (kể cả `__ncforminfo`) + `IN=tatca`. Phải `GET` form trước mỗi lần `POST`; không cache token.

**Cột `*`:** đúng chú thích ("học phần thuộc chương trình đào tạo"); học phần 0 TC (SHCVHT) không có `*`. Ở học kỳ **chưa chốt** (HK1 26-27), hệ thống để trống `*` cho mọi dòng → **không dùng `*` để suy ra "thuộc CTĐT" khi học kỳ chưa chốt**.

**Cấu trúc bản in nhiều học kỳ:** khối đầu trang (tiêu đề "Bảng Ghi Điểm Thi Học Kỳ", họ tên, mã số…) **lặp lại ở mỗi lần ngắt trang** (CSS `page-break-after`). Parser phải gom theo từng tiêu đề `Học Kỳ X - Năm Học YY-ZZ (lớp)`, không giả định chỉ có một header đầu file.

**Còn thiếu:** bản HTML thật của bản in "tất cả" (11 910 byte, HK1 25-26, HK2 25-26, HK1 26-27 [và Hè?]) để làm fixture; chưa thấy học kỳ Hè trong mô tả.

## 3d. Bản in "tất cả học kì" thật – kiểm chứng công thức GPA (2026-12-13 20:10)
**Đính chính §3b:** bản in *có* dòng tổng kết cho học kỳ đã chốt: `Tổng Số Tín Chỉ Đăng Ký`, `Tổng Số Tín Chỉ Tích Lũy Học Kỳ`, `Điểm T.Bình chung học kỳ (hệ 4)`, `Tổng Số Tín Chỉ Tích Lũy`, `Điểm T.Bình chung tích lũy (hệ 4)`, `Điểm Rèn Luyện` (+ xếp loại chữ, vd "Tốt"). Vậy bản in đủ làm **nguồn duy nhất** cho điểm đã chốt; trang "Xem điểm học kỳ" chỉ cần cho học kỳ chưa chốt.

**Nội dung thu được (11 659 byte, 3 học kỳ):**
| Học kỳ | TC ĐK | ĐTB học kỳ | TC tích lũy | ĐTB tích lũy | Rèn luyện |
|---|---|---|---|---|---|
| HK1 25-26 | 15 | 3.53 | 15 | **0.00** | 85 (Tốt) |
| HK2 25-26 | 12 | 2.96 | 27 | 2.96 | 82 (Tốt) |
| HK3 25-26 (Hè) | 16 | 3.81 | 43 | 3.38 | 96 |

HK1 25-26 gồm 5 học phần tiếng Anh (FL010H–FL014H) có hậu tố `(*)` trong tên. HK1 26-27 (chưa chốt) **không có** trong bản "in tất cả".

**Kiểm chứng bằng tính tay (điểm thang 4: A=4, B+=3.5, B=3, C+=2.5, C=2):**
- ĐTB HK1 = (4·3.5 + 3·3 + 3·4 + 2·3 + 3·4)/15 = 53/15 = **3.53** ✓ (học phần `(*)` được tính).
- ĐTB HK2 = (4·2.5 + 3·4 + 2·3 + 3·2.5)/12 = 35.5/12 = **2.96** ✓.
- ĐTB HK3 = 61/16 = **3.81** ✓ (GDQP `(*)` được tính).
- **ĐTB tích lũy** *loại* mọi học phần có `(*)` trong tên (tiếng Anh FL010–014 và GDQP QP010–013), vẫn *cộng tín chỉ* của chúng vào "Tổng TC tích lũy":
  - sau HK1: không còn học phần nào → **0.00** ✓ (HK1 toàn `(*)`).
  - sau HK2: 35.5/12 = **2.96** ✓.
  - sau HK3: (35.5 + 4·4 + 4·4)/(12+4+4) = 67.5/20 = 3.375 → **3.38** ✓ (làm tròn half-up; coi chừng lỗi số thực khi làm tròn).
  - Nếu tính cả QP: 96.5/28 = 3.45 ✗; nếu tính cả FL: ✗. Chỉ quy tắc trên khớp cả ba mốc.

**Quy tắc suy ra (đã khớp 100% dữ liệu mẫu):**
1. ĐTB học kỳ: tính mọi học phần có điểm, kể cả `(*)`; loại GDTC (theo quy chế, chưa có mẫu).
2. ĐTB tích lũy: **loại học phần `(*)`**; học phần `(*)` vẫn tính vào tổng tín chỉ tích lũy khi đạt.
3. Khi không còn học phần hợp lệ → ĐTB tích lũy = 0.00.
4. Làm tròn 2 chữ số, half-up.
Chưa có dữ liệu về học lại/cải thiện (điểm lấy lần cao nhất hay lần mới nhất) và học phần rớt (F) → vẫn là Open item.

**Học kỳ 3 = Hè** (`Học Kỳ 3 - Năm Học 25-26`). Bản in lặp header "Bảng Ghi Điểm Thi Học Kỳ / Họ Và Tên … Mã Số" giữa HK2 và HK3 (rút gọn, không có Ngày sinh/Ngành). Dòng `SHCVHT` (0 TC) có nhóm là số (534, 105, 103), không có `*`.

## 4. Khoảng trống dữ liệu cần mẫu bổ sung
1. Trang kết quả học tập **tất cả học kỳ** (`%`/`%`) hoặc "In bảng điểm cá nhân" – để kiểm tra ĐTB tích lũy và học phần rớt/học lại.
2. Chương trình đào tạo ngành (khung CTĐT: tổng TC tốt nghiệp, nhóm học phần, tiên quyết/song hành) – trang `ctdt` mID `S101/S301/S401/S601`, "Danh mục học phần" hoặc "Kết quả tốt nghiệp".
3. Danh sách nhóm học phần đang mở (màn hình chọn học phần).
4. Trang Thời khóa biểu (`tkb/codes/index.php`).
5. Lịch thi; thông báo học phí; mốc thời gian đăng ký (có thể nằm ở "Quy định đăng ký").
6. Network tab của trang đăng ký học phần (xác nhận có API JSON không).
