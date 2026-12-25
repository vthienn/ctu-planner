# Hướng dẫn đưa Website lên Cloudflare Pages & gắn Tên miền riêng (Custom Domain)

> Tài liệu này được viết theo dạng tổng quát để bạn có thể tự triển khai bất kỳ website tĩnh / SPA nào (HTML, React, Vite, Vue, Next.js static, Astro...) lên **Cloudflare Pages** (miễn phí, không giới hạn băng thông) và gắn tên miền riêng có HTTPS tự động.
>
> Các chỗ đặt trong ngoặc nhọn như `<ten-mien-cua-ban.com>` hoặc `<ten-project>` là phần bạn thay bằng thông tin thật của mình.

---

## Phần 1: Chuẩn bị

1. **Tài khoản Cloudflare (miễn phí):** Đăng ký tại https://dash.cloudflare.com/sign-up
2. **Mã nguồn website:**
   - Nếu deploy tự động: cần tài khoản **GitHub** (https://github.com) đã chứa repo code (Public hay Private đều được).
   - Nếu deploy thủ công (không dùng Git): chỉ cần thư mục đã build sẵn (ví dụ `dist/`, `build/`, `out/` hoặc thư mục chứa `index.html`).
3. **Tên miền riêng (tùy chọn):** Đã mua từ bất kỳ nhà cung cấp nào (Namecheap, Porkbun, GoDaddy, Cloudflare Registrar, Tenten, Mắt Bão, PA Việt Nam...). Nếu chưa có tên miền riêng, Cloudflare vẫn cấp miễn phí đường dẫn `https://<ten-project>.pages.dev`.

---

## Phần 2: Đưa website lên Cloudflare Pages

Chọn **Cách A** (khuyên dùng — tự động cập nhật web mỗi khi bạn sửa code) hoặc **Cách B** (nhanh gọn — kéo thả thư mục).

### Cách A: Kết nối từ GitHub (Tự động deploy)

1. Đăng nhập https://dash.cloudflare.com.
2. Ở menu bên trái, chọn **Workers & Pages** → bấm **Create** → chọn tab **Pages** → chọn **Connect to Git**.
3. Đăng nhập & cấp quyền cho tài khoản GitHub của bạn, sau đó chọn repository `<ten-repo>` muốn đưa lên web.
4. Điền cấu hình build:
   - **Project name:** `<ten-project>` *(sẽ tạo link tạm `https://<ten-project>.pages.dev`)*
   - **Production branch:** `main` *(hoặc nhánh chính của repo)*
   - **Framework preset:** Chọn framework bạn dùng (Vite, React, Vue, Astro...) hoặc để `None` nếu tự nhập lệnh.
   - **Build command:** Lệnh build của dự án *(ví dụ: `npm run build` hoặc `pnpm build`; để trống nếu là HTML/CSS/JS thuần)*.
   - **Build output directory:** Thư mục đầu ra sau khi build *(thường là `dist`, `build`, `out`, hoặc `/` nếu là HTML thuần)*.
5. *(Nếu cần)* Mở **Environment variables (Advanced)** để khai báo phiên bản Node hoặc biến môi trường:
   - `NODE_VERSION` = `22` *(khuyên dùng bản LTS ổn định)*
   - `PNPM_VERSION` = `10` *(nếu dự án dùng pnpm)*
6. Bấm **Save and Deploy** và chờ khoảng 1–3 phút. Khi hiện trạng thái **Success**, truy cập thử `https://<ten-project>.pages.dev` để kiểm tra.

### Cách B: Upload trực tiếp không cần Git (Direct Upload)

1. Vào **Workers & Pages** → **Create** → tab **Pages** → chọn **Upload assets**.
2. Đặt tên **Project name** (`<ten-project>`) → bấm **Create project**.
3. Kéo thả toàn bộ thư mục build (hoặc file `.zip` chứa `index.html` ở cấp ngoài cùng) vào ô tải lên.
4. Bấm **Deploy site** → web sẽ online ngay sau vài giây tại `https://<ten-project>.pages.dev`.

---

## Phần 3: Gắn tên miền riêng (Custom Domain)

> Nếu bạn mua tên miền **trực tiếp trên Cloudflare Registrar**, bỏ qua **Bước 1** và làm thẳng từ **Bước 2**.

### Bước 1: Chuyển quản lý DNS tên miền về Cloudflare

1. Tại trang chủ Cloudflare Dashboard, bấm **Add a domain** (hoặc **Onboard a domain**).
2. Nhập tên miền gốc của bạn, ví dụ `<ten-mien-cua-ban.com>` *(không gõ `https://` hay `www.`)* → chọn **Quick scan for DNS records** → **Continue**.
3. Ở màn hình chọn gói, kéo xuống chọn gói **Free (\$0)** → **Continue**.
4. Cloudflare sẽ cung cấp **2 địa chỉ Nameserver**, có dạng:
   - `xxx.ns.cloudflare.com`
   - `yyy.ns.cloudflare.com`
5. Mở trang quản trị tại nơi bạn đã mua tên miền (Tenten, Mắt Bão, Namecheap, Porkbun, GoDaddy...):
   - Tìm mục **Nameservers / DNS / Đổi DNS**.
   - Chuyển sang chế độ **Custom DNS / Tự nhập Nameserver**.
   - Xóa các nameserver cũ và dán đúng 2 nameserver của Cloudflare ở trên → bấm **Lưu (Save)**.
6. Quay lại Cloudflare bấm **Check nameservers now**.
   - Thời gian cập nhật DNS thường mất từ **5 phút đến 2 giờ** (tối đa 24 giờ tùy nhà cung cấp).
   - Khi Cloudflare gửi email hoặc hiện chữ **Active** cạnh tên miền là thành công.

### Bước 2: Trỏ tên miền vào Project Cloudflare Pages

1. Vào **Workers & Pages** → bấm vào project `<ten-project>` bạn vừa deploy ở Phần 2.
2. Chọn tab **Custom domains** → bấm **Set up a custom domain**.
3. Nhập tên miền bạn muốn dùng:
   - Tên miền chính: `<ten-mien-cua-ban.com>`
   - Hoặc tên miền phụ (subdomain): `app.<ten-mien-cua-ban.com>`
4. Bấm **Continue**. Cloudflare sẽ tự hiển thị bản ghi `CNAME` cần tạo (trỏ về `<ten-project>.pages.dev`).
5. Bấm **Activate domain**.
6. Chờ 1–5 phút để Cloudflare tự cấp chứng chỉ **SSL/TLS (HTTPS)** miễn phí. Khi trạng thái chuyển sang **Active**, bạn có thể vào thẳng `https://<ten-mien-cua-ban.com>`.

### Bước 3: (Tùy chọn) Chuyển hướng `www` về tên miền chính

Nếu muốn người dùng gõ `www.<ten-mien-cua-ban.com>` tự động chuyển về `https://<ten-mien-cua-ban.com>`:

1. Trong tab **Custom domains** của project Pages, thêm thêm một domain nữa là `www.<ten-mien-cua-ban.com>` và bấm **Activate domain**.
2. Vào phần quản lý tên miền `<ten-mien-cua-ban.com>` trên Cloudflare → menu trái chọn **Rules** → **Redirect Rules** → **Create rule**:
   - **Rule name:** `Redirect www to apex`
   - **When incoming requests match:** Custom filter expression → `Hostname` `equals` `www.<ten-mien-cua-ban.com>`
   - **Type:** Dynamic
   - **Expression:** `concat("https://<ten-mien-cua-ban.com>", http.request.uri.path)`
   - **Status code:** `301`
   - Tích chọn **Preserve query string** → bấm **Deploy**.

---

## Phần 4: Cấu hình khuyên dùng & Xử lý lỗi thường gặp

### 1. Bật HTTPS chuẩn (tránh lỗi vòng lặp chuyển hướng)
- Vào tên miền trên Cloudflare → **SSL/TLS** → **Overview** → chọn chế độ **Full (strict)**.
- Vào **SSL/TLS** → **Edge Certificates** → bật **Always Use HTTPS**.

### 2. Chống lỗi 404 khi tải lại trang con (dành cho SPA: React / Vite / Vue)
Tạo file `_redirects` nằm trong thư mục build (ví dụ `public/_redirects` với Vite):

```text
/* /index.html 200
```

### 3. Tránh trình duyệt lưu cache bản `index.html` cũ sau mỗi lần deploy
Tạo file `_headers` nằm trong thư mục build (ví dụ `public/_headers`):

```text
/
  Cache-Control: no-cache, no-store, must-revalidate
/index.html
  Cache-Control: no-cache, no-store, must-revalidate
/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

### 4. Bảng xử lý nhanh các lỗi hay gặp

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Trạng thái **Pending Nameserver Update** kéo dài | Chưa tắt DNSSEC ở nhà cung cấp tên miền cũ, hoặc nhập sai tên NS | Tắt **DNSSEC** tại nơi mua tên miền, kiểm tra lại đúng 2 dòng NS của Cloudflare |
| Lỗi **ERR_TOO_MANY_REDIRECTS** | Đang để chế độ SSL là `Flexible` | Vào **SSL/TLS → Overview** đổi sang **Full (strict)** |
| Vào link con rồi bấm F5 bị **404 Not Found** | Thiếu cấu hình fallback cho Single Page App | Thêm file `_redirects` (`/* /index.html 200`) rồi deploy lại |
| Build lỗi trên Cloudflare dù máy Windows chạy bình thường | Linux phân biệt hoa/thường tên file, hoặc lệch phiên bản Node/pnpm | Kiểm tra lại hoa/thường trong `import`, đặt `NODE_VERSION=22` trong Environment variables |
| Đã deploy bản mới nhưng trình duyệt vẫn hiện bản cũ | Cache trình duyệt hoặc thiếu header `no-cache` cho `index.html` | Bấm `Ctrl + Shift + R` để tải cứng và bổ sung file `_headers` ở trên |

---

## Checklist hoàn tất

- [ ] Truy cập `https://<ten-project>.pages.dev` hiển thị đúng giao diện, không lỗi console.
- [ ] Tên miền `<ten-mien-cua-ban.com>` đã báo **Active** trong mục **Custom domains**.
- [ ] Mở `https://<ten-mien-cua-ban.com>` có biểu tượng ổ khóa HTTPS hợp lệ.
- [ ] Thử gõ `http://` và `www.` đều tự động chuyển sang địa chỉ `https://` chuẩn.
- [ ] Thử F5 ở một trang con bất kỳ không bị lỗi 404.
