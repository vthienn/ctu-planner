# CTU Planner & Sổ Điểm Sync — Brand & Design System Guidelines

> **Positioning:** *Academic Precision SaaS* — Công cụ kế hoạch học tập, mô phỏng GPA và thời khóa biểu cục bộ (local-first) dành cho sinh viên Trường Đại học Cần Thơ (CTU).
> **Disclaimer bắt buộc:** *Không phải sản phẩm chính thức của Trường Đại học Cần Thơ / Not an official product of Can Tho University.*

---

## 1. Brand Voice & Copywriting Rules (`brand`)

1. **Rõ ràng, đi thẳng vào nghiệp vụ học vụ CTU:**
   - Dùng đúng thuật ngữ sinh viên CTU quen thuộc: *Bảng điểm D5050A0*, *Học phần điều kiện `(*)`*, *GDTC (4 học phần)*, *Kế hoạch học tập (KHHT)*, *Tín chỉ tích lũy*, *ĐTB học kỳ / ĐTB tích lũy thang 4.00*.
2. **Không dùng văn phong cường điệu hay nhãn "AI":**
   - **Cấm tuyệt đối:** Emoji trong giao diện (`✨`, `🎓`, `🔥`, `🚀`), từ `"AI"` cho thuật toán xếp lịch/cân bằng tải (dùng chuẩn: **`Xếp lịch tự động`**, **`Cân bằng tải tín chỉ`**), dấu chấm cuối tiêu đề `H1/H2`, các câu sáo rỗng kiểu *"tất cả trong một nơi duy nhất"*.
   - Mọi biểu tượng đều dùng **SVG `Lucide`** nét mảnh (`stroke-width: 1.65–1.8`).
3. **Song ngữ hoàn chỉnh (`VI | EN`):**
   - Tiếng Việt là mặc định; Tiếng Anh dịch chuẩn thuật ngữ đại học (*Cumulative GPA*, *Earned Credits*, *Condition Courses `(*)`*, *Prerequisite*, *Course Registration*).

---

## 2. Three-Layer Token Architecture (`design-system`)

Nguồn sự thật duy nhất nằm tại `packages/ui-tokens/tokens.css` (dùng chung cho `/`, `/privacy` và `/app/`):

1. **Layer 1 — Primitive Tokens (`--p-*`):**
   - Slate & Obsidian neutrals (`--p-slate-50` .. `--p-obsidian-950`)
   - CTU Royal Blue (`--p-blue-50` .. `--p-blue-700`)
   - Semantic scales: Emerald, Amber, Coral/Red, Lavender, Rose, Teal
2. **Layer 2 — Semantic Tokens (`--bg-*`, `--text-*`, `--accent*`, `--positive*`, `--warning*`, `--negative*`):**
   - **Light Mode (Default):** Canvas `#F8FAFC`, Inset Surface `#FFFFFF`, Hairline `#E2E8F0`, Primary Ink `#0F172A`, Accent `#1D4ED8 → #2563EB`.
   - **Dark Mode (Carbon-Obsidian Redesign):** Canvas `#090C12`, Sidebar/Shell `#0D1119`, Card `#121722`, Raised `#19202E`, Hairline `rgba(255, 255, 255, 0.075)`, Primary Ink `#F1F5F9`, Secondary `#94A3B8`, Accent `#3B82F6 → #2563EB`, kèm bộ **Dark Pastel** độ bão hòa kiểm soát (nền pha `14%–18%` trên nền `#121722`, chữ pastel sáng đạt tương phản WCAG AA `≥ 4.5:1`).
3. **Layer 3 — Component Tokens (`--shell-*`, `--card-*`, `--pill-*`, `--grade-*`, `--course-*`):**
   - Badge điểm chữ (`A`, `B+`, `B`, `C+`, `C`, `D+`, `D`, `F`, `M`), thẻ môn học Pastel 6 nhóm, thanh điều hướng, bảng dữ liệu `tabular-nums`, và preset xuất ảnh TKB.

---

## 3. Typography & Numeric Discipline

- **UI & Display:** `Plus Jakarta Sans Variable` (`@fontsource-variable/plus-jakarta-sans`), fallback `Be Vietnam Pro`, `system-ui`.
- **Mã học phần, Điểm số, Tín chỉ, Tiết học, Ngày giờ:** `JetBrains Mono` (`@fontsource/jetbrains-mono`) + `font-variant-numeric: tabular-nums` bắt buộc trên mọi con số để thẳng cột tuyệt đối.

---

## 4. Motion & Smooth Scroll Discipline (`lenis`, `ui-ux-pro-max`)

- **Lenis Smooth Scroll:** `lerp: 0.09`, `anchors: { offset: -88 }` trên Folio `/` & `/privacy`; `ReactLenis` trên vùng cuộn chính của `/app/` kèm `data-lenis-prevent` cho Modal, Drawer, Command Palette, Dropdown và `lenis.reset()` khi đổi tab.
- **GPU-only Animations:** Chỉ animate `transform` (`translate3d`, `scale`, `scaleX`) và `opacity`. Không dùng particle bay nền, không dùng particle bắn khi click, không dùng viền sáng bám chuột (`SpotlightCard`).
- **Accessibility:** Tôn trọng `prefers-reduced-motion` và công tắc `Giảm chuyển động` trong Cài đặt.
