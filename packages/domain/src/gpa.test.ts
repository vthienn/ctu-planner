import { describe, expect, it } from 'vitest';
import type { TermResult } from '@ctu-planner/schema';
import { computeGpaReport } from './gpa.js';

const REAL_CTU_3_TERMS: TermResult[] = [
  {
    academicYear: 2025,
    term: 1,
    enrollments: [
      { courseCode: 'FL010H', courseName: 'Nghe nói và ngữ âm thực hành (*)', credits: 4, groupCode: 'M11', isCondition: true, score10: 8.7, letter: 'B+' },
      { courseCode: 'FL011H', courseName: 'Đọc hiểu (*)', credits: 3, groupCode: 'M11', isCondition: true, score10: 7.5, letter: 'B' },
      { courseCode: 'FL012H', courseName: 'Viết (*)', credits: 3, groupCode: 'M11', isCondition: true, score10: 9.0, letter: 'A' },
      { courseCode: 'FL013H', courseName: 'Ngữ pháp ứng dụng (*)', credits: 2, groupCode: 'M11', isCondition: true, score10: 7.5, letter: 'B' },
      { courseCode: 'FL014H', courseName: 'Kỹ năng thuyết trình (*)', credits: 3, groupCode: 'M11', isCondition: true, score10: 9.0, letter: 'A' },
      { courseCode: 'SHCVHT', courseName: 'Cố vấn học tập sinh hoạt lớp', credits: 0, groupCode: '534', isCondition: false },
    ],
    official: {
      registeredCredits: 15,
      termGpa4: 3.53,
      earnedTermCredits: 15,
      cumulativeGpa4: 0.0,
      totalEarnedCredits: 15,
      trainingScore: 85,
      trainingLabel: 'Tốt',
    },
  },
  {
    academicYear: 2025,
    term: 2,
    enrollments: [
      { courseCode: 'CT005H', courseName: 'Nền tảng công nghệ số', credits: 4, groupCode: 'M05', isCondition: false, score10: 6.7, letter: 'C+' },
      { courseCode: 'CT052H', courseName: 'Đại số tuyến tính và hình học', credits: 3, groupCode: 'M02', isCondition: false, score10: 9.8, letter: 'A' },
      { courseCode: 'CT100H', courseName: 'Kỹ năng học đại học', credits: 2, groupCode: 'M02', isCondition: false, score10: 7.5, letter: 'B' },
      { courseCode: 'ML014', courseName: 'Triết học Mác - Lênin', credits: 3, groupCode: '31', isCondition: false, score10: 6.6, letter: 'C+' },
      { courseCode: 'SHCVHT', courseName: 'Cố vấn học tập sinh hoạt lớp', credits: 0, groupCode: '105', isCondition: false },
    ],
    official: {
      registeredCredits: 12,
      termGpa4: 2.96,
      earnedTermCredits: 12,
      cumulativeGpa4: 2.96,
      totalEarnedCredits: 27,
      trainingScore: 82,
      trainingLabel: 'Tốt',
    },
  },
  {
    academicYear: 2025,
    term: 3,
    enrollments: [
      { courseCode: 'CT051H', courseName: 'Vi - Tích phân', credits: 4, groupCode: 'M02', isCondition: false, score10: 9.0, letter: 'A' },
      { courseCode: 'CT054H', courseName: 'Lập trình căn bản A', credits: 4, groupCode: 'M02', isCondition: false, score10: 9.2, letter: 'A' },
      { courseCode: 'QP010E', courseName: 'Giáo dục quốc phòng và An ninh 1 (*)', credits: 2, groupCode: 'A03', isCondition: true, score10: 10.0, letter: 'A' },
      { courseCode: 'QP011E', courseName: 'Giáo dục quốc phòng và An ninh 2 (*)', credits: 2, groupCode: 'A03', isCondition: true, score10: 9.1, letter: 'A' },
      { courseCode: 'QP012', courseName: 'Giáo dục quốc phòng và An ninh 3 (*)', credits: 2, groupCode: 'A01', isCondition: true, score10: 8.6, letter: 'B+' },
      { courseCode: 'QP013', courseName: 'Giáo dục quốc phòng và An ninh 4 (*)', credits: 2, groupCode: 'A01', isCondition: true, score10: 7.4, letter: 'B' },
      { courseCode: 'SHCVHT', courseName: 'Cố vấn học tập sinh hoạt lớp', credits: 0, groupCode: '103', isCondition: false },
    ],
    official: {
      registeredCredits: 16,
      termGpa4: 3.81,
      earnedTermCredits: 16,
      cumulativeGpa4: 3.38,
      totalEarnedCredits: 43,
      trainingScore: 96,
    },
  },
];

