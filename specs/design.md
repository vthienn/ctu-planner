# Bản thiết kế giao diện – CTU Planner (tên tạm)

> Tuyên bố: sản phẩm độc lập, **không phải sản phẩm chính thức của Trường Đại học Cần Thơ**. Tên "CTU Planner" là tên tạm và bắt buộc đổi sang tên trung lập trước khi phát hành lên cửa hàng tiện ích.
>
> *Tokens và quy tắc làm sạch giao diện dựa trên unslop của Damir Sokolovsky (@heydamir), CC BY 4.0.*

---

## 1. Direction

- **Sản phẩm:** Công cụ giúp sinh viên Đại học Cần Thơ xem GPA, tín chỉ còn thiếu và xếp thời khóa biểu từ dữ liệu của chính mình trên hệ thống quản lý đào tạo.
- **Tính cách:** Chính xác, điềm tĩnh, hơi học đường.
- **Thế giới:** Bảng ghi điểm in giấy (mẫu D5050A0), lưới tiết 1–13, sổ tay sinh viên, giấy kẻ ô.
- **Moments (mỗi màn hình chỉ một):**
  1. Lưới thời khóa biểu tuần nhiều màu dịu theo mã học phần.
  2. Biểu đồ GPA theo học kỳ và con số GPA mô phỏng thay đổi trực tiếp khi nhập điểm dự kiến.
- **Signature:** **Dải 13 ô tiết** (*period strip*) — 13 ô vuông nhỏ liền nhau biểu diễn tiết 1 đến tiết 13, ô có học tô màu của học phần đó, đi kèm thứ và khoảng tiết (ví dụ: `Thứ 5, tiết 1–3`). Xuất hiện nhất quán ở mọi nơi hiển thị một nhóm học phần (danh sách nhóm, gợi ý lộ trình, so sánh phương án, popup). Chỉ dùng cho tiết học, không dùng làm trang trí ở chỗ khác.

---

## 2. Tokens

### 2.1 Khoảng cách & kích thước
Lưới 4px: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64`.

| Vai trò | Giá trị (px) |
|---|---|
| Trong một control (padding, khoảng cách icon–nhãn) | 4–12 (icon–nhãn cố định `8`) |
| Giữa các hàng liên quan trong danh sách | 2–8 |
| Giữa các nhóm hoặc hai card | 12–24 |
| Giữa các mục lớn trong trang app | 32–48 |
| Padding mép trang desktop / card / sidebar | 24–32 / 20–24 / 16 |
| Chiều cao hàng bảng: mặc định / gọn / vùng chạm mobile | 36 / 32 / 44 |
| Chiều cao hàng điều hướng sidebar | 32–36 (khoảng cách 2–4) |
| Nhãn nhóm trên sidebar | 24 phía trên, 8 phía dưới |

### 2.2 Màu sắc

#### Nền & chữ trung tính (Graphite)
Chế độ sáng là mặc định; chế độ tối tự bật theo `prefers-color-scheme` và có công tắc chuyển thủ công.

| Vai trò | Sáng (mặc định) | Tối |
|---|---|---|
| Nền sâu nhất (sidebar) | `#f4f4f5` | `#0f0f10` |
| Nền trang | `#fafafa` | `#141415` |
| Bề mặt card / bảng | `#ffffff` | `#19191b` |
| Bề mặt nâng (hàng đang chọn, ô nhập) | `#f4f4f5` | `#232325` |
| Đường kẻ mảnh (hairline) | `rgba(23, 23, 23, 0.08)` | `rgba(237, 237, 237, 0.08)` |
| Chữ chính | `#171717` | `#ededed` |
| Chữ phụ | `#525252` | `#a1a1a6` |
| Chữ mờ & icon | `#737373` | `#85858b` |

#### Màu nhấn (Accent — "xanh sổ điểm")
| Vai trò | Sáng | Tối |
|---|---|---|
| Accent chính | `#1D5FC2` | `#7AB0FF` |
| Accent khi hover | `#174EA0` | `#99C2FF` |
| Chữ đặt trên nền accent | `#ffffff` | `#0B1730` |

> **Ràng buộc contrast:** Phải đo contrast đạt tối thiểu `4.5:1` khi build; nếu một sắc độ không đạt trên bề mặt thực tế thì chỉnh đậm/nhạt lại trước khi chốt.
>
> **Phạm vi dùng accent:** Chỉ dùng cho hành động chính, mục đang chọn và một con số quan trọng nhất trên màn hình (GPA tích lũy). Không dùng màu tím hay lavender, không dùng gradient chuyển sắc, không dùng glow hay bóng màu.

#### Màu ngữ nghĩa (Semantic)
Chỉ mang nghĩa trạng thái, không trang trí.

| Ngữ nghĩa | Sáng | Tối |
|---|---|---|
| Tích cực (tăng GPA, đạt, đủ điều kiện) | `#16a34a` | `#4cc38a` |
| Tiêu cực (rớt, trùng lịch, lỗi, thiếu tiên quyết) | `#dc2626` | `#e5484d` |
| Cảnh báo / số liệu ước tính / điểm dự kiến | `#b45309` | `#f5a524` |

