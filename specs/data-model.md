# Data model – schema v1

Hợp đồng giữa Extension và Web. Mỗi gói dữ liệu truyền đi là một `SyncBundle`. Thay đổi phá vỡ → tăng `schemaVersion` major. Web phải từ chối bundle có major không hỗ trợ và báo người dùng cập nhật extension.

```ts
type SyncBundle = {
  schemaVersion: "1.0";
  source: "ctu-sync" | "import" | "manual";
  adapterVersions: Record<string, string>;   // vd { grades: "1.0.2" }
  fetchedAt: string;                          // ISO 8601
  student?: Student;
  plan?: PlanEntry[];                         // KHHT toàn khóa
  terms?: TermResult[];                       // điểm theo học kỳ
  registration?: Registration;                // đăng ký học kỳ hiện tại
  openSections?: Section[];                   // nhóm đang mở (khi có)
  curriculum?: Curriculum;                    // khung CTĐT (khi có)
  exams?: Exam[];
  warnings?: { step: string; message: string }[]; // bước lấy lỗi/thiếu
};

type Student = {
  studentId: string;         // MSSV, vd B2500001
  fullName: string;
  classCode: string;         // DI2596A1
  major: string;             // ngành, vd "Kỹ thuật phần mềm"
  programName?: string;      // đầy đủ từ bảng điểm: "… (chương trình chất lượng cao)"
  cohort: string;            // "51 (2025)"
  faculty: string;
  advisorName?: string;
  // KHÔNG có: ngày sinh, địa chỉ, SĐT, thông tin gia đình
};

type TermRef = { academicYear: number; term: 1 | 2 | 3 };  // academicYear = năm bắt đầu (2026 = 2026-2027); term 3 = học kỳ hè

type PlanEntry = TermRef & {
  courseCode: string; courseName: string; credits: number;
  isCondition: boolean;       // tên có hậu tố (*)
};

type Course = {
  code: string; name: string; credits: number;
  isCondition: boolean;       // cột "Điều kiện" = x hoặc (*)
  category?: string;          // nhóm học phần (từ CTĐT)
  prerequisites?: string[]; corequisites?: string[]; // mã HP
};

type Enrollment = {
  courseCode: string; courseName: string; credits: number;
  groupCode: string;          // M02, A03, 082
  isCondition: boolean;
  letter?: "A"|"B+"|"B"|"C+"|"C"|"D+"|"D"|"F";   // cột Q/Đổi
  examScore?: number;         // cột Thi (lần 1)
  resitScore?: number;        // cột L2 (thi lại)
  score10?: number;           // cột T.Hợp (điểm tổng hợp cuối), thang 10
  inProgram?: boolean;        // dấu * trên bảng điểm: thuộc chương trình đào tạo
  counted?: boolean;          // cột Tích lũy (*) ở trang Xem điểm học kỳ
  source?: "transcript" | "term-page";   // nguồn dòng này
};

type TermResult = TermRef & {
  enrollments: Enrollment[];
  official?: {                // chỉ có khi học kỳ đã chốt
    registeredCredits: number; termGpa4: number;
    earnedTermCredits: number; cumulativeGpa4: number;
    totalEarnedCredits: number; trainingScore?: number; trainingLabel?: string; // vd "Tốt"
  };
};

type MeetingTime = {
  weekday: 2|3|4|5|6|7|8;     // 8 = Chủ nhật
  periods: number[];          // 1..13, parse từ chuỗi 13 ký tự
  room: string;               // "304ATL", "LAB3", "220/DI"
  weeks: number[];            // 1..19, parse từ 19 ô 'x'
};

type Section = TermRef & {
  courseCode: string; courseName: string; credits: number;
  groupCode: string;
  instructor?: string;
  meetings: MeetingTime[];
  capacity?: number; enrolled?: number;
  status?: "registered" | "pending" | "demand" | "open";
};

type Registration = TermRef & {
  registeredCredits: number; limitCredits?: number;
  sections: Section[];
};

type Curriculum = {
  program: string; totalCreditsRequired: number;
  groups: { id: string; name: string; requiredCredits: number; courseCodes: string[]; electiveRule?: string }[];
  courses: Course[];
};

type Exam = TermRef & { courseCode: string; date: string; startPeriod?: number; time?: string; room?: string };
```

