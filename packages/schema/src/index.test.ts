import { describe, expect, it } from 'vitest';
import { parseSyncBundle, termKey, compareTermRef, formatTermLabel } from './index.js';

describe('@ctu-planner/schema', () => {
  it('validates a well-formed SyncBundle v1.0', () => {
    const res = parseSyncBundle({
      schemaVersion: '1.0',
      source: 'ctu-sync',
      adapterVersions: { transcript: '1.0.0' },
      fetchedAt: '2026-12-13T13:10:00.000Z',
      student: {
        studentId: 'B2500001',
        fullName: 'Nguyễn Văn An',
        classCode: 'DI2596A1',
        major: 'Kỹ thuật phần mềm',
        cohort: '51 (2025)',
        faculty: 'Trường CNTT&TT',
      },
      terms: [],
    });
    expect(res.ok).toBe(true);
  });

  it('rejects unsupported major schemaVersion', () => {
    const res = parseSyncBundle({
      schemaVersion: '2.0',
      source: 'import',
      adapterVersions: {},
      fetchedAt: '2026-12-13T13:10:00.000Z',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain('schemaVersion');
    }
  });

  it('rejects invalid letter grade or score out of range', () => {
    const res = parseSyncBundle({
      schemaVersion: '1.0',
      source: 'manual',
      adapterVersions: {},
      fetchedAt: '2026-12-13T13:10:00.000Z',
      terms: [
        {
          academicYear: 2026,
          term: 1,
          enrollments: [
            {
              courseCode: 'CT053H',
              courseName: 'Xác suất thống kê',
              credits: 3,
              groupCode: 'M04',
              isCondition: false,
              score10: 11,
            },
          ],
        },
      ],
    });
    expect(res.ok).toBe(false);
  });

  it('formats and compares TermRef', () => {
    expect(termKey({ academicYear: 2025, term: 3 })).toBe('2025-T3');
    expect(compareTermRef({ academicYear: 2025, term: 2 }, { academicYear: 2025, term: 3 })).toBeLessThan(0);
    expect(formatTermLabel({ academicYear: 2025, term: 3 }, 'vi')).toBe('Học kỳ 3, 2025–2026');
    expect(formatTermLabel({ academicYear: 2026, term: 1 }, 'en')).toBe('Semester 1, 2026–2027');
  });
});
