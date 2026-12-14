# Hướng dẫn đưa mã nguồn lên GitHub Private & Deploy Cloudflare Pages

> Môi trường áp dụng: **Windows PowerShell 5.1** (dùng dấu `;`, không dùng `&&`).
> Domain production dự kiến: `https://ctu-planner.pages.dev` (nếu bạn chọn tên project khác trên Cloudflare Pages, hãy thay biến `PROD_ORIGIN` tương ứng trước khi đóng gói extension).

---

## 1. Khởi tạo & đẩy mã nguồn lên repo GitHub Private

1. Truy cập https://github.com/new và tạo một repository mới:
   - **Repository name:** `ctu-planner` (hoặc tên bạn muốn)
   - **Visibility:** chọn **Private**
   - Không tích chọn *Add a README*, *.gitignore* hay *License* (repo local đã có sẵn).
2. Mở **Windows PowerShell** tại thư mục dự án và chạy lần lượt:

```powershell
Set-Location 'C:\Users\Admin\.gemini\antigravity\scratch\ctu-planner'

# Kiểm tra trạng thái Git (nếu chưa có repo thì chạy: git init)
git status
if ($LASTEXITCODE -ne 0) { git init }

# Đảm bảo không có file nhạy cảm, key hoặc .env nào nằm trong commit
git add -A
git status

# Tạo commit mới nhất (bỏ qua nếu working tree đã sạch)
git commit -m "chore(release): prepare Sổ Điểm Sync & Cloudflare Pages deployment"

# Đổi nhánh chính sang main và gắn remote GitHub Private của bạn
git branch -M main
git remote remove origin 2>$null
git remote add origin https://github.com/<TEN_GITHUB_CUA_BAN>/ctu-planner.git
git push -u origin main
```

---

## 2. Kết nối Cloudflare Pages

1. Đăng nhập https://dash.cloudflare.com → chọn **Workers & Pages** → **Create** → tab **Pages** → **Connect to Git**.
2. Chọn repo private `ctu-planner` vừa đẩy lên.
3. Cấu hình thông số build:
   - **Project name:** `ctu-planner` *(sẽ sinh URL `https://ctu-planner.pages.dev`)*
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Build command:** `pnpm build:pages`
   - **Build output directory:** `dist-pages`
4. Mở mục **Environment variables (Advanced)** và thêm các biến sau:

| Biến môi trường | Giá trị khuyến nghị | Ghi chú |
|---|---|---|
| `NODE_VERSION` | `22` | Node 22 LTS ổn định trên Cloudflare Pages (tương thích hoàn toàn với Vite 6 và pnpm) |
| `PNPM_VERSION` | `10` | Hoặc `12` nếu Cloudflare build image đã hỗ trợ; nếu báo lỗi corepack với pnpm 12 hãy đặt `10` |
| `VITE_EXTENSION_IDS` | *(để trống ở lần deploy đầu)* | Sau khi upload tiện ích lên Edge/Chrome Store và nhận Extension ID 32 ký tự, quay lại điền tại đây rồi bấm **Retry deployment** |

> **Lưu ý về cấu trúc URL sau khi deploy:**
> - `https://ctu-planner.pages.dev/` → Trang giới thiệu (`apps/landing/index.html`)
> - `https://ctu-planner.pages.dev/privacy` → Chính sách quyền riêng tư song ngữ (`apps/landing/privacy.html`) — dùng URL này để điền vào mục **Privacy Policy URL** trên Edge Add-ons & Chrome Web Store.
> - `https://ctu-planner.pages.dev/app/` → Ứng dụng web CTU Planner (`apps/web/dist`).

---

## 3. Cập nhật `VITE_EXTENSION_IDS` & đóng gói lại extension khi đổi domain

### Khi bạn đã có Extension ID từ Edge Add-ons (và sau đó là Chrome Web Store)
1. Vào **Cloudflare Pages** → Project `ctu-planner` → **Settings** → **Environment variables**.
2. Đặt:
   - Chỉ có Edge: `VITE_EXTENSION_IDS=<EDGE_EXTENSION_ID>`
   - Có cả Edge & Chrome: `VITE_EXTENSION_IDS=<EDGE_EXTENSION_ID>,<CHROME_EXTENSION_ID>`
3. Vào tab **Deployments** → bấm **Retry deployment** ở bản mới nhất để Vite nhúng `VITE_EXTENSION_IDS` vào bundle web.

### Khi bạn đổi domain khác `https://ctu-planner.pages.dev`
Chạy lại lệnh đóng gói prod trên PowerShell với biến `PROD_ORIGIN` mới:

```powershell
Set-Location 'C:\Users\Admin\.gemini\antigravity\scratch\ctu-planner'
$env:PROD_ORIGIN = 'https://ten-mien-that-cua-ban.pages.dev'
pnpm package:extension
```

### Lưu khóa phát triển local (tùy chọn cho dev)
Nếu muốn giữ cố định Extension ID khi phát triển ở chế độ Load unpacked (dev build), đặt chuỗi public key (base64, 1 dòng) vào file:
`%USERPROFILE%\.so-diem-sync-keys\public.key`

Tuyệt đối **không** sao chép private key hoặc file `.pem` vào trong thư mục repo Git.
