const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function getMonthNameId(month1To12) {
  return MONTHS_ID[month1To12 - 1] || MONTHS[0];
}

export function getDaysInMonth(year, month1To12) {
  return new Date(year, month1To12, 0).getDate();
}

export function getWibNowParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value])
  );

  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const hour = Number(parts.hour === '24' ? '00' : parts.hour);
  const minute = Number(parts.minute);
  const second = Number(parts.second);

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    wibDate: `${parts.year}-${parts.month}-${parts.day}`,
    wibTime: `${String(hour).padStart(2, '0')}:${parts.minute}:${parts.second}`,
  };
}

export function getCountdownToWibMidnight(date = new Date()) {
  const { hour, minute, second } = getWibNowParts(date);
  const elapsed = hour * 3600 + minute * 60 + second;
  const left = Math.max(0, 86400 - elapsed);
  const h = Math.floor(left / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const DEVICE_ID_KEY = 'miaw_device_id';

function getOrCreateDeviceId() {
  if (typeof window === 'undefined') return 'default';
  try {
    let existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 4) return existing;
    const generated =
      typeof window.crypto?.randomUUID === 'function'
        ? window.crypto.randomUUID()
        : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return 'default';
  }
}

async function apiRequest(url, options = {}) {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Id': deviceId,
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const miawApi = {
  getHome: () => apiRequest('/api/home'),
  setMuted: (isMuted) =>
    apiRequest('/api/cat/mute', { method: 'PATCH', body: JSON.stringify({ isMuted }) }),
  feedCat: () => apiRequest('/api/cat/feed', { method: 'POST' }),

  getDailyForm: () => apiRequest('/api/daily-form'),
  submitDailyForm: (payload) =>
    apiRequest('/api/daily-form', { method: 'POST', body: JSON.stringify(payload) }),

  getTasks: ({ year, month } = {}) => {
    const query = year && month ? `?year=${year}&month=${month}` : '';
    return apiRequest(`/api/tasks${query}`);
  },
  createTask: (payload) =>
    apiRequest('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (id, patch) =>
    apiRequest(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteTask: (id) =>
    apiRequest(`/api/tasks/${id}`, { method: 'DELETE' }),

  getNotes: () => apiRequest('/api/notes'),
  createNote: (payload) =>
    apiRequest('/api/notes', { method: 'POST', body: JSON.stringify(payload) }),
  updateNote: (id, patch) =>
    apiRequest(`/api/notes/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteNote: (id) =>
    apiRequest(`/api/notes/${id}`, { method: 'DELETE' }),

  getPushPublicKey: () => apiRequest('/api/push/public-key'),
  subscribePush: (subscription) =>
    apiRequest('/api/push/subscribe', { method: 'POST', body: JSON.stringify({ subscription }) }),
  sendTestPush: () =>
    apiRequest('/api/push/test', { method: 'POST' }),
};