#### Bảng màu học phần trong lưới thời khóa biểu (8 màu, không có màu tím)
Chọn màu bằng hàm hash cố định từ mã học phần (ví dụ `hash(courseCode) % 8`) để một học phần luôn giữ cùng một màu giữa các phương án và phiên làm việc.

| # | Tên | Sáng — nền (fill) | Sáng — viền & chữ | Tối — nền (fill) | Tối — chữ |
|---|---|---|---|---|---|
| 0 | Lam | `#DCE8FB` | `#1D5FC2` | `rgba(29, 95, 194, 0.18)` trên `#19191b` | `#93C0FF` |
| 1 | Ngọc | `#D5F0EC` | `#0F766E` | `rgba(15, 118, 110, 0.18)` trên `#19191b` | `#5EEAD4` |
| 2 | Lục | `#DDF2DC` | `#2F7D32` | `rgba(47, 125, 50, 0.18)` trên `#19191b` | `#86EFAC` |
| 3 | Ô liu | `#ECEFD6` | `#6B7A1F` | `rgba(107, 122, 31, 0.18)` trên `#19191b` | `#D9E27A` |
| 4 | Hổ phách | `#FBEBD0` | `#A15C07` | `rgba(161, 92, 7, 0.18)` trên `#19191b` | `#FCD34D` |
| 5 | San hô | `#FBE0D8` | `#B4432A` | `rgba(180, 67, 42, 0.18)` trên `#19191b` | `#FCA5A5` |
| 6 | Hồng | `#F8DDE4` | `#A8325A` | `rgba(168, 50, 90, 0.18)` trên `#19191b` | `#F9A8D4` |
| 7 | Đá | `#E4E7EC` | `#475467` | `rgba(71, 84, 103, 0.18)` trên `#19191b` | `#CBD5E1` |

### 2.3 Chữ (Typography)
- **Giao diện:** `Be Vietnam Pro`, weight `400` và `500` (`600` chỉ dùng hiếm cho nhấn mạnh).
- **Số liệu & mã:** `JetBrains Mono`, weight `400` và `500`, bật `font-variant-numeric: tabular-nums`. Chỉ dùng cho: điểm số, GPA, số tín chỉ, mã học phần, mã nhóm, tiết học, phòng học. Không dùng cho nhãn mô tả ngẫu nhiên.
- **Quy tắc chung:** Sentence case toàn bộ. Không chữ in hoa giãn chữ. Không in nghiêng để nhấn mạnh. `letter-spacing: 0` cho mọi chữ dưới `16px`. Độ dài dòng văn bản tối đa dưới 80 ký tự.

| Vai trò | Cỡ (px) | Line-height | Weight | Font |
|---|---|---|---|---|
| Meta, số đếm nhỏ | 12 | 16px | 400 | Sans / Mono (nếu là số, mã) |
| Chữ phụ, chú thích bảng | 13–14 | 20px | 400 | Sans |
| Văn bản thân, mục menu | 14–15 | 22px | 400–500 | Sans |
| Số lớn trên thẻ chỉ số | 28–32 | 1.0 | 500 | Mono (`tabular-nums`) |
| Tiêu đề trang | 28–36 | 1.15 | 500 | Sans |
| Tiêu đề hero landing (desktop / mobile) | 56–72 / 36–44 | 1.05 | 500 | Sans |

### 2.4 Bo góc, icon, chiều sâu, chuyển động
- **Bo góc:** tag và keycap `6px`; ô nhập, nút, hàng đang chọn `8px`; card `12px`; panel và hộp thoại `16px`. Quy tắc lồng nhau: `inner = outer - padding`, tối thiểu `4px`.
- **Icon:** bộ `lucide`, kích thước `16px` hoặc `18px`, nét `1.5`, dùng màu chữ phụ hoặc mờ, khoảng cách tới nhãn cố định `8px`. Không dùng emoji trong giao diện.
- **Chiều sâu:**
  - Chế độ sáng: `0 1px 2px rgba(0, 0, 0, 0.05)` cho phần tử nhỏ; `0 8px 24px rgba(0, 0, 0, 0.06)` cho menu/hộp thoại nổi.
  - Chế độ tối: phân tách bằng bậc nền và hairline, không dùng đổ bóng.
- **Chuyển động:**
  - Một đường cong duy nhất: `cubic-bezier(0.22, 1, 0.36, 1)`.
  - Thời lượng: hover/nhấn `120–180ms`; menu/popover `160–220ms`; vào màn/sheet `300–400ms`.
  - Phản hồi nhấn nút: `scale(0.98)`.
  - Chỉ transition các thuộc tính: `color`, `background-color`, `border-color`, `opacity`, `transform`.
  - Con số GPA chạy mượt (tween) khi đổi điểm mô phỏng để giải thích sự thay đổi.
  - Một lần vào trang duy nhất khi tải; tôn trọng `prefers-reduced-motion`.
  - Không dùng `animate-pulse`, shimmer, parallax, hay phóng to card khi hover.

### 2.5 Định dạng số, ngày, so sánh
- GPA: 2 chữ số thập phân, dùng dấu chấm như bảng điểm trường (`3.38`).
- Điểm hệ 10: 1 chữ số thập phân, dùng dấu chấm (`7.6`).
- Ngày: `dd/mm/yyyy` (`13/12/2026`); giờ 24h (`20:10`).
- Chênh lệch luôn nêu rõ mốc so sánh: `+0.06 so với hiện tại`, `-3 tín chỉ so với tối thiểu`.

