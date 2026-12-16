const TIMETABLE_ORIGINS = ['https://dkmhfe.ctu.edu.vn/*', 'https://dkmhback.ctu.edu.vn/*'];

function formatDateTime(iso: string | null): string {
  if (!iso) return 'Chưa đồng bộ';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Chưa đồng bộ';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const elVersion = document.getElementById('version')!;
const elCtuStatus = document.getElementById('ctu-status')!;
const elLastSync = document.getElementById('last-sync')!;
const elTtPermStatus = document.getElementById('tt-perm-status')!;
const elFeedback = document.getElementById('feedback')!;
const btnOpenWeb = document.getElementById('btn-open-web') as HTMLButtonElement;
const btnGrantTt = document.getElementById('btn-grant-tt') as HTMLButtonElement;
const btnSync = document.getElementById('btn-sync') as HTMLButtonElement;
const btnExport = document.getElementById('btn-export') as HTMLButtonElement;

function refreshStatus() {
  chrome.runtime.sendMessage({ type: 'POPUP_STATUS' }, (res) => {
    if (!res) return;
    elVersion.textContent = `v${res.version}`;
    if (res.loggedIn) {
      elCtuStatus.textContent = 'Đã đăng nhập';
      elCtuStatus.className = 'value ok';
    } else {
      elCtuStatus.textContent = 'Chưa đăng nhập';
      elCtuStatus.className = 'value warn';
    }
    elLastSync.textContent = formatDateTime(res.lastSyncAt);
    if (res.timetablePermissionGranted) {
      elTtPermStatus.textContent = 'Đã bật';
      elTtPermStatus.className = 'value ok';
      btnGrantTt.hidden = true;
    } else {
      elTtPermStatus.textContent = 'Chưa bật';
      elTtPermStatus.className = 'value warn';
      btnGrantTt.hidden = false;
    }
    btnExport.hidden = !res.hasBundle;
  });
}

function triggerSync() {
  btnSync.disabled = true;
  elFeedback.className = 'feedback';
  elFeedback.textContent = 'Đang đồng bộ dữ liệu từ hệ thống CTU';

  chrome.runtime.sendMessage({ type: 'POPUP_SYNC' }, (res) => {
    btnSync.disabled = false;
    if (!res) {
      elFeedback.className = 'feedback error';
      elFeedback.textContent = 'Không nhận được phản hồi từ tiện ích.';
      return;
    }
    if (res.ok) {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const secCount = res.bundle?.registration?.sections?.length ?? 0;
      const openCount = res.bundle?.openSections?.length ?? 0;
      const examCount = res.bundle?.exams?.length ?? 0;
      const parts = [`Đã đồng bộ lúc ${hh}:${mm}`];
      if (secCount > 0) parts.push(`${secCount} môn TKB`);
      if (openCount > 0) parts.push(`${openCount} nhóm mở`);
      if (examCount > 0) parts.push(`${examCount} lịch thi`);
      elFeedback.textContent = parts.join(' · ');
      refreshStatus();
    } else if (res.code === 'AUTH_REQUIRED') {
      elFeedback.className = 'feedback error';
      elFeedback.textContent = 'Bạn chưa đăng nhập hệ thống CTU. Đang mở trang đăng nhập.';
      chrome.runtime.sendMessage({ type: 'POPUP_OPEN_CTU' });
    } else {
      elFeedback.className = 'feedback error';
      elFeedback.textContent = res.message || 'Không đồng bộ được dữ liệu.';
    }
  });
}

btnOpenWeb.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'POPUP_OPEN_WEB' });
});

btnGrantTt.addEventListener('click', () => {
  chrome.permissions.request({ permissions: ['cookies'], origins: TIMETABLE_ORIGINS }, (granted) => {
    if (granted) {
      elFeedback.className = 'feedback';
      elFeedback.textContent = 'Đã cấp quyền đọc cổng Thời khóa biểu. Đang đồng bộ dữ liệu.';
      refreshStatus();
      triggerSync();
    } else {
      elFeedback.className = 'feedback error';
      elFeedback.textContent = 'Bạn chưa cấp quyền đọc cổng Thời khóa biểu.';
    }
  });
});

btnSync.addEventListener('click', triggerSync);

btnExport.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'POPUP_GET_LAST_BUNDLE' }, (res) => {
    if (!res?.bundle) return;
    const blob = new Blob([JSON.stringify(res.bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `so-diem-sync-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
});

refreshStatus();
