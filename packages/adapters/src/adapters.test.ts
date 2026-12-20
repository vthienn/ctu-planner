import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseSyncBundle } from '@ctu-planner/schema';
import { computeGpaReport } from '@ctu-planner/domain';
import {
  parseGradesTermHtml,
  parsePlanHtml,
  parseProfileHtml,
  parseRegistrationHtml,
  parseTranscriptHtml,
} from './index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(__dirname, '../../../fixtures');

function readFixture(rel: string): string {
  return fs.readFileSync(path.join(fixturesDir, rel), 'utf8');
}

describe('@ctu-planner/adapters — contract tests on anonymized CTU fixtures', () => {
  it('parses profile without leaking sensitive fields', () => {
    const html = readFixture('profile/2026-12.html');
    const student = parseProfileHtml(html);
    expect(student.studentId).toBe('B2500001');
    expect(student.fullName).toBe('Nguyễn Văn An');
    expect(student.classCode).toBe('DI2596A1');
    expect(student.major).toBe('Kỹ thuật phần mềm');
    expect(student.advisorName).toBe('Trần Minh Tâm');
    expect((student as Record<string, unknown>)['dateOfBirth']).toBeUndefined();
    expect((student as Record<string, unknown>)['address']).toBeUndefined();
  });

  it('parses KHHT (27 courses, 70 credits, (*) condition flag)', () => {
    const html = readFixture('plan/2026-12.html');
    const plan = parsePlanHtml(html);
    expect(plan).toHaveLength(27);
    const totalCredits = plan.reduce((s, p) => s + p.credits, 0);
    expect(totalCredits).toBe(70);
    expect(plan.find((p) => p.courseCode === 'QP010E')?.isCondition).toBe(true);
    expect(plan.find((p) => p.courseCode === 'CT054H')?.isCondition).toBe(false);
  });

  it('parses grades page for HK3 2025-2026 and provisional HK1 2026-2027', () => {
    const hk3 = parseGradesTermHtml(readFixture('grades/2026-12-hk3.html'));
    expect(hk3.academicYear).toBe(2025);
    expect(hk3.term).toBe(3);
    expect(hk3.enrollments).toHaveLength(7);
    expect(hk3.official?.termGpa4).toBe(3.81);
    expect(hk3.official?.cumulativeGpa4).toBe(3.38);
    expect(hk3.official?.totalEarnedCredits).toBe(43);

    const hk1 = parseGradesTermHtml(readFixture('grades/2026-12-hk1-current.html'));
    expect(hk1.academicYear).toBe(2026);
    expect(hk1.term).toBe(1);
    expect(hk1.official).toBeUndefined();
    expect(hk1.enrollments.find((e) => e.courseCode === 'CT173H')?.letter).toBe('C');
    expect(hk1.enrollments.find((e) => e.courseCode === 'CT191')?.letter).toBeUndefined();
  });

  it('parses full multi-term D5050A0 transcript and matches official CTU GPA 100%', () => {
    const res = parseTranscriptHtml(readFixture('transcript/2026-12-all.html'));
    expect(res.terms).toHaveLength(3);
    expect(res.terms[0]!.official?.termGpa4).toBe(3.53);
    expect(res.terms[0]!.official?.cumulativeGpa4).toBe(0.0);
    expect(res.terms[0]!.official?.trainingScore).toBe(85);
    expect(res.terms[1]!.official?.termGpa4).toBe(2.96);
    expect(res.terms[2]!.official?.termGpa4).toBe(3.81);
    expect(res.terms[2]!.official?.cumulativeGpa4).toBe(3.38);
    expect(res.terms[2]!.official?.totalEarnedCredits).toBe(43);

    // End-to-end check: parsed transcript -> domain/gpa -> 0 discrepancies!
    const gpa = computeGpaReport(res.terms);
    expect(gpa.discrepancies).toHaveLength(0);
    expect(gpa.cumulativeGpa4).toBe(3.38);
    expect(gpa.totalEarnedCredits).toBe(43);
  });

  it('parses unfinalized HK1 26-27 transcript and omits inProgram (*) flag', () => {
    const res = parseTranscriptHtml(readFixture('transcript/2026-12-hk1-current.html'));
    expect(res.terms).toHaveLength(1);
    const term = res.terms[0]!;
    expect(term.academicYear).toBe(2026);
    expect(term.term).toBe(1);
    expect(term.official).toBeUndefined();
    const graded = term.enrollments.filter((e) => e.letter !== undefined);
    const ungraded = term.enrollments.filter((e) => e.letter === undefined);
    expect(graded).toHaveLength(3);
    expect(ungraded).toHaveLength(4);
    expect(term.enrollments.every((e) => e.inProgram === undefined)).toBe(true);
  });

  it('rejects empty transcript response (< 1KB / missing Mẫu In D5050A0)', () => {
    expect(() => parseTranscriptHtml('<html><head><style>h2{page-break-after:always}</style></head><body></body></html>')).toThrow(
      'TRANSCRIPT_EMPTY_OR_CHANGED'
    );
  });

  it('parses dkmhfe registration timetable with rowspan, 13-char periods, and 19 week columns', () => {
    const reg = parseRegistrationHtml(readFixture('registration/2026-12.html'));
    expect(reg.academicYear).toBe(2026);
    expect(reg.term).toBe(2);
    expect(reg.registeredCredits).toBe(12);
    expect(reg.limitCredits).toBe(12);
    expect(reg.sections.length).toBe(5); // CT101H, CT104H, CT108H, ML018, SHCVHT

    const ct101 = reg.sections.find((s) => s.courseCode === 'CT101H')!;
    expect(ct101.groupCode).toBe('M05');
    expect(ct101.credits).toBe(4);
    expect(ct101.meetings).toHaveLength(2);
    expect(ct101.meetings[0]!.weekday).toBe(5);
    expect(ct101.meetings[0]!.periods).toEqual([1, 2, 3]);
    expect(ct101.meetings[0]!.room).toBe('304ATL');
    expect(ct101.meetings[0]!.weeks).toEqual([1, 2, 3, 4, 7, 8, 9, 10, 11, 12]);

    const ct104 = reg.sections.find((s) => s.courseCode === 'CT104H')!;
    expect(ct104.meetings).toHaveLength(2);
    expect(ct104.meetings[0]!.periods).toEqual([1, 2, 3]);
    expect(ct104.meetings[1]!.periods).toEqual([4, 5]);
  });

  it('sanitizes negative/sentinel examScore (-1), trainingScore (-1), and handles M/I/W special grades without failing SyncBundle validation', () => {
    const padding = ' '.repeat(1100);
    const html = `<html><body>
      <div>Mẫu In D5050A0 ${padding}</div>
      <table>
        <tr><td colspan="9">Mã Số: B2509999 Ngành Công nghệ thông tin Học Kỳ 1</td></tr>
        <tr><td colspan="9">Học Kỳ 1 - Năm Học 25-26 (DI25V7A1)</td></tr>
        <tr>
          <td>FL010H</td><td>Anh văn căn bản 1 (*)</td><td>M01</td><td>4</td>
          <td>-1</td><td>-1</td><td>11.0</td><td>M</td><td>*</td>
        </tr>
        <tr>
          <td>CT101H</td><td>Lập trình căn bản A</td><td>01</td><td>4</td>
          <td>-1</td><td></td><td>8.5</td><td>B+</td><td>*</td>
        </tr>
        <tr>
          <td>CT172H</td><td>Toán rời rạc</td><td>02</td><td>4</td>
          <td>-1</td><td></td><td>-1</td><td>W</td><td></td>
        </tr>
        <tr>
          <td>Tổng số tín chỉ đăng ký</td><td>8</td>
          <td>Điểm T.bình chung học kỳ</td><td>3.50</td>
        </tr>
        <tr>
          <td>Tổng số tín chỉ tích lũy học kỳ</td><td>8</td>
          <td>Điểm T.bình chung tích lũy</td><td>3.50</td>
        </tr>
        <tr>
          <td>Tổng số tín chỉ tích lũy</td><td>8</td>
          <td>Điểm Rèn Luyện -1</td><td></td>
        </tr>
      </table>
    </body></html>`;

    const parsed = parseTranscriptHtml(html);
    expect(parsed.terms).toHaveLength(1);
    const t = parsed.terms[0]!;
    expect(t.enrollments[0]!.examScore).toBeUndefined();
    expect(t.enrollments[0]!.resitScore).toBeUndefined();
    expect(t.enrollments[0]!.score10).toBeUndefined();
    expect(t.enrollments[0]!.specialGrade).toBe('M');
    expect(t.enrollments[1]!.examScore).toBeUndefined();
    expect(t.enrollments[1]!.score10).toBe(8.5);
    expect(t.enrollments[1]!.letter).toBe('B+');
    expect(t.enrollments[2]!.specialGrade).toBe('W');
    expect(t.official?.trainingScore).toBeUndefined();

    const bundleCheck = parseSyncBundle({
      schemaVersion: '1.0',
      source: 'ctu-sync',
      adapterVersions: { transcript: '1.0.1' },
      fetchedAt: new Date().toISOString(),
      terms: parsed.terms,
    });
    expect(bundleCheck.ok).toBe(true);

    const gpa = computeGpaReport(parsed.terms);
    expect(gpa.cumulativeGpa4).toBe(3.5);
    expect(gpa.totalEarnedCredits).toBe(8);
    expect(gpa.discrepancies).toHaveLength(0);
  });
});
