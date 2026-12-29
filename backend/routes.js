import { getWibParts, isValidIsoDate, isValidTime24 } from './wib.js';
import { getVapidConfig, runScheduledPushReminders, sendPushToUserSubscriptions } from './push.js';

const VALID_MASUK_KULIAH = new Set(['Ya', 'Libur']);
const VALID_ADA_TUGAS = new Set(['Tidak ada', 'Tugas teori', 'Laprak', 'Isi sendiri']);
const VALID_TASK_STATUS = new Set(['Belum', 'Proses', 'Selesai']);
const DAILY_FORM_LIMIT = 5;

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body || '{}');
      } catch {
        throw new Error('INVALID_JSON');
      }
    }
    return req.body && typeof req.body === 'object' ? req.body : {};
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 64 * 1024) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function formatCatState(row) {
  return {
    foodStock: row.food_stock,
    isMuted: Boolean(row.is_muted),
    lastFedAt: row.last_fed_at || null,
  };
}

function formatTask(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    deadlineDate: row.deadline_date,
    deadlineTime: row.deadline_time || null,
    status: row.status,
    source: row.source,
    createdAt: row.created_at,
  };
}

function formatDailyForm(row) {
  if (!row) return null;
  let tasks = [];
  if (row.tasks_json) {
    try {
      const parsed = JSON.parse(row.tasks_json);
      if (Array.isArray(parsed)) tasks = parsed;
    } catch {
      tasks = [];
    }
  }
  if (tasks.length === 0 && row.ada_tugas !== 'Tidak ada' && row.deadline_date) {
    tasks = [{
      title: row.ada_tugas === 'Isi sendiri' ? (row.custom_tugas || '') : row.ada_tugas,
      deadlineDate: row.deadline_date,
    }];
  }
  return {
    id: row.id,
    wibDate: row.wib_date,
    masukKuliah: row.masuk_kuliah,
    adaTugas: row.ada_tugas,
    customTugas: row.custom_tugas || '',
    deadlineDate: row.deadline_date || null,
    tasks,
    createdAt: row.created_at,
  };
}

function formatNote(row) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    wibDate: row.wib_date,
    createdAt: row.created_at,
  };
}

function resolveUserId(req) {
  const raw = req.headers['x-device-id'];
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (cleaned.length >= 4) return cleaned;
  }
  return 'default';
}

async function getOrCreateCatRow(db, userId) {
  let row = await db.get('SELECT * FROM user_cat_states WHERE user_id = ?', [userId]);
  if (!row) {
    await db.run(
      'INSERT INTO user_cat_states (user_id, food_stock, is_muted, last_fed_at) VALUES (?, 1, 0, NULL)',
      [userId]
    );
    row = await db.get('SELECT * FROM user_cat_states WHERE user_id = ?', [userId]);
  }
  return row;
}

/**
 * Handles all /api/* HTTP routes against SQLite or Supabase PostgreSQL.
 */
