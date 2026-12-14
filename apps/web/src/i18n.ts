import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  vi: {
    translation: {
      appName: 'CTU Planner',
      unofficial: 'Không phải sản phẩm chính thức của Trường Đại học Cần Thơ',
      nav: {
        overview: 'Tổng quan',
        grades: 'Điểm & GPA',
        progress: 'Tiến trình học tập',
        roadmap: 'Kế hoạch học tập',
        timetable: 'Thời khóa biểu',
        reminders: 'Nhắc lịch',
        data: 'Dữ liệu & Quyền riêng tư',
        more: 'Thêm',
      },
      actions: {
        syncData: 'Đồng bộ dữ liệu',
        syncing: 'Đang đồng bộ dữ liệu',
        syncedAt: 'Đã đồng bộ lúc {{time}}',
        lastUpdated: 'Cập nhật lần cuối: {{time}}',
        notSynced: 'Chưa đồng bộ',
        loadDemo: 'Dùng dữ liệu mẫu ẩn danh',
        importJson: 'Nhập file JSON',
        exportJson: 'Xuất dữ liệu JSON',
        importHtml: 'Nhập bảng điểm HTML',
        deleteAll: 'Xóa toàn bộ dữ liệu',
        retry: 'Thử lại',
        cancel: 'Hủy',
        confirmSync: 'Đồng ý và đồng bộ',
        resetSim: 'Đặt lại giả định',
        saveScenario: 'Lưu phương án',
        duplicate: 'Nhân bản',
        compare: 'So sánh phương án',
        exportIcs: 'Xuất lịch .ics',
        exportShareImage: 'Xuất ảnh TKB',
        printPdf: 'In báo cáo PDF',
      },
      badges: {
        estimate: 'Ước tính',
        projected: 'Dự kiến',
        provisional: 'Chưa chốt',
        finalized: 'Đã chốt',
        conditionNote: 'Không tính vào TB tích lũy',
      },
      warnings: {
        draftRegulations:
          'Ước tính — bảng quy chế đang dùng bản nháp, chưa đối chiếu văn bản hiện hành của trường.',
        notLoggedIn:
          'Bạn chưa đăng nhập hệ thống quản lý đào tạo. Mở trang CTU, đăng nhập rồi bấm Thử lại.',
        emptyData:
          'Chưa có dữ liệu học tập. Đồng bộ từ hệ thống CTU, nhập file JSON hoặc dùng dữ liệu mẫu ẩn danh để bắt đầu.',
      },
      theme: {
        light: 'Sáng',
        dark: 'Tối',
        system: 'Theo hệ thống',
      },
    },
  },
  en: {
    translation: {
      appName: 'CTU Planner',
      unofficial: 'Not an official product of Can Tho University',
      nav: {
        overview: 'Overview',
        grades: 'Grades & GPA',
        progress: 'Study progress',
        roadmap: 'Study plan',
        timetable: 'Timetable',
        reminders: 'Reminders',
        data: 'Data & privacy',
        more: 'More',
      },
      actions: {
        syncData: 'Sync data',
        syncing: 'Syncing data',
        syncedAt: 'Synced at {{time}}',
        lastUpdated: 'Last updated: {{time}}',
        notSynced: 'Not synced yet',
        loadDemo: 'Load anonymized sample',
        importJson: 'Import JSON',
        exportJson: 'Export JSON',
        importHtml: 'Import HTML transcript',
        deleteAll: 'Delete all data',
        retry: 'Try again',
        cancel: 'Cancel',
        confirmSync: 'Agree and sync',
        resetSim: 'Reset assumptions',
        saveScenario: 'Save scenario',
        duplicate: 'Duplicate',
        compare: 'Compare scenarios',
        exportIcs: 'Export .ics calendar',
        exportShareImage: 'Export timetable image',
        printPdf: 'Print PDF report',
      },
      badges: {
        estimate: 'Estimate',
        projected: 'Projected',
        provisional: 'Provisional',
        finalized: 'Finalized',
        conditionNote: 'Excluded from cumulative GPA',
      },
      warnings: {
        draftRegulations:
          'Estimate — regulation table is a draft and has not been verified against official university documents.',
        notLoggedIn:
          'You are not signed in to the CTU portal. Sign in on the CTU page, then click Try again.',
        emptyData:
          'No academic data yet. Sync from CTU, import a JSON file, or load the anonymized sample to begin.',
      },
      theme: {
        light: 'Light',
        dark: 'Dark',
        system: 'System',
      },
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: 'vi',
  fallbackLng: 'vi',
  interpolation: { escapeValue: false },
});

export default i18n;
