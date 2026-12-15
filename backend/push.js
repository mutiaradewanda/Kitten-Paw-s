import { sendNotification, setVapidDetails } from 'web-push';
import { addDaysIso, getWibParts } from './wib.js';

export function getVapidConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:miaw-companion@example.com').trim();
  const enabled = Boolean(publicKey && privateKey);
  return { enabled, publicKey, privateKey, subject };
}

function configureWebPush() {
  const { enabled, publicKey, privateKey, subject } = getVapidConfig();
  if (!enabled) return false;
  setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export async function sendPushToUserSubscriptions(db, userId, payload) {
  if (!configureWebPush()) {
    return { sent: 0, configured: false };
  }

  const rows = await db.all(
    'SELECT id, endpoint, subscription_json FROM push_subscriptions WHERE user_id = ?',
    [userId]
  );

  let sent = 0;
  const serialized = JSON.stringify(payload);
  for (const row of rows) {
    try {
      const sub = JSON.parse(row.subscription_json);
      await sendNotification(sub, serialized);
      sent += 1;
    } catch (err) {
      const status = err?.statusCode;
      if (status === 404 || status === 410) {
        await db.run('DELETE FROM push_subscriptions WHERE id = ?', [row.id]);
      } else {
        console.error('Push send error:', err?.message || err);
      }
    }
  }
  return { sent, configured: true };
}

/**
 * Checks all subscribed devices and sends Web Push notifications for:
 * 1. Tasks with deadline tomorrow (H-1 in WIB).
 * 2. Daily form reminder at/after 21:00 WIB if 0 submissions today.
 */
export async function runScheduledPushReminders(db, nowDate = new Date()) {
  if (!configureWebPush()) {
    return { configured: false, h1Sent: 0, form21Sent: 0 };
  }

  const wib = getWibParts(nowDate);
  const tomorrowIso = addDaysIso(wib.wibDate, 1);

  const subUsers = await db.all('SELECT DISTINCT user_id FROM push_subscriptions');
  let h1Sent = 0;
  let form21Sent = 0;

  for (const { user_id: userId } of subUsers) {
    // 1. H-1 task deadlines
    const h1Tasks = await db.all(
      `SELECT id, title, deadline_date, deadline_time
       FROM tasks
       WHERE user_id = ? AND status != 'Selesai' AND deadline_date = ?`,
      [userId, tomorrowIso]
    );

    for (const task of h1Tasks) {
      const logKey = `h1:${userId}:${task.id}:${task.deadline_date}`;
      const alreadySent = await db.get('SELECT log_key FROM sent_push_logs WHERE log_key = ?', [logKey]);
      if (alreadySent) continue;

      const timeText = task.deadline_time ? ` pukul ${task.deadline_time} WIB` : '';
      const res = await sendPushToUserSubscriptions(db, userId, {
        title: `Miaw! Besok deadline "${task.title}"~`,
        body: `Jangan lupa ya, tugas ini jatuh tempo besok (${task.deadline_date}${timeText}). Semangat selesaikan!`,
        tag: logKey,
        url: '/',
      });
      if (res.sent > 0) {
        await db.run('INSERT INTO sent_push_logs (log_key) VALUES (?)', [logKey]);
        h1Sent += res.sent;
      }
    }

    // 2. 21:00 WIB daily form reminder if 0 submissions today
    if (wib.hour >= 21) {
      const formLogKey = `form21:${userId}:${wib.wibDate}`;
      const alreadySentForm = await db.get('SELECT log_key FROM sent_push_logs WHERE log_key = ?', [formLogKey]);
      if (!alreadySentForm) {
        const countRow = await db.get(
          'SELECT COUNT(*) AS count FROM daily_forms WHERE user_id = ? AND wib_date = ?',
          [userId, wib.wibDate]
        );
        if (Number(countRow?.count || 0) === 0) {
          const res = await sendPushToUserSubscriptions(db, userId, {
            title: 'Miaw, bagaimana hari ini? Beri makan aku dong~',
            body: 'Kamu belum isi Form Harian hari ini nih. Yuk isi sebelum 00:00 WIB biar aku dapat +1 makanan!',
            tag: formLogKey,
            url: '/',
          });
          if (res.sent > 0) {
            await db.run('INSERT INTO sent_push_logs (log_key) VALUES (?)', [formLogKey]);
            form21Sent += res.sent;
          }
        }
      }
    }
  }

  return { configured: true, wibDate: wib.wibDate, wibTime: wib.wibTime, h1Sent, form21Sent };
}