---

## 3. Giọng văn & copy

- Xưng **"bạn"**, câu ngắn, trực diện, nói theo góc nhìn người dùng (không dùng thuật ngữ kỹ thuật nội bộ).
- Không dùng dấu chấm than (`!`).
- Tiêu đề, nhãn, nút, chú thích ngắn không có dấu chấm cuối. Chỉ đoạn văn từ hai câu trở lên giữ dấu chấm.
- Nút bấm theo mẫu **động từ + đối tượng**: `Đồng bộ dữ liệu`, `Lưu phương án`, `Xuất lịch .ics`, `Xóa toàn bộ dữ liệu`.
- Giữ cùng một từ xuyên suốt luồng: nút `Đồng bộ dữ liệu` → trạng thái `Đang đồng bộ dữ liệu` → thông báo `Đã đồng bộ lúc 20:10`.
- Không dùng tiêu đề chào hỏi (`Chào Thiện`). Tiêu đề nêu ngữ cảnh: `Học kỳ 2, 2026–2027`.
- Lỗi nêu rõ chuyện gì xảy ra và cách xử lý, không xin lỗi. Trạng thái rỗng mời người dùng thực hiện một hành động cụ thể.
- Mọi con số suy ra (GPA mô phỏng, điểm cần đạt, dự báo tốt nghiệp) gắn nhãn `Ước tính` màu cảnh báo kèm giả định ngay bên dưới.
- Từ cấm: `siêu`, `thần tốc`, `AI`, `mở khóa`, `liền mạch`, `thông minh`, `tối ưu hóa trải nghiệm`.

### Bảng chuỗi mẫu theo tình huống

| Tình huống | Chuỗi hiển thị |
|---|---|
| Nút đồng bộ chính | `Đồng bộ dữ liệu` |
| Thông báo đồng bộ xong | `Đã đồng bộ lúc 20:10` |
| Nhãn thời gian dữ liệu cũ | `Cập nhật lần cuối: 13/12/2026 20:10` |
| Chưa đăng nhập CTU | `Bạn chưa đăng nhập hệ thống quản lý đào tạo. Mở trang CTU, đăng nhập rồi bấm Thử lại.` |
| Lỗi đọc bảng điểm | `Không đọc được bảng điểm. Hệ thống CTU có thể đã đổi giao diện. Thử lại hoặc nhập file JSON.` |
| Đồng bộ lỗi một phần | `Đã lấy điểm và kế hoạch học tập. Không đọc được trang đăng ký học phần. Bấm Thử lại để lấy phần thiếu.` |
| Lệch GPA với số của trường | `GPA tự tính (3.40) lệch 0.02 so với số của trường (3.38). Nguyên nhân thường do học phần điều kiện hoặc học cải thiện.` |
| Quy chế chưa xác minh | `Ước tính — bảng quy chế đang dùng bản nháp, chưa đối chiếu văn bản hiện hành của trường.` |
| Mục tiêu GPA không khả thi | `Không thể đạt 3.60 với 24 tín chỉ còn lại. GPA tối đa có thể đạt là 3.51 nếu đạt A tất cả học phần còn lại.` |
| Trùng lịch trên TKB | `Trùng với CT104H (Thứ 3, tiết 1–3, tuần 1–10)` |
| Thiếu tiên quyết | `Chưa đủ điều kiện — cần đạt CT054H trước` |
| Trạng thái rỗng (chưa có dữ liệu) | `Chưa có dữ liệu học tập. Đồng bộ từ hệ thống CTU hoặc nhập file JSON để bắt đầu.` |
| Xác nhận xóa dữ liệu | `Xóa toàn bộ dữ liệu đã lưu trên máy này? Bảng điểm, phương án thời khóa biểu và giả định mô phỏng sẽ bị xóa.` |

---

## 4. Kiến trúc thông tin & khung ứng dụng

- **Desktop (≥ 1024px):**
  - Sidebar trái rộng `248px`, nền sâu nhất:
    - Nhóm chính: `Tổng quan`, `Điểm & GPA`, `Tiến trình`, `Lộ trình`, `Thời khóa biểu`, `Nhắc lịch`.
    - Nhóm dưới (cách `24px`): `Dữ liệu & quyền riêng tư`.
    - Chân sidebar: công tắc Sáng/Tối và tuyên bố nhỏ không chính thức.
  - Top bar cao `56px`: bộ chọn học kỳ (bên trái), trạng thái cập nhật gần nhất + nút chính `Đồng bộ dữ liệu` (bên phải).
  - Vùng nội dung chính linh hoạt, giới hạn rộng tối đa `1440px`, padding `24–32px`.
- **Tablet (`768px–1023px`):** Sidebar thu gọn thành thanh icon hoặc drawer bấm mở.
- **Mobile (`< 768px`, kiểm ở `390px`):**
  - Thanh tab cố định dưới đáy gồm 5 mục: `Tổng quan`, `Điểm`, `Tiến trình`, `TKB`, `Thêm` (chứa Lộ trình, Nhắc lịch, Dữ liệu & quyền riêng tư).
  - Thời khóa biểu trên mobile mặc định hiển thị dạng danh sách theo từng ngày (Thứ 2 → CN); lưới tuần xem được khi xoay ngang.
  - Lộ trình và xếp nhóm TKB trên mobile ở chế độ xem, có ghi chú nhỏ khuyến nghị chỉnh sửa trên máy tính.
