import { describe, expect, it } from 'vitest';
import {
  parseDanhMucHocPhanJson,
  parseExamScheduleHtml,
  parseHocPhanDaDangKyJson,
  parseInitCalendarJson,
  parsePeriodMask,
  parseQuyDinhDangKyJson,
  parseTuitionJson,
} from './index.js';

describe('CTU dkmhback & exam schedule adapters', () => {
  it('parses CTU 13-char period mask correctly', () => {
    expect(parsePeriodMask('123----------')).toEqual([1, 2, 3]);
    expect(parsePeriodMask('-----6789----')).toEqual([6, 7, 8, 9]);
    expect(parsePeriodMask('---45--------')).toEqual([4, 5]);
  });

  it('parses quydinhdangky and detects open vs locked registration window', () => {
    const sample = {
      code: 200,
      msg: 'ok',
      data: {
        namhoc: 2026,
        hocky: '2',
        quyDinh: [
          {
            leftData: [
              { value: 'Thời gian đăng ký đợt 1' },
              { value: '(30/11/2026 - 13/12/2026)' },
            ],
            rightData: [],
          },
        ],
      },
    };

    const during = parseQuyDinhDangKyJson(sample, new Date(2026, 11, 5));
    expect(during?.academicYear).toBe(2026);
    expect(during?.term).toBe(2);
    expect(during?.isRegistrationOpen).toBe(true);
    expect(during?.registrationWindow).toContain('30/11/2026');

    const after = parseQuyDinhDangKyJson(sample, new Date(2026, 11, 20));
    expect(after?.isRegistrationOpen).toBe(false);
  });

  it('parses initcalendar events and deduplicates weekly slots', () => {
    const sample = {
      code: 200,
      data: {
        data_calendar: [
          {
            dkmh_tu_dien_hoc_phan_ma: 'CT101H',
            dkmh_tu_dien_hoc_phan_ten_vn: 'Toán cho khoa học máy tính',
            dkmh_nhom_hoc_phan_ma: 'M05',
            dkmh_tu_dien_hoc_phan_so_tin_chi: 4,
            dkmh_tu_dien_giang_vien_ten_vn: 'TS. A',
            dkmh_tu_dien_phong_hoc_ten: '304ATL',
            dkmh_thu_trong_tuan_ma: 5,
            dkmh_tu_dien_tiet_hoc_stt: 1,
            dkmh_thoi_khoa_bieu_so_tiet: 3,
            dkmh_thoi_khoa_bieu_tuan_bat_dau: 1,
            dkmh_thoi_khoa_bieu_tuan_ket_thuc: 4,
          },
          {
            dkmh_tu_dien_hoc_phan_ma: 'CT101H',
            dkmh_tu_dien_hoc_phan_ten_vn: 'Toán cho khoa học máy tính',
            dkmh_nhom_hoc_phan_ma: 'M05',
            dkmh_tu_dien_hoc_phan_so_tin_chi: 4,
            dkmh_tu_dien_giang_vien_ten_vn: 'TS. A',
            dkmh_tu_dien_phong_hoc_ten: '304ATL',
            dkmh_thu_trong_tuan_ma: 5,
            dkmh_tu_dien_tiet_hoc_stt: 1,
            dkmh_thoi_khoa_bieu_so_tiet: 3,
            dkmh_thoi_khoa_bieu_tuan_bat_dau: 7,
            dkmh_thoi_khoa_bieu_tuan_ket_thuc: 8,
          },
        ],
      },
    };

    const sections = parseInitCalendarJson(sample, { academicYear: 2026, term: 2 });
    expect(sections).toHaveLength(1);
    expect(sections[0]!.courseCode).toBe('CT101H');
    expect(sections[0]!.meetings).toHaveLength(1);
    expect(sections[0]!.meetings[0]!.periods).toEqual([1, 2, 3]);
    expect(sections[0]!.meetings[0]!.weeks).toEqual([1, 2, 3, 4, 7, 8]);
  });

  it('parses danhmuchocphan open sections with remaining seats and multi-day meetings', () => {
    const sample = {
      code: 200,
      data: {
        data: [
          {
            key: 1,
            dkmh_tu_dien_hoc_phan_ma: 'CT108H',
            dkmh_nhom_hoc_phan_ma: 'M01',
            dkmh_tu_dien_hoc_phan_ten_vn: 'Lập trình hướng đối tượng',
            dkmh_tu_dien_hoc_phan_so_tin_chi: 3,
            dkmh_tu_dien_phong_hoc_ten: '219/DI',
            dkmh_thu_trong_tuan_ma: 3,
            dkmh_tu_dien_giang_vien_ten_vn: 'GV Mẫu',
            dkmh_tu_dien_lop_hoc_phan_si_so: 35,
            si_so_con_lai: 6,
            tiet_hoc: '123----------',
            'tuanhoc-1': 'x',
            'tuanhoc-2': 'x',
          },
          {
            key: 2,
            dkmh_tu_dien_hoc_phan_ma: 'CT108H',
            dkmh_nhom_hoc_phan_ma: 'M01',
            dkmh_tu_dien_hoc_phan_ten_vn: 'Lập trình hướng đối tượng',
            dkmh_tu_dien_hoc_phan_so_tin_chi: 3,
            dkmh_tu_dien_phong_hoc_ten: 'LAB1',
            dkmh_thu_trong_tuan_ma: 5,
            dkmh_tu_dien_giang_vien_ten_vn: 'GV Mẫu',
            dkmh_tu_dien_lop_hoc_phan_si_so: 35,
            si_so_con_lai: 6,
            tiet_hoc: '-----67------',
            'tuanhoc-1': 'x',
          },
        ],
      },
    };

    const open = parseDanhMucHocPhanJson(sample, { academicYear: 2026, term: 2 });
    expect(open).toHaveLength(1);
    expect(open[0]!.capacity).toBe(35);
    expect(open[0]!.remainingSeats).toBe(6);
    expect(open[0]!.enrolled).toBe(29);
    expect(open[0]!.meetings).toHaveLength(2);
    expect(open[0]!.meetings[1]!.periods).toEqual([6, 7]);
  });

  it('parses hocphandadangky nested data.data[].data_nhom_hp[] (registered + all open groups)', () => {
    const sample = {
      code: 200,
      data: {
        data: [
          {
            dkmh_tu_dien_hoc_phan_ma: 'CT101H',
            dkmh_tu_dien_hoc_phan_ten_vn: 'Toán cho khoa học máy tính',
            dkmh_tu_dien_hoc_phan_so_tin_chi: 4,
            dkmh_nhom_hoc_phan_ma: 'M05',
            data_nhom_hp: [
              {
                dkmh_nhom_hoc_phan_ma: 'M05',
                dkmh_tu_dien_lop_hoc_phan_si_so: 40,
                dkmh_tu_dien_lop_hoc_phan_si_so_hien_tai: 34,
                dkmh_tu_dien_lop_hoc_phan_si_so_con_lai: 6,
                data: [
                  {
                    dkmh_tu_dien_hoc_phan_ma: 'CT101H',
                    dkmh_thu_trong_tuan_ma: 5,
                    tiet_hoc: '123----------',
                    dkmh_tu_dien_phong_hoc_ten: '304ATL',
                    tuan_hoc: [1, 2, 3, 4],
                    gv: 'TS. Mẫu A',
                  },
                ],
              },
              {
                dkmh_nhom_hoc_phan_ma: 'M06',
                dkmh_tu_dien_lop_hoc_phan_si_so: 40,
                dkmh_tu_dien_lop_hoc_phan_si_so_hien_tai: 25,
                dkmh_tu_dien_lop_hoc_phan_si_so_con_lai: 15,
                data: [
                  {
                    dkmh_tu_dien_hoc_phan_ma: 'CT101H',
                    dkmh_thu_trong_tuan_ma: 3,
                    tiet_hoc: '-----678-----',
                    dkmh_tu_dien_phong_hoc_ten: '201/DI',
                    tuan_hoc: [1, 2, 3, 4],
                    gv: 'TS. Mẫu B',
                  },
                ],
              },
            ],
          },
        ],
      },
    };
    const res = parseHocPhanDaDangKyJson(sample, { academicYear: 2026, term: 2 });
    expect(res.registered).toHaveLength(1);
    expect(res.registered[0]!.groupCode).toBe('M05');
    expect(res.registered[0]!.remainingSeats).toBe(6);
    expect(res.registered[0]!.meetings[0]!.periods).toEqual([1, 2, 3]);
    expect(res.open).toHaveLength(2);
    expect(res.open[1]!.groupCode).toBe('M06');
    expect(res.open[1]!.remainingSeats).toBe(15);
  });

  it('parses provisional tuition summary', () => {
    const sample = {
      data: {
        danhsachmh: [
          { dkmh_tu_dien_hoc_phan_ten_vn: 'Tổng số tín chỉ', tin_chi_hoc_phi: 12 },
          { dkmh_tu_dien_hoc_phan_ten_vn: 'Tổng cộng', thanh_tien: '15,696,000đ' },
          { dkmh_tu_dien_hoc_phan_ten_vn: 'Phải đóng', thanh_tien: '15,696,000đ' },
        ],
      },
    };
    const tuition = parseTuitionJson(sample, { academicYear: 2026, term: 2 });
    expect(tuition?.totalCredits).toBe(12);
    expect(tuition?.payableAmountText).toBe('15,696,000đ');
  });

  it('parses table#tb_xemlichthi HTML rows (th + 9 tds)', () => {
    const html = `
      <html><body>
        <table id="tb_xemlichthi">
          <tr>
            <th>Stt</th><th>Mã HP</th><th>Tên HP</th><th>Nhóm</th>
            <th>Thời gian</th><th>Giờ BĐ</th><th>Ngày thi</th><th>Tiết BĐ</th><th>Số tiết</th><th>Phòng</th>
          </tr>
          <tr>
            <th>1</th>
            <td>ML016</td>
            <td>Kinh tế chính trị Mác - Lênin</td>
            <td>07</td>
            <td>50</td>
            <td>07:00</td>
            <td>17-11-2026</td>
            <td>1</td>
            <td>3</td>
            <td>202/KH</td>
          </tr>
        </table>
      </body></html>
    `;
    const exams = parseExamScheduleHtml(html, { academicYear: 2026, term: 1 });
    expect(exams).toHaveLength(1);
    expect(exams[0]!.courseCode).toBe('ML016');
    expect(exams[0]!.date).toBe('2026-11-17');
    expect(exams[0]!.time).toBe('07:00');
    expect(exams[0]!.durationMinutes).toBe(50);
    expect(exams[0]!.room).toBe('202/KH');
  });
});
