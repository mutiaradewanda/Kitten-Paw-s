import { getWibNowParts, miawApi } from '../api.js';

const SENT_NOTIFS_KEY = 'miaw_sent_os_notifs_v1';

let swRegistrationPromise = null;

export function addDaysIso(isoDate, days) {
  if (typeof isoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null);
  }
  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register('/sw.js')
      .catch(() => null);
  }
  return swRegistrationPromise;
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function syncPushSubscription() {
  if (getNotificationPermission() !== 'granted') return false;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
  try {
    const reg = await registerServiceWorker();
    if (!reg || !reg.pushManager) return false;
    const { enabled, publicKey } = await miawApi.getPushPublicKey();
    if (!enabled || !publicKey) return false;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }
    await miawApi.subscribePush(sub.toJSON());
    return true;
  } catch {
    return false;
  }
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  await registerServiceWorker();
  const result = await window.Notification.requestPermission();
  if (result === 'granted') {
    await syncPushSubscription();
  }
  return result;
}

function loadSentMap() {
  try {
    const raw = window.localStorage.getItem(SENT_NOTIFS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveSentMap(map) {
  try {
    // Keep only recent entries to avoid unbounded localStorage growth
    const entries = Object.entries(map).slice(-60);
    window.localStorage.setItem(SENT_NOTIFS_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage errors
  }
}

export async function showSystemNotification(title, body, tag) {
  if (!isNotificationSupported() || window.Notification.permission !== 'granted') {
    return false;
  }

  const options = {
    body,
    icon: '/icon.svg',
    badge: '/paw-badge.png',
    tag,
    renotify: false,
  };

  try {
    const reg = await registerServiceWorker();
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, options);
      return true;
    }
  } catch {
    // Fall back to window.Notification below
  }

  try {
    new window.Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

/**
 * Evaluates and fires OS-level notifications when permission is granted:
 * 1. H-1 reminder for any active task whose deadline is tomorrow (WIB).
 * 2. 21:00 WIB reminder if the user has not submitted the daily form today.
 */
export async function checkAndSendReminders({ notifications = [], formState = null } = {}) {
  if (getNotificationPermission() !== 'granted') return;

  const wib = getWibNowParts();
  const tomorrowIso = addDaysIso(wib.wibDate, 1);
  const sentMap = loadSentMap();
  let changed = false;

  // 1. H-1 task deadline notifications
  for (const task of notifications) {
    if (!task || task.deadlineDate !== tomorrowIso) continue;
    const key = `h1:${task.id}:${task.deadlineDate}`;
    if (sentMap[key]) continue;

    const timeText = task.deadlineTime ? ` pukul ${task.deadlineTime} WIB` : '';
    const shown = await showSystemNotification(
      `Miaw! Besok deadline "${task.title}"~`,
      `Jangan lupa ya, tugas ini jatuh tempo besok (${task.deadlineDate}${timeText}). Semangat selesaikan!`,
      key
    );
    if (shown) {
      sentMap[key] = Date.now();
      changed = true;
    }
  }

  // 2. Daily form reminder at/after 21:00 WIB if 0 submissions today
  if (formState && wib.hour >= 21) {
    const submissionsToday = formState.submissionsToday ?? (formState.submittedToday ? 1 : 0);
    if (submissionsToday === 0) {
      const formKey = `form21:${wib.wibDate}`;
      if (!sentMap[formKey]) {
        const shown = await showSystemNotification(
          'Miaw, bagaimana hari ini? Beri makan aku dong~',
          'Kamu belum isi Form Harian hari ini nih. Yuk isi sebelum 00:00 WIB biar aku dapat +1 makanan!',
          formKey
        );
        if (shown) {
          sentMap[formKey] = Date.now();
          changed = true;
        }
      }
    }
  }

  if (changed) {
    saveSentMap(sentMap);
  }
}