- **Breakpoints chuẩn:** `390px`, `768px`, `1024px`, `1440px`.

```text
Mobile (< 768px)
+-----------------------------------+
| [HK 2, 2026-2027 v]   [Đồng bộ]  |  <- 56px
+-----------------------------------+
|                                   |
|  Nội dung 1 cột (padding 16px)    |
|  Vùng chạm tối thiểu 44px         |
|                                   |
+-----------------------------------+
| Tổng | Điểm | Tiến | TKB  | Thêm  |  <- 56px bottom tab
+-----------------------------------+
```

---

## 5. Thiết kế từng màn hình

### 5.1 Tổng quan
- **Mục đích:** Nắm nhanh tình hình học tập hiện tại và những việc cần xử lý.
- **Bố cục:** Hàng 4 thẻ chỉ số cùng chiều cao (chỉ có nhãn, con số lớn mono, dòng so sánh — không thêm biểu đồ con hay icon trang trí): `GPA tích lũy` (màu accent), `Tín chỉ tích lũy` (`43/150`), `ĐTB học kỳ gần nhất` (`3.81`), `Xếp loại hiện tại` (`Giỏi`). Bên dưới là bố cục 2 cột không đều: trái `≥ 2/3` chiều rộng là **biểu đồ đường GPA theo học kỳ** (cao `280–360px`, học kỳ hiện tại tô accent, các kỳ trước màu xám) — đây là moment của màn này; phải `1/3` là danh sách `Cần chú ý` (học phần chưa có điểm, cảnh báo lệch số liệu, hạn sắp tới). Không đặt biểu đồ thứ hai cùng kích thước.

```text
+---------------+---------------------------------------------------------------+
| CTU Planner   | [Học kỳ 2, 2026-2027 v]     Cập nhật 13/12 20:10 [Đồng bộ]    |
+---------------+---------------------------------------------------------------+
| Tổng quan   * | +------------+ +------------+ +------------+ +------------+   |
| Điểm & GPA    | | GPA tích   | | Tín chỉ    | | ĐTB kỳ gần | | Xếp loại   |   |
| Tiến trình    | | 3.38 (acc) | | 43 / 150   | | 3.81       | | Giỏi       |   |
| Lộ trình      | | +0.42 kỳ 3 | | 28.7% CTĐT | | HK3 25-26  | | >= 3.20    |   |
| Thời khóa biểu| +------------+ +------------+ +------------+ +------------+   |
| Nhắc lịch     |                                                               |
|               | +-----------------------------------------+ +---------------+ |
| Dữ liệu &     | | GPA theo học kỳ (biểu đồ đường, moment) | | Cần chú ý     | |
| quyền riêng tư| |  4.0 |            *                     | | - 4 HP HK1    | |
|               | |  3.5 |  *       /   (HK3: 3.81)         | |   chưa có điểm| |
|               | |  3.0 |    \   /                         | | - Chưa nhập   | |
|               | |  2.5 |      *                           | |   khung CTĐT  | |
|               | +-----------------------------------------+ +---------------+ |
+---------------+---------------------------------------------------------------+
```

### 5.2 Điểm & GPA (US-1, US-3, US-4)
- **Mục đích:** Xem bảng điểm gần cấu trúc sổ điểm D5050A0, thử điểm dự kiến (what-if), tính điểm mục tiêu và điểm thành phần.
- **Bố cục:** Tab con trên đầu: `Bảng điểm & mô phỏng` | `Điểm mục tiêu`.
  - Bảng điểm nhóm theo từng học kỳ; cột: `Mã HP | Tên học phần | Nhóm | TC | Thi | L2 | T.Hợp | Chữ | Thang 4`. Toàn bộ số căn phải, font mono.
  - Dòng tổng kết chính thức nằm ngay dưới mỗi học kỳ đã chốt. Học phần có `(*)` hiện nhãn chữ mờ `Không tính vào TB tích lũy`.
  - **What-if (moment):** Ô điểm trống của học phần đang học là ô nhập trực tiếp viền đứt nét. Giá trị dự kiến hiển thị màu cảnh báo (`#b45309` / `#f5a524`) kèm nhãn `Dự kiến` (không in nghiêng). Cột phải cố định hiện thẻ `GPA nếu đạt như dự kiến` với số lớn mono chạy mượt (tween), dòng delta (`+0.06 so với hiện tại`) và nút `Đặt lại giả định`.
  - **Điểm thành phần (US-4):** Bấm vào một hàng học phần mở ngăn kéo (drawer) bên phải khai báo trọng số (tổng 100%, có preset 30/70, 20/20/60) và tính điểm cuối kỳ tối thiểu; kết quả liên thông thẳng sang ô dự kiến của học phần đó.
  - **Điểm mục tiêu (US-3):** Chọn xếp loại hoặc nhập GPA mong muốn → hiện GPA trung bình cần đạt cho số tín chỉ còn lại, thông báo nếu không khả thi kèm GPA tối đa, và bảng phân bổ gợi ý.