## Lưu trữ web (IndexedDB)
| Store | Khóa | Ghi chú |
|---|---|---|
| `meta` | `key` | `consent{ version, grantedAt, persist }`, `lastSyncAt` |
| `student`, `plan`, `terms`, `registration`, `curriculum`, `exams`, `sections` | tự nhiên | thay thế theo bundle mới |
| `scenarios` | `id` | phương án TKB: `{ id, name, termRef, picks:[{courseCode, groupCode}], prefs, createdAt }` |
| `whatif` | `termKey` | điểm dự kiến + thành phần điểm |
| `settings` | `key` | override config quy chế |

## Config quy chế (`config/regulations.v1.json`)
```jsonc
{
  "version": "2026-12-draft",
  "verified": false,                       // true khi đã đối chiếu văn bản chính thức
  "grading": [
    { "min": 9.0, "letter": "A",  "gpa4": 4.0 },
    { "min": 8.0, "letter": "B+", "gpa4": 3.5 },
    { "min": 7.0, "letter": "B",  "gpa4": 3.0 },
    { "min": 6.5, "letter": "C+", "gpa4": 2.5 },
    { "min": 5.5, "letter": "C",  "gpa4": 2.0 },
    { "min": 5.0, "letter": "D+", "gpa4": 1.5 },
    { "min": 4.0, "letter": "D",  "gpa4": 1.0 },
    { "min": 0.0, "letter": "F",  "gpa4": 0.0 }
  ],
  "passMin10": 4.0,
  "classification": [                      // đã xác nhận qua ghi chú bảng điểm (mẫu D5050A0)
    { "minGpa4": 3.60, "name": "Xuất sắc" },
    { "minGpa4": 3.20, "name": "Giỏi" },
    { "minGpa4": 2.50, "name": "Khá" },
    { "minGpa4": 2.00, "name": "Trung bình" }
  ],
  "gpaRules": {
    "excludeCategories": ["GDTC"],
    "includeConditionCoursesInTermGpa": true,  // đã xác minh: HK1 3.53, HK2 2.96, HK3 3.81
    "includeConditionCoursesInCumulativeGpa": false, // đã xác minh: học phần (*) bị loại khỏi ĐTB tích lũy nhưng vẫn cộng tín chỉ tích lũy (0.00 / 2.96 / 3.38)
    "conditionMarker": "name-suffix:(*)",    // nhận diện bằng hậu tố "(*)" trong tên học phần
    "rounding": "half-up-2dp",
    "retakePolicy": "latest"               // chưa xác minh
  },
  "creditLimits": { "min": null, "max": null, "summerMax": null } // điền theo quy chế
}
```
Quy tắc: web hiển thị cảnh báo "Quy chế chưa xác minh" khi `verified=false`.

## Ánh xạ nguồn → schema
| Schema | Trang CTU | Ghi chú parse |
|---|---|---|
| `Student` | `hindex.php` | đọc thẻ "THÔNG TIN SINH VIÊN" + "Cố Vấn Học Tập" |
| `PlanEntry` | `ctdt/codes/sindex.php` | bảng KHHT; `(*)` → `isCondition` |
| `TermResult.enrollments` | **Bảng điểm cá nhân** `HamInBangDiemSinhVien.php` (POST `rdoInDiem=rdoInTatCa`) | nguồn chính; cột Thi/L2/T.Hợp/Q-Đổi/* → `examScore`/`resitScore`/`score10`/`letter`/`inProgram` |
| `TermResult.enrollments` (dự phòng) | `qldiem/codes/index.php` | POST `cmbKhoaHoc=%`, `cmbHocKy=%` hoặc từng kỳ; dùng khi bản in lỗi |
| `TermResult.official` | trang "Xem điểm học kỳ" (`qldiem`) | hàng "Tổng số tín chỉ đăng ký", "Điểm trung bình học kỳ"… – bản in KHÔNG có các dòng này |
| `Registration`, `Section` | `dkmhfe.ctu.edu.vn` (SPA) | ưu tiên API JSON nếu có; fallback DOM `.ant-table` |
| `MeetingTime.periods` | cột "Tiết học" | chuỗi 13 ký tự; ký tự ≠ `-` tại vị trí i → tiết i+1 |
| `MeetingTime.weeks` | 19 ô tuần | ô có `x` → tuần tương ứng |