describe('domain/gpa — CTU regression', () => {
  it('matches official CTU term GPA, cumulative GPA, and earned credits across all 3 terms with 0 discrepancies', () => {
    const report = computeGpaReport(REAL_CTU_3_TERMS);

    expect(report.terms[0]!.termGpa4).toBe(3.53);
    expect(report.terms[0]!.cumulativeGpa4).toBe(0.0);
    expect(report.terms[0]!.totalEarnedCredits).toBe(15);

    expect(report.terms[1]!.termGpa4).toBe(2.96);
    expect(report.terms[1]!.cumulativeGpa4).toBe(2.96);
    expect(report.terms[1]!.totalEarnedCredits).toBe(27);

    // 67.5 / 20 = 3.375 -> 3.38 half-up
    expect(report.terms[2]!.termGpa4).toBe(3.81);
    expect(report.terms[2]!.cumulativeGpa4).toBe(3.38);
    expect(report.terms[2]!.totalEarnedCredits).toBe(43);

    expect(report.cumulativeGpa4).toBe(3.38);
    expect(report.totalEarnedCredits).toBe(43);
    expect(report.classification.name).toBe('Giỏi');
    expect(report.discrepancies).toHaveLength(0);
  });

  it('supports what-if simulation on ungraded courses in provisional term', () => {
    const withCurrent: TermResult[] = [
      ...REAL_CTU_3_TERMS,
      {
        academicYear: 2026,
        term: 1,
        enrollments: [
          { courseCode: 'CT053H', courseName: 'Xác suất thống kê', credits: 3, groupCode: 'M04', isCondition: false, score10: 7.6, letter: 'B' },
          { courseCode: 'CT173H', courseName: 'Kiến trúc máy tính', credits: 3, groupCode: 'M01', isCondition: false, score10: 5.5, letter: 'C' },
          { courseCode: 'CT177H', courseName: 'Cấu trúc dữ liệu', credits: 3, groupCode: 'M02', isCondition: false, score10: 8.5, letter: 'B+' },
          { courseCode: 'CT191', courseName: 'Luật CNTT', credits: 1, groupCode: 'M02', isCondition: false },
          { courseCode: 'ML016', courseName: 'Kinh tế chính trị', credits: 2, groupCode: '07', isCondition: false },
        ],
      },
    ];

    const base = computeGpaReport(withCurrent);
    expect(base.hasSimulation).toBe(false);
    expect(base.terms[3]!.isProvisional).toBe(true);

    const sim = computeGpaReport(withCurrent, {
      whatIf: {
        '2026-T1:CT191': { score10: 9.2 },
        '2026-T1:ML016': { letter: 'A' },
      },
    });
    expect(sim.hasSimulation).toBe(true);
    expect(sim.simulatedCount).toBe(2);
    expect(sim.cumulativeGpa4).toBeGreaterThan(base.cumulativeGpa4);
  });

  it('excludes F grades from cumulative GPA while keeping F in term GPA (matches CTU official 5-term transcript)', () => {
    const termsWithF: TermResult[] = [
      {
        academicYear: 2024,
        term: 2,
        enrollments: [
          { courseCode: 'KL001E', courseName: 'Pháp luật đại cương', credits: 2, groupCode: '01', isCondition: false, score10: 7.4, letter: 'B' },
          { courseCode: 'KT052H', courseName: 'Xác suất thống kê', credits: 2, groupCode: '01', isCondition: false, score10: 6.1, letter: 'C' },
          { courseCode: 'KT101H', courseName: 'Toán kinh tế', credits: 3, groupCode: '01', isCondition: false, score10: 2.5, letter: 'F' },
          { courseCode: 'ML014', courseName: 'Triết học Mác - Lênin', credits: 3, groupCode: '01', isCondition: false, score10: 6.6, letter: 'C+' },
          { courseCode: 'XH028', courseName: 'Xã hội học đại cương', credits: 2, groupCode: '01', isCondition: false, score10: 8.5, letter: 'B+' },
        ],
        official: { registeredCredits: 12, termGpa4: 2.04, earnedTermCredits: 9, cumulativeGpa4: 2.72, totalEarnedCredits: 9 },
      },
      {
        academicYear: 2024,
        term: 3,
        enrollments: [
          { courseCode: 'KT106H', courseName: 'Quản trị học', credits: 3, groupCode: '01', isCondition: false, score10: 5.0, letter: 'D+' },
          { courseCode: 'KT119', courseName: 'Phương pháp tư duy', credits: 2, groupCode: '01', isCondition: false, score10: 8.6, letter: 'B+' },
          { courseCode: 'QP010E', courseName: 'GDQP 1 (*)', credits: 2, groupCode: '01', isCondition: true, score10: 9.2, letter: 'A' },
          { courseCode: 'QP011E', courseName: 'GDQP 2 (*)', credits: 2, groupCode: '01', isCondition: true, score10: 8.3, letter: 'B+' },
          { courseCode: 'QP012', courseName: 'GDQP 3 (*)', credits: 2, groupCode: '01', isCondition: true, score10: 7.7, letter: 'B' },
          { courseCode: 'QP013', courseName: 'GDQP 4 (*)', credits: 2, groupCode: '01', isCondition: true, score10: 8.4, letter: 'B+' },
        ],
        official: { registeredCredits: 13, termGpa4: 3.04, earnedTermCredits: 13, cumulativeGpa4: 2.57, totalEarnedCredits: 22 },
      },
      {
        academicYear: 2025,
        term: 1,
        enrollments: [
          { courseCode: 'KT103H', courseName: 'Kinh tế vi mô', credits: 3, groupCode: '01', isCondition: false, score10: 7.5, letter: 'B' },
          { courseCode: 'KT107H', courseName: 'Marketing căn bản', credits: 3, groupCode: '01', isCondition: false, score10: 8.6, letter: 'B+' },
          { courseCode: 'KT110H', courseName: 'Thống kê trong kinh doanh', credits: 3, groupCode: '01', isCondition: false, score10: 5.7, letter: 'C' },
          { courseCode: 'ML016', courseName: 'Kinh tế chính trị Mác - Lênin', credits: 2, groupCode: '01', isCondition: false, score10: 9.0, letter: 'A' },
          { courseCode: 'TC003', courseName: 'Taekwondo 1 (*)', credits: 1, groupCode: '01', isCondition: true, score10: 9.3, letter: 'A' },
        ],
        official: { registeredCredits: 12, termGpa4: 3.05, earnedTermCredits: 12, cumulativeGpa4: 2.78, totalEarnedCredits: 34 },
      },
    ];

    const report = computeGpaReport(termsWithF);
    expect(report.terms[0]!.termGpa4).toBe(2.04);
    expect(report.terms[0]!.cumulativeGpa4).toBe(2.72);
    expect(report.terms[1]!.cumulativeGpa4).toBe(2.57);
    expect(report.terms[2]!.cumulativeGpa4).toBe(2.78);
    expect(report.discrepancies).toHaveLength(0);
  });

  it('flags discrepancy when official GPA diverges > 0.01', () => {
    const altered: TermResult[] = [
      {
        ...REAL_CTU_3_TERMS[1]!,
        official: { ...REAL_CTU_3_TERMS[1]!.official!, termGpa4: 3.1 },
      },
    ];
    const report = computeGpaReport(altered);
    expect(report.discrepancies.length).toBeGreaterThan(0);
  });
});