```text
+-------------------------------------------------------+-----------------------+
| [Bảng điểm & mô phỏng]  [Điểm mục tiêu]               | GPA nếu đạt dự kiến   |
+-------------------------------------------------------+  Ước tính             |
| Học kỳ 1, 2026-2027 (chưa chốt)                       |  3.44  +0.06 so với   |
| Mã HP   | Tên học phần       | TC | T.Hợp | Chữ | H4  |        hiện tại       |
|---------+--------------------+----+-------+-----+-----|                       |
| CT053H  | Xác suất thống kê  |  3 |   7.6 |  B  | 3.0 |  Đã nhập 2 môn dự kiến|
| CT173H  | Kiến trúc máy tính |  3 |   5.5 |  C  | 2.0 |  [Đặt lại giả định]   |
| CT191   | Luật CNTT          |  1 | [8.5] | B+  | 3.5 |                       |
|         |                    |    | Dự kiến           |  Bấm vào một môn để   |
| ML016   | Kinh tế chính trị  |  2 | [___] |  -  |  -  |  tính điểm thành phần |
+-------------------------------------------------------+-----------------------+
```

### 5.3 Tiến trình tín chỉ (US-2)
- **Mục đích:** Biết chính xác đã đạt bao nhiêu tín chỉ và còn thiếu nhóm nào.
- **Bố cục:** Một thanh tiến trình tổng lớn ở trên (`43 / 150 tín chỉ`). Bên dưới là danh sách từng nhóm học phần (mỗi hàng có tên nhóm, thanh tiến trình mảnh, số `x/y TC` căn phải). Khu riêng cho học phần điều kiện (GDQP, ngoại ngữ, GDTC) với trạng thái `Đạt` / `Chưa đạt`. Cuối trang là bảng lọc được theo trạng thái: `Còn thiếu`, `Đang học`, `Đã đạt`, `Cần học lại`.
- Khi chưa có khung CTĐT: hiện thông báo rõ ở đầu trang `Đang tính theo KHHT (70 tín chỉ), chưa có tổng tín chỉ tốt nghiệp`, kèm nút `Nhập chương trình đào tạo` và ô nhập tay tổng tín chỉ yêu cầu.

### 5.4 Lộ trình học kỳ (US-5, US-6)
- **Mục đích:** Xem và điều chỉnh các học phần dự kiến học trong những kỳ tới.
- **Bố cục:** Các cột học kỳ xếp ngang thành dòng thời gian (`HK2 26-27`, `HK3 26-27`, `HK1 27-28`...). Mỗi cột là danh sách hàng học phần gọn (không dùng lưới card giống nhau), đầu cột hiển thị tổng tín chỉ so với giới hạn (`16 / 12–20 TC`, đổi màu cảnh báo nếu vượt hoặc thiếu). Dưới tên mỗi học phần có lý do gợi ý bằng chữ mờ (`Có trong KHHT`, `Học lại`) và dải 13 ô tiết nếu đã chọn nhóm. Cảnh báo tiên quyết/song hành hiển thị bằng icon + chữ (`Thiếu tiên quyết: CT054H`).

### 5.5 Thời khóa biểu & nhiều phương án (US-7, US-8)
- **Mục đích:** Chọn nhóm học phần, nhìn thấy lịch tuần ngay lập tức, phát hiện trùng lịch có xét tuần và so sánh nhiều phương án.
- **Bố cục:**
  - Thanh phương án trên cùng: chuyển phương án (`Phương án A`, `Phương án B`), nút `Lưu phương án`, `Nhân bản`, `So sánh phương án`, `Xuất ảnh TKB`.
  - Chia 2 cột: trái (`320–360px`) là danh sách học phần và các nhóm mở; mỗi nhóm là một hàng gồm mã nhóm, giảng viên, phòng, tuần học và **dải 13 ô tiết** (signature). Phải (phần rộng còn lại) là **lưới tuần Thứ 2–CN × tiết 1–13** — moment chính của ứng dụng, mỗi khối tô theo bảng 8 màu cố định theo mã HP.
  - **Trùng lịch:** không chỉ dựa vào màu — khối bị trùng có viền đỏ `#dc2626`, họa tiết gạch chéo chìm và dòng chữ rõ `Trùng với CT104H, tuần 1–10`.
  - **So sánh phương án:** chế độ bảng đối chiếu các phương án theo hàng: tổng tín chỉ, số ngày đến trường, số tiết sáng sớm/tối, số xung đột, khu học.
  - **Bàn phím:** di chuyển giữa các ô lưới bằng phím mũi tên; cung cấp chế độ danh sách cho trình đọc màn hình.

```text
+-------------------------------------------------------------------------------+
| [Phương án A v]  [Lưu phương án] [Nhân bản] [So sánh]          [Xuất ảnh TKB] |
+----------------------------+--------------------------------------------------+
| Học phần & nhóm            |      T2      T3      T4      T5      T6      T7  |
|                            | T1  |      |CT104H |      |CT101H |      |      |
| CT101H Toán cho KHMT (4TC) | T2  |      |LAB3   |      |304ATL |      |      |
|  (o) M05  304ATL           | T3  |      |       |      |       |      |      |
|      T5 [###----------]    | T4  |      |CT104H |      |       |      |      |
|      T6 [-----###-----]    | T5  |      |LAB3   |      |       |      |      |
|  ( ) M06  201/DI (Trùng)   | T6  |CT108H|       |      |       |CT101H|ML018 |
|      T3 [###----------]    | T7  |220/DI|       |      |       |304ATL|101/KH|
|                            | T8  |      |       |      |       |      |      |
| CT104H Hệ điều hành (3TC)  | T9  |      |       |SHCVHT|       |      |      |
|  (o) M02  LAB3             |     |      |       |306ATL|       |      |      |
+----------------------------+--------------------------------------------------+
```