export async function handleApiRequest(req, res, db) {
  const url = new URL(req.url, 'http://localhost');
  const { pathname, searchParams } = url;

  if (!pathname.startsWith('/api/')) {
    return false;
  }

  try {
    const wib = getWibParts();
    const userId = resolveUserId(req);

    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, {
        status: 'ok',
        db: db.kind || 'sqlite',
        wibDate: wib.wibDate,
        wibTime: wib.wibTime,
      });
      return true;
    }

    // Home state: cat food stock, mute, WIB time, and active task deadline notifications
    if (req.method === 'GET' && pathname === '/api/home') {
      const catRow = await getOrCreateCatRow(db, userId);
      const pendingTasks = await db.all(
        `SELECT * FROM tasks
         WHERE user_id = ? AND status != 'Selesai'
         ORDER BY deadline_date ASC, COALESCE(deadline_time, '23:59') ASC, id ASC`,
        [userId]
      );

      const nowTime = wib.wibTime.slice(0, 5);
      const notifications = pendingTasks.map((t) => {
        const isOverdue =
          t.deadline_date < wib.wibDate ||
          (t.deadline_date === wib.wibDate && Boolean(t.deadline_time) && t.deadline_time < nowTime);
        const isToday = t.deadline_date === wib.wibDate;
        return {
          id: t.id,
          title: t.title,
          deadlineDate: t.deadline_date,
          deadlineTime: t.deadline_time || null,
          status: t.status,
          urgency: isOverdue ? 'overdue' : isToday ? 'today' : 'upcoming',
        };
      });

      sendJson(res, 200, {
        wibDate: wib.wibDate,
        wibTime: wib.wibTime,
        catState: formatCatState(catRow),
        notifications,
      });
      return true;
    }

    // Mute toggle for cat sound
    if (req.method === 'PATCH' && pathname === '/api/cat/mute') {
      await getOrCreateCatRow(db, userId);
      const body = await readJsonBody(req);
      const isMuted = body.isMuted ? 1 : 0;
      await db.run('UPDATE user_cat_states SET is_muted = ? WHERE user_id = ?', [isMuted, userId]);
      const updated = await db.get('SELECT * FROM user_cat_states WHERE user_id = ?', [userId]);
      sendJson(res, 200, { catState: formatCatState(updated) });
      return true;
    }

    // Feed the cat using 1 portion of food stock
    if (req.method === 'POST' && pathname === '/api/cat/feed') {
      const catRow = await getOrCreateCatRow(db, userId);
      if (!catRow || catRow.food_stock <= 0) {
        sendJson(res, 400, { error: 'Makanan kucing habis! Isi Form Harian untuk mendapatkan makanan kucing.' });
        return true;
      }

      const fedAt = `${wib.wibDate} ${wib.wibTime} WIB`;
      await db.run(
        'UPDATE user_cat_states SET food_stock = food_stock - 1, last_fed_at = ? WHERE user_id = ?',
        [fedAt, userId]
      );
      const updated = await db.get('SELECT * FROM user_cat_states WHERE user_id = ?', [userId]);
      sendJson(res, 200, { catState: formatCatState(updated) });
      return true;
    }

    // Daily check-in form (up to 5 submissions per WIB day per device, resets at 00:00 WIB)
    if (pathname === '/api/daily-form') {
      if (req.method === 'GET') {
        const wibDate = searchParams.get('date') && isValidIsoDate(searchParams.get('date'))
          ? searchParams.get('date')
          : wib.wibDate;
        const rows = await db.all(
          'SELECT * FROM daily_forms WHERE user_id = ? AND wib_date = ? ORDER BY id DESC',
          [userId, wibDate]
        );
        const submissionsToday = rows.length;
        sendJson(res, 200, {
          wibDate,
          wibTime: wib.wibTime,
          dailyLimit: DAILY_FORM_LIMIT,
          submissionsToday,
          remainingToday: Math.max(0, DAILY_FORM_LIMIT - submissionsToday),
          submittedToday: submissionsToday >= DAILY_FORM_LIMIT,
          submission: formatDailyForm(rows[0] || null),
          submissions: rows.map(formatDailyForm),
          nextResetWib: '00:00 WIB',
        });
        return true;
      }

      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const targetDate = body.wibDate && isValidIsoDate(body.wibDate) ? body.wibDate : wib.wibDate;
        const countRow = await db.get(
          'SELECT COUNT(*) AS count FROM daily_forms WHERE user_id = ? AND wib_date = ?',
          [userId, targetDate]
        );
        const countToday = Number(countRow?.count || 0);
        if (countToday >= DAILY_FORM_LIMIT) {
          sendJson(res, 409, {
            error: `Form harian sudah mencapai batas ${DAILY_FORM_LIMIT} kali hari ini. Form akan reset otomatis pukul 00.00 WIB.`,
          });
          return true;
        }

        const masukKuliah = body.masukKuliah;
        const adaTugas = body.adaTugas;
        const customTugas = typeof body.customTugas === 'string' ? body.customTugas.trim() : '';
        const deadlineDate = typeof body.deadlineDate === 'string' ? body.deadlineDate.trim() : '';
        const deadlineTime = typeof body.deadlineTime === 'string' ? body.deadlineTime.trim() : '';

        if (!VALID_MASUK_KULIAH.has(masukKuliah)) {
          sendJson(res, 400, { error: 'Pilih jawaban untuk pertanyaan "Hari ini masuk kuliah?".' });
          return true;
        }
        if (!VALID_ADA_TUGAS.has(adaTugas)) {
          sendJson(res, 400, { error: 'Pilih jawaban untuk pertanyaan "Apakah hari ini ada tugas?".' });
          return true;
        }

        const normalizedTasks = [];
        if (adaTugas !== 'Tidak ada') {
          if (Array.isArray(body.tasks)) {
            if (body.tasks.length === 0 || body.tasks.length > 20) {
              sendJson(res, 400, { error: 'Tambahkan antara 1 hingga 20 tugas.' });
              return true;
            }
            for (const item of body.tasks) {
              const title = typeof item?.title === 'string' ? item.title.trim() : '';
              const itemDeadline = typeof item?.deadlineDate === 'string' ? item.deadlineDate.trim() : '';
              const itemTime = typeof item?.deadlineTime === 'string' ? item.deadlineTime.trim() : '';
              if (!title || title.length > 80) {
                sendJson(res, 400, { error: 'Isi nama tugas Anda (maksimal 80 karakter).' });
                return true;
              }
              if (!isValidIsoDate(itemDeadline)) {
                sendJson(res, 400, { error: 'Pilih tanggal deadline tugas yang valid (YYYY-MM-DD).' });
                return true;
              }
              if (itemTime && !isValidTime24(itemTime)) {
                sendJson(res, 400, { error: 'Format jam deadline tidak valid (HH:MM).' });
                return true;
              }
              normalizedTasks.push({
                title,
                deadlineDate: itemDeadline,
                deadlineTime: itemTime || null,
              });
            }
          } else if (adaTugas === 'Isi sendiri') {
            if (!customTugas || customTugas.length > 80) {
              sendJson(res, 400, { error: 'Isi nama tugas Anda (maksimal 80 karakter).' });
              return true;
            }
            if (!isValidIsoDate(deadlineDate)) {
              sendJson(res, 400, { error: 'Pilih tanggal deadline tugas yang valid (YYYY-MM-DD).' });
              return true;
            }
            if (deadlineTime && !isValidTime24(deadlineTime)) {
              sendJson(res, 400, { error: 'Format jam deadline tidak valid (HH:MM).' });
              return true;
            }
            normalizedTasks.push({
              title: customTugas,
              deadlineDate,
              deadlineTime: deadlineTime || null,
            });
          } else {
            if (!isValidIsoDate(deadlineDate)) {
              sendJson(res, 400, { error: 'Pilih tanggal deadline tugas yang valid (YYYY-MM-DD).' });
              return true;
            }
            if (deadlineTime && !isValidTime24(deadlineTime)) {
              sendJson(res, 400, { error: 'Format jam deadline tidak valid (HH:MM).' });
              return true;
            }
            normalizedTasks.push({
              title: adaTugas,
              deadlineDate,
              deadlineTime: deadlineTime || null,
            });
          }
        }

        const primaryTask = normalizedTasks[0] || null;
        await getOrCreateCatRow(db, userId);

        const result = await db.tx(async (tx) => {
          const formInfo = await tx.run(
            `INSERT INTO daily_forms (user_id, wib_date, masuk_kuliah, ada_tugas, custom_tugas, deadline_date, tasks_json)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              userId,
              targetDate,
              masukKuliah,
              adaTugas,
              primaryTask ? primaryTask.title : null,
              primaryTask ? primaryTask.deadlineDate : null,
              normalizedTasks.length > 0 ? JSON.stringify(normalizedTasks) : null,
            ]
          );

          await tx.run(
            'UPDATE user_cat_states SET food_stock = food_stock + 1 WHERE user_id = ?',
            [userId]
          );

          const createdTasks = [];
          for (const taskItem of normalizedTasks) {
            const taskInfo = await tx.run(
              `INSERT INTO tasks (user_id, title, deadline_date, deadline_time, status, source)
               VALUES (?, ?, ?, ?, 'Belum', 'daily_form')`,
              [userId, taskItem.title, taskItem.deadlineDate, taskItem.deadlineTime]
            );
            const taskRow = await tx.get('SELECT * FROM tasks WHERE id = ?', [taskInfo.lastInsertRowid]);
            createdTasks.push(formatTask(taskRow));
          }

          const submissionRow = await tx.get(
            'SELECT * FROM daily_forms WHERE id = ?',
            [formInfo.lastInsertRowid]
          );
          const catRow = await tx.get('SELECT * FROM user_cat_states WHERE user_id = ?', [userId]);

          const submissionsToday = countToday + 1;
          return {
            submission: formatDailyForm(submissionRow),
            dailyLimit: DAILY_FORM_LIMIT,
            submissionsToday,
            remainingToday: Math.max(0, DAILY_FORM_LIMIT - submissionsToday),
            submittedToday: submissionsToday >= DAILY_FORM_LIMIT,
            catState: formatCatState(catRow),
            createdTask: createdTasks[0] || null,
            createdTasks,
          };
        });

        sendJson(res, 201, result);
        return true;
      }
    }

    // Tasks collection (used by Calendar & Home notifications)
    if (pathname === '/api/tasks') {
      if (req.method === 'GET') {
        const yearParam = searchParams.get('year');
        const monthParam = searchParams.get('month');

        if (yearParam && monthParam) {
          const year = Number(yearParam);
          const month = Number(monthParam);
          if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
            sendJson(res, 400, { error: 'Invalid year or month query' });
            return true;
          }
          const prefix = `${year}-${String(month).padStart(2, '0')}-%`;
          const rows = await db.all(
            "SELECT * FROM tasks WHERE user_id = ? AND deadline_date LIKE ? ORDER BY deadline_date ASC, COALESCE(deadline_time, '23:59') ASC, id ASC",
            [userId, prefix]
          );
          sendJson(res, 200, { tasks: rows.map(formatTask) });
          return true;
        }

        const rows = await db.all(
          "SELECT * FROM tasks WHERE user_id = ? ORDER BY deadline_date ASC, COALESCE(deadline_time, '23:59') ASC, id ASC",
          [userId]
        );
        sendJson(res, 200, { tasks: rows.map(formatTask) });
        return true;
      }

      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const description = typeof body.description === 'string' ? body.description.trim().slice(0, 500) : '';
        const deadlineDate = typeof body.deadlineDate === 'string' ? body.deadlineDate.trim() : '';
        const deadlineTime = typeof body.deadlineTime === 'string' ? body.deadlineTime.trim() : '';
        const status = body.status || 'Belum';

        if (!title || title.length > 80) {
          sendJson(res, 400, { error: 'Judul tugas wajib diisi (maksimal 80 karakter).' });
          return true;
        }
        if (!isValidIsoDate(deadlineDate)) {
          sendJson(res, 400, { error: 'Tanggal deadline tidak valid (YYYY-MM-DD).' });
          return true;
        }
        if (deadlineTime && !isValidTime24(deadlineTime)) {
          sendJson(res, 400, { error: 'Format jam deadline tidak valid (HH:MM).' });
          return true;
        }
        if (!VALID_TASK_STATUS.has(status)) {
          sendJson(res, 400, { error: 'Status harus Belum, Proses, atau Selesai.' });
          return true;
        }

        const info = await db.run(
          'INSERT INTO tasks (user_id, title, description, deadline_date, deadline_time, status, source) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [userId, title, description || null, deadlineDate, deadlineTime || null, status, 'manual']
        );

        const created = await db.get('SELECT * FROM tasks WHERE id = ?', [info.lastInsertRowid]);
        sendJson(res, 201, { task: formatTask(created) });
        return true;
      }
    }

    // Single task operations
    const taskMatch = pathname.match(/^\/api\/tasks\/(\d+)$/);
    if (taskMatch) {
      const taskId = Number(taskMatch[1]);
      const existing = await db.get('SELECT * FROM tasks WHERE id = ? AND user_id = ?', [taskId, userId]);
      if (!existing) {
        sendJson(res, 404, { error: 'Tugas tidak ditemukan' });
        return true;
      }

      if (req.method === 'PATCH') {
        const body = await readJsonBody(req);
        const status = body.status !== undefined ? body.status : existing.status;
        if (!VALID_TASK_STATUS.has(status)) {
          sendJson(res, 400, { error: 'Status harus Belum, Proses, atau Selesai.' });
          return true;
        }
        const title = typeof body.title === 'string' && body.title.trim()
          ? body.title.trim().slice(0, 80)
          : existing.title;
        const description = body.description !== undefined
          ? (typeof body.description === 'string' ? body.description.trim().slice(0, 500) || null : null)
          : existing.description;
        const deadlineDate = body.deadlineDate !== undefined ? body.deadlineDate : existing.deadline_date;
        if (!isValidIsoDate(deadlineDate)) {
          sendJson(res, 400, { error: 'Tanggal deadline tidak valid.' });
          return true;
        }
        let deadlineTime = existing.deadline_time;
        if (body.deadlineTime !== undefined) {
          const rawTime = typeof body.deadlineTime === 'string' ? body.deadlineTime.trim() : '';
          if (rawTime && !isValidTime24(rawTime)) {
            sendJson(res, 400, { error: 'Format jam deadline tidak valid (HH:MM).' });
            return true;
          }
          deadlineTime = rawTime || null;
        }

        await db.run(
          'UPDATE tasks SET status = ?, title = ?, description = ?, deadline_date = ?, deadline_time = ? WHERE id = ? AND user_id = ?',
          [status, title, description, deadlineDate, deadlineTime, taskId, userId]
        );
        const updated = await db.get('SELECT * FROM tasks WHERE id = ? AND user_id = ?', [taskId, userId]);
        sendJson(res, 200, { task: formatTask(updated) });
        return true;
      }

      if (req.method === 'DELETE') {
        await db.run('DELETE FROM tasks WHERE id = ? AND user_id = ?', [taskId, userId]);
        sendJson(res, 200, { deletedId: taskId });
        return true;
      }
    }

    // Notes collection
    if (pathname === '/api/notes') {
      if (req.method === 'GET') {
        const rows = await db.all('SELECT * FROM notes WHERE user_id = ? ORDER BY id DESC', [userId]);
        sendJson(res, 200, { notes: rows.map(formatNote) });
        return true;
      }

      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const content = typeof body.content === 'string' ? body.content.trim() : '';

        if (!title && !content) {
          sendJson(res, 400, { error: 'Isi judul atau catatan terlebih dahulu.' });
          return true;
        }

        const safeTitle = (title || 'Catatan Harian').slice(0, 80);
        const safeContent = (content || title).slice(0, 1000);

        const info = await db.run(
          'INSERT INTO notes (user_id, title, content, wib_date) VALUES (?, ?, ?, ?)',
          [userId, safeTitle, safeContent, wib.wibDate]
        );

        const created = await db.get('SELECT * FROM notes WHERE id = ?', [info.lastInsertRowid]);
        sendJson(res, 201, { note: formatNote(created) });
        return true;
      }
    }

    // Single note operations
    const noteMatch = pathname.match(/^\/api\/notes\/(\d+)$/);
    if (noteMatch) {
      const noteId = Number(noteMatch[1]);
      const existing = await db.get('SELECT * FROM notes WHERE id = ? AND user_id = ?', [noteId, userId]);
      if (!existing) {
        sendJson(res, 404, { error: 'Catatan tidak ditemukan' });
        return true;
      }

      if (req.method === 'PATCH') {
        const body = await readJsonBody(req);
        const title = typeof body.title === 'string' && body.title.trim()
          ? body.title.trim().slice(0, 80)
          : existing.title;
        const content = typeof body.content === 'string' && body.content.trim()
          ? body.content.trim().slice(0, 1000)
          : existing.content;

        await db.run(
          'UPDATE notes SET title = ?, content = ? WHERE id = ? AND user_id = ?',
          [title, content, noteId, userId]
        );
        const updated = await db.get('SELECT * FROM notes WHERE id = ? AND user_id = ?', [noteId, userId]);
        sendJson(res, 200, { note: formatNote(updated) });
        return true;
      }

      if (req.method === 'DELETE') {
        await db.run('DELETE FROM notes WHERE id = ? AND user_id = ?', [noteId, userId]);
        sendJson(res, 200, { deletedId: noteId });
        return true;
      }
    }

    // Web Push (VAPID) subscription & reminder endpoints
    if (req.method === 'GET' && pathname === '/api/push/public-key') {
      const { enabled, publicKey } = getVapidConfig();
      sendJson(res, 200, { enabled, publicKey: enabled ? publicKey : '' });
      return true;
    }

    if (pathname === '/api/push/subscribe') {
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const sub = body?.subscription;
        if (!sub || typeof sub.endpoint !== 'string' || !sub.endpoint) {
          sendJson(res, 400, { error: 'Invalid push subscription' });
          return true;
        }
        const serialized = JSON.stringify(sub);
        const existing = await db.get('SELECT id FROM push_subscriptions WHERE endpoint = ?', [sub.endpoint]);
        if (existing) {
          await db.run(
            'UPDATE push_subscriptions SET user_id = ?, subscription_json = ? WHERE id = ?',
            [userId, serialized, existing.id]
          );
        } else {
          await db.run(
            'INSERT INTO push_subscriptions (user_id, endpoint, subscription_json) VALUES (?, ?, ?)',
            [userId, sub.endpoint, serialized]
          );
        }
        sendJson(res, 201, { subscribed: true });
        return true;
      }

      if (req.method === 'DELETE') {
        const body = await readJsonBody(req);
        const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
        if (endpoint) {
          await db.run('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?', [endpoint, userId]);
        }
        sendJson(res, 200, { unsubscribed: true });
        return true;
      }
    }

    if (req.method === 'POST' && pathname === '/api/push/test') {
      const result = await sendPushToUserSubscriptions(db, userId, {
        title: 'Miaw! Beri makan aku dong, laper nih ~',
        body: 'Notif HP aktif! Aku bakal ingetin H-1 deadline tugas & Form Harian jam 21:00 WIB.',
        tag: 'miaw-push-test',
        url: '/',
      });
      sendJson(res, 200, result);
      return true;
    }

    if ((req.method === 'GET' || req.method === 'POST') && pathname === '/api/cron/reminders') {
      const cronSecret = (process.env.CRON_SECRET || '').trim();
      if (cronSecret) {
        const authHeader = req.headers.authorization || '';
        const querySecret = searchParams.get('secret') || '';
        if (authHeader !== `Bearer ${cronSecret}` && querySecret !== cronSecret) {
          sendJson(res, 401, { error: 'Unauthorized' });
          return true;
        }
      }
      const summary = await runScheduledPushReminders(db);
      sendJson(res, 200, summary);
      return true;
    }

    sendJson(res, 404, { error: 'API endpoint not found' });
    return true;
  } catch (err) {
    if (err && err.message === 'INVALID_JSON') {
      sendJson(res, 400, { error: 'Invalid JSON request body' });
      return true;
    }
    if (err && err.message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { error: 'Request payload too large' });
      return true;
    }
    console.error('API Error:', err);
    sendJson(res, 500, { error: 'Internal server error' });
    return true;
  }
}
