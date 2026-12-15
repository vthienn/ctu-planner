# Notes for Store Reviewers — Sổ Điểm Sync

Please paste or adapt the text below into the **"Notes for certification"** (Microsoft Edge Partner Center) or **"Reviewer notes / Test instructions"** (Chrome Web Store) field.

---

## Reviewer Overview

Thank you for reviewing **Sổ Điểm Sync** (So Diem Sync).

1. **Independent & Unofficial Tool:**
   This extension is an independent student utility and is **not an official product of Can Tho University**. Clear disclaimers are shown in the store listing, extension popup footer, landing page header/footer, and privacy policy.

2. **Strictly Read-Only & Local-First:**
   - The extension never asks for, reads, or stores passwords, cookies, or login tokens.
   - It only reads academic pages (`hindex.php`, `sindex.php?mID=S101`, `qldiem/codes/index.php?mID=101`, `qldiem/codes/HamInBangDiemSinhVien.php`, `qldiem/codes/index.php?mID=201`, and `htql/sv/sinhvien/lichthi/xemlichthi`) on `https://dkmh.ctu.edu.vn/*`, plus optional read-only timetable/course-group APIs on `https://dkmhfe.ctu.edu.vn/*` and `https://dkmhback.ctu.edu.vn/*` (only if the user explicitly grants optional host permissions via the popup button), when the user clicks **Sync** while already signed in to their own student session.
   - All parsed data stays locally in the user's browser (`chrome.storage.local` in the extension, `IndexedDB` in the companion web app). Zero data is transmitted to any external server.

3. **How to Test Without a Can Tho University Student Account:**
   Because the university portal (`https://dkmh.ctu.edu.vn`) requires real student credentials from Can Tho University, reviewers cannot log in to the portal directly. You can verify the extension and the full companion web app end-to-end as follows:
   - **Step 1 (Extension Popup):** Click the **Sổ Điểm Sync** toolbar icon. Confirm it displays:
     - Status: `Chưa đăng nhập` (Not logged in) when no CTU session is active.
     - Footer disclaimer: `Không phải sản phẩm chính thức của Trường Đại học Cần Thơ.`
     - Clicking **Mở ứng dụng web đi kèm** opens `https://ctu-planner.pages.dev/app/`.
     - Clicking **Đồng bộ ngay** while logged out gracefully displays an auth-required message and opens the official CTU login page without crashing or requesting credentials inside the extension.
   - **Step 2 (Companion Web App Full Flow):** On `https://ctu-planner.pages.dev/app/`:
     - Click **"Dùng dữ liệu mẫu ẩn danh (KTPM K51)"** (Load anonymized sample data) on the onboarding screen (or inside **Dữ liệu & quyền riêng tư**).
     - Explore all features with anonymized sample data: Overview GPA chart, Grades & What-If GPA simulator, Target GPA calculator, Credit Progress, Study Plan roadmap, and Timetable builder with conflict detection.
   - **Step 3 (Origin & Permission Verification):**
     - `manifest.json` requests only `storage` and host permission `https://dkmh.ctu.edu.vn/*`, with `optional_host_permissions` for `https://dkmhfe.ctu.edu.vn/*` and `https://dkmhback.ctu.edu.vn/*` (requested only on explicit user click), and `externally_connectable` restricted strictly to `https://ctu-planner.pages.dev/*`.
     - No content scripts, no `tabs` permission, no remote code, no analytics.

4. **Contact:**
   If you need any clarification or a short screen recording of a live authenticated sync on `dkmh.ctu.edu.vn`, please contact: `thienb2505072@student.ctu.edu.vn`.