### 5.6 Nhắc lịch (US-11)
- **Mục đích:** Gom lịch thi, hạn đăng ký, hạn học phí theo mốc thời gian và xuất lịch sang Google Calendar/Outlook.
- **Bố cục:** Danh sách mốc xếp theo thứ tự ngày gần nhất trước, nhóm theo tháng; nút chính `Xuất lịch .ics` ở góc phải; nút `Thêm mốc thủ công` cho các mốc trường chưa cung cấp tự động.

### 5.7 Dữ liệu & quyền riêng tư (US-0)
- **Mục đích:** Minh bạch toàn bộ dữ liệu đang lưu cục bộ và trao quyền kiểm soát cho người dùng.
- **Bố cục:** Bảng tóm tắt từng loại dữ liệu đang lưu trong IndexedDB (Hồ sơ, KHHT, Bảng điểm, Đăng ký, Phương án TKB) kèm số bản ghi và thời điểm cập nhật. Các nút: `Xuất dữ liệu JSON`, `Nhập dữ liệu JSON`, và nút nguy hiểm màu tiêu cực `Xóa toàn bộ dữ liệu` (mở hộp thoại xác nhận).

### 5.8 Hộp thoại đồng ý đồng bộ (US-0)
- Hai cột đặt cạnh nhau: `Sẽ lấy` (hồ sơ cơ bản, KHHT, bảng điểm, đăng ký hiện tại) và `Không lấy` (ngày sinh, địa chỉ, số điện thoại, thông tin gia đình, mật khẩu).
- Ô đánh dấu `Lưu dữ liệu trên máy này cho lần sau`.
- Hai nút: `Đồng ý và đồng bộ` (chính) và `Hủy` (phụ).

### 5.9 Onboarding lần đầu (US-14)
Đây là chuỗi bước tuần tự thật nên được đánh số `1–4`:
1. `Cài tiện ích trình duyệt`
2. `Đăng nhập hệ thống CTU`
3. `Đồng bộ dữ liệu`
4. `Xem GPA và kế hoạch học tập`

Phía dưới có lối đi phụ: `Không cài được tiện ích? Nhập file JSON`.

### 5.10 Popup extension (US-15)
Kích thước `360 × 480px`, dùng chung tokens từ `packages/ui-tokens`.

```text
+--------------------------------------+
| CTU Planner                  [v0.1]  |
|--------------------------------------|
| Trạng thái CTU     Đã đăng nhập      |
| Lần đồng bộ cuối   13/12/2026 20:10  |
|                                      |
| [         Mở CTU Planner          ]  |  <- nút chính (accent)
| [          Đồng bộ ngay           ]  |  <- nút phụ
|                                      |
|--------------------------------------|
| Quyền riêng tư · Không chính thức    |
+--------------------------------------+
```

### 5.11 Trạng thái rỗng, đang tải, lỗi và dữ liệu cũ
- **Trạng thái rỗng:** Một câu mô tả ngắn + đúng một nút hành động chính mời người dùng bắt đầu. Không dùng hình minh họa trang trí thừa.
- **Đang tải:** Khung giữ chỗ tĩnh (nền raised, không shimmer). Riêng quá trình đồng bộ hiển thị tiến độ từng bước (`Hồ sơ → KHHT → Bảng điểm → Đăng ký`) và báo trạng thái từng bước.
- **Lỗi:** Nêu rõ chuyện gì sai, nguyên nhân khả dĩ và cách xử lý, kèm nút `Thử lại`. Lỗi ở một bước đồng bộ không làm mất dữ liệu các bước đã xong.
- **Dữ liệu cũ:** Luôn hiển thị `Cập nhật lần cuối: dd/mm/yyyy HH:mm` trên top bar.

### 5.12 Ảnh chia sẻ thời khóa biểu (US-17)
- Hai khổ cố định: `1080 × 1350` (tỷ lệ 4:5 cho bài đăng) và `1080 × 1920` (tỷ lệ 9:16 cho story).
- Nội dung: tiêu đề học kỳ, lưới tuần nhiều màu theo mã học phần, tên sản phẩm nhỏ ở góc dưới.
- **Quyền riêng tư:** Mặc định **ẩn** họ tên và MSSV; có công tắc để người dùng tự bật nếu muốn.
- Chọn được giao diện Sáng hoặc Tối độc lập với giao diện app đang dùng; xuất file `.png`.

---

## 6. Landing page (theo `design-taste-frontend`)

- **Khai báo:** `page-type: software`, `site-kind: software`, `kind: software`.
- **Hành động:** Chính `Cài tiện ích cho Chrome`; phụ `Mở ứng dụng web`.
- **Màn hình đầu (Hero):**
  - `h1` nêu rõ loại sản phẩm và người dùng: `GPA, tín chỉ và thời khóa biểu cho sinh viên Đại học Cần Thơ`.
  - Một sự thật cứng ngay trên màn đầu: `Đồng bộ bảng điểm trong một lần bấm, dữ liệu ở lại trên máy bạn`.
  - Hiển thị giao diện thật của ứng dụng dạng HTML sống trong `app-frame` (màn Điểm & GPA hoặc Thời khóa biểu với dữ liệu mẫu ẩn danh), không dùng ảnh dashboard chung chung.
- **Cấu trúc các section (mỗi section cao 1–2 màn hình ở `1440 × 900`, không để tiêu đề section sau ló vào):**
  1. **Hero:** tiêu đề, sự thật cứng, hai nút hành động, `app-frame` sống.
  2. **Cách hoạt động:** 3 bước tuần tự thật (Cài tiện ích → Đăng nhập CTU → Đồng bộ), được đánh số `1–3`.
  3. **Thời khóa biểu (moment):** tương tác đổi nhóm học phần trên lưới tuần có dải 13 ô tiết và phát hiện trùng lịch.
  4. **Quyền riêng tư:** trình bày rõ mô hình local-first, không lưu mật khẩu, chỉ đọc, không máy chủ lưu điểm.
  5. **Kết trang:** lời gọi hành động cài tiện ích.
  - **Footer:** tuyên bố `Không phải sản phẩm chính thức của Trường Đại học Cần Thơ` và liên kết `Chính sách riêng tư`.
- **Trang chính sách riêng tư:** Dùng chung hệ chữ và màu với landing page.
- **Quy tắc bắt buộc khi xây dựng:**
  - Không chú thích (caption) dưới hình/visual; mép trái phải nội dung bằng nhau; hover micro-animation theo hệ motion; hero vào 1 lần (`data-enter`); 1–2 moment; không màu tím; không số liệu hay nhận xét người dùng bịa đặt.
  - Khi build `apps/landing`, chạy đúng quy trình deal và cổng kiểm duyệt `gate.mjs` của `design-taste-frontend` (Node 22+) cho tới khi đạt `GATE: PASS`.

---

## 7. Đối chiếu mặc định chung chung (Review theo `frontend-design`)

Các khuôn mẫu mặc định đã chủ động loại bỏ và lý do:
- **Nền kem + serif lớn + nhấn đất nung:** Không hợp ứng dụng dữ liệu học vụ cần nhìn lâu.
- **Nền đen + nhấn xanh acid / đỏ cam:** Tạo cảm giác công cụ hacker hơn là sổ điểm sinh viên.
- **Lưới card SaaS giống nhau + bóng xám mờ + gradient nền:** Phá nhịp thông tin; thay bằng bố cục bất đối xứng (4 chỉ số gọn + 1 biểu đồ chính + 1 danh sách hẹp; hoặc bảng sổ điểm toàn chiều rộng).
- **Nhãn IN HOA giãn chữ phía trên mọi tiêu đề, chuỗi meta nối bằng `·`, mũi tên `→` sau nút:** Gây nhiễu thị giác; thay bằng sentence case và dấu phẩy hoặc khoảng trắng rõ ràng.
- **Dùng font mono cho mọi nhãn nhỏ:** Ở đây `JetBrains Mono` **chỉ** dùng cho số liệu và mã học phần/nhóm/tiết vì bản chất là dữ liệu bảng điểm — lựa chọn có cơ sở trực tiếp từ mẫu in D5050A0.
- **Màu tím, gradient chuyển sắc, glow, emoji:** Bị cấm hoàn toàn.

**Kiểm tra template:** Nếu thay tên sản phẩm bằng một ứng dụng quản lý công việc khác mà màn hình vẫn thấy khớp thì thiết kế chưa đủ đặc trưng. Đặc trưng giữ cho giao diện này thuộc về sinh viên CTU là: bảng điểm mô phỏng mẫu D5050A0, dải 13 ô tiết, và cột tuần 1–19 trên thời khóa biểu.

---

## 8. Khả năng truy cập & chất lượng

- Độ tương phản văn bản và chữ trên nền accent tối thiểu `4.5:1`.
- Vòng focus bàn phím rõ: `2px solid var(--accent)`, `outline-offset: 2px`, không bị header che.
- Không dùng màu làm tín hiệu duy nhất (trùng lịch có gạch chéo + chữ; thiếu tiên quyết có icon + chữ; trạng thái đạt/chưa có nhãn chữ).
- Vùng chạm trên mobile tối thiểu `44 × 44px`, khoảng cách giữa hai nút tối thiểu `8px`.
- Thứ tự heading tuần tự (`h1 → h2 → h3`), không nhảy cấp; mọi ô nhập có label nhìn thấy được.
- Tôn trọng `prefers-reduced-motion`: tắt mọi chuyển động không thiết yếu, không để nội dung bị ẩn.
- Lưới thời khóa biểu thao tác được bằng phím mũi tên và có chế độ danh sách tương đương cho trình đọc màn hình.

---

## 9. Checklist QA thiết kế

Áp dụng trước khi chốt mỗi giai đoạn và trước khi phát hành:

- [ ] Mọi khoảng cách nằm trên lưới 4px; các phần tử cùng loại có cùng kích thước.
- [ ] Icon, nhãn và số liệu thẳng hàng theo cột; số dùng `tabular-nums` và thống nhất định dạng.
- [ ] Một dải trung tính (graphite), 3 vai chữ, một màu nhấn đạt contrast `≥ 4.5:1`.
- [ ] Không có gradient chuyển sắc, chữ gradient, glow, bóng màu, khối màu trang trí hay màu tím.
- [ ] Không còn emoji nào trong giao diện; chỉ dùng một bộ icon (`lucide`) với một cỡ và nét `1.5`.
- [ ] Font `Be Vietnam Pro` + `JetBrains Mono` (chỉ cho số và mã), weight `400–600`, không nhãn in hoa giãn chữ, không in nghiêng nhấn mạnh.
- [ ] Không dấu chấm than, không dấu chấm cuối chuỗi ngắn, không tiêu đề chào hỏi, không số liệu bịa đặt.
- [ ] Bo góc lồng nhau đúng công thức (`inner = outer - padding`, tối thiểu 4px).
- [ ] Các trạng thái bảng phân biệt rõ: tiêu đề cột, hàng bình thường, hàng đang chọn, focus bàn phím.
- [ ] Mỗi màn hình có đủ trạng thái rỗng, đang tải, lỗi và dấu thời gian cập nhật; số suy ra có nhãn `Ước tính`.
- [ ] Không chuyển động lặp vô nghĩa, không shimmer, không animation thuộc tính layout; hoạt động tốt khi bật `prefers-reduced-motion`.
- [ ] Kiểm tra template: dải 13 ô tiết và cấu trúc sổ điểm hiện diện rõ, không thể nhầm sang ứng dụng khác.
- [ ] Riêng `apps/landing`: đạt `GATE: PASS` từ `design-taste-frontend/scripts/gate.mjs`.

---

## Cập nhật bản thiết kế v2 (Redesign – 21/12/2026)

Các thay đổi đã triển khai trong mã nguồn (chưa commit, bản ổn định cũ được lưu tại nhánh `backup/v0.2.2-stable` / tag `v0.2.2-stable`):

- **Hệ thống 3 lớp Design Tokens (`packages/ui-tokens/tokens.css`)** — dùng chung cho `/`, `/privacy`, và `/app/` (được đồng bộ sang `apps/landing/vendor/tokens.css` khi chạy `scripts/build-pages.mjs`):
  - **Light mode (mặc định):** `#F8FAFC` (canvas), `#FFFFFF` (card/sidebar), `#E2E8F0` (hairline), `#1D4ED8` / `#2563EB` (accent xanh dương CTU).
  - **Dark mode (Carbon-Obsidian):** `#090C12` (canvas), `#121722` (card), `#3B82F6` (accent), có bảng màu badge điểm (`--grade-*-bg/fg`) và pastel học phần (`--pastel-*-bg/border/fg/accent`) theo theme.
  - Đồng bộ chế độ sáng/tối giữa `/`, `/privacy`, và `/app/` qua `localStorage['ctu-planner-theme']`.
- **Typography:** Nạp cục bộ `@fontsource-variable/plus-jakarta-sans` cho toàn bộ UI và `@fontsource/jetbrains-mono` (`tabular-nums`) cho điểm số, tín chỉ, mã HP và giờ học.
- **Chuyển động & Loại bỏ hiệu ứng thừa:**
  - Tích hợp **Lenis** (`lerp: 0.09`, `respectReducedMotion: true`) cho Landing Folio (`/`) và `ReactLenis` trong `/app/` (tự reset cuộn khi đổi tab, gắn `data-lenis-prevent` cho modal/drawer/sidebar).
  - **Gỡ bỏ hoàn toàn** hiệu ứng particle (`particles.tsx` chuyển sang no-op), `SpotlightCard` (bọc thuần), và `BorderBeam` (`null`).
  - `AnimatedProgress` dùng GPU `scaleX`.
- **Shell & Responsive:**
  - **Command Palette (`⌘K` / `Ctrl+K`)** (`CommandPalette.tsx`) nhảy nhanh học phần và thao tác.
  - **Mobile Bottom Navigation (`< 768px`)** 5 tab + More (`≥ 44×44px`), **Mobile Compact Course Cards (`md:hidden`)** trên `GradesView` và `RoadmapView`.
- **Trình bày & Xuất ảnh:**
  - **`SemesterSlideDeckModal`** 5 slide tổng kết học kỳ (`←/→` điều hướng, xuất PNG).
  - **`ShareTimetableModal`** 3 mẫu (*Minimal Clean*, *Carbon Dark*, *Paper Grid*), `1080×1350` và `1080×1920`.
  - **Bộ banner (`docs/banners/ctu-launch/`):** `og-image.png` (`1200×630`, đã gắn vào `og:image`), `minimal-1200x630.png`, `carbon-dark-1080x1350.png`.
- **Quy tắc ngôn ngữ & Copy:** Xóa toàn bộ emoji và nhãn `"AI"` — đổi thành `"Xếp lịch tự động"` và `"Cân bằng tải tín chỉ"`. Giữ nguyên tuyên bố không phải sản phẩm chính thức của Trường Đại học Cần Thơ.
