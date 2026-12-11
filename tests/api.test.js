import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../backend/server.js';
import { getWibParts } from '../backend/wib.js';

async function startTestServer() {
  const server = createAppServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return { server, baseUrl };
}

test('Miaw full-stack API integration suite', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => {
    server.db.close();
    server.close();
  });

  await t.test('GET /api/health and GET /api/home return WIB time, cat food stock, and notifications', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.db, 'sqlite');

    const homeRes = await fetch(`${baseUrl}/api/home`);
    assert.equal(homeRes.status, 200);
    const home = await homeRes.json();
    assert.equal(home.catState.foodStock, 1);
    assert.equal(home.catState.isMuted, false);
    assert.ok(Array.isArray(home.notifications));
    assert.ok(home.notifications.length >= 2);
  });

  await t.test('Daily form allows 1 submission per WIB day, grants +1 cat food, and creates calendar deadline task', async () => {
    const wib = getWibParts();

    const getRes = await fetch(`${baseUrl}/api/daily-form`);
    assert.equal(getRes.status, 200);
    const initialForm = await getRes.json();
    assert.equal(initialForm.submittedToday, false);

    // Invalid Isi sendiri without custom text
    const badRes = await fetch(`${baseUrl}/api/daily-form`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        masukKuliah: 'Ya',
        adaTugas: 'Isi sendiri',
        customTugas: '',
        deadlineDate: `${wib.year}-${String(wib.month).padStart(2, '0')}-20`,
      }),
    });
    assert.equal(badRes.status, 400);

    // Valid submission with custom task
    const deadlineIso = `${wib.year}-${String(wib.month).padStart(2, '0')}-20`;
    const postRes = await fetch(`${baseUrl}/api/daily-form`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        masukKuliah: 'Ya',
        adaTugas: 'Isi sendiri',
        customTugas: 'Tugas Algoritma',
        deadlineDate: deadlineIso,
      }),
    });
    assert.equal(postRes.status, 201);
    const created = await postRes.json();
    assert.equal(created.catState.foodStock, 2);
    assert.equal(created.createdTask.title, 'Tugas Algoritma');
    assert.equal(created.createdTask.deadlineDate, deadlineIso);
    assert.equal(created.createdTask.status, 'Belum');

    // Second submission on the same WIB day is blocked (409)
    const dupRes = await fetch(`${baseUrl}/api/daily-form`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        masukKuliah: 'Libur',
        adaTugas: 'Tidak ada',
      }),
    });
    assert.equal(dupRes.status, 409);
  });

  await t.test('Cat feeding consumes 1 food stock and mute toggle persists', async () => {
    const muteRes = await fetch(`${baseUrl}/api/cat/mute`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isMuted: true }),
    });
    assert.equal(muteRes.status, 200);
    assert.equal((await muteRes.json()).catState.isMuted, true);

    const feed1 = await fetch(`${baseUrl}/api/cat/feed`, { method: 'POST' });
    assert.equal(feed1.status, 200);
    assert.equal((await feed1.json()).catState.foodStock, 1);

    const feed2 = await fetch(`${baseUrl}/api/cat/feed`, { method: 'POST' });
    assert.equal(feed2.status, 200);
    assert.equal((await feed2.json()).catState.foodStock, 0);

    // Feeding when stock is 0 returns 400
    const feedEmpty = await fetch(`${baseUrl}/api/cat/feed`, { method: 'POST' });
    assert.equal(feedEmpty.status, 400);
  });

  await t.test('Calendar tasks support Belum / Proses / Selesai status dropdown updates and deletion', async () => {
    const wib = getWibParts();
    const listRes = await fetch(`${baseUrl}/api/tasks?year=${wib.year}&month=${wib.month}`);
    assert.equal(listRes.status, 200);
    const { tasks } = await listRes.json();
    const algoTask = tasks.find((t) => t.title === 'Tugas Algoritma');
    assert.ok(algoTask);

    const patchProses = await fetch(`${baseUrl}/api/tasks/${algoTask.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Proses' }),
    });
    assert.equal(patchProses.status, 200);
    assert.equal((await patchProses.json()).task.status, 'Proses');

    const patchSelesai = await fetch(`${baseUrl}/api/tasks/${algoTask.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Selesai' }),
    });
    assert.equal(patchSelesai.status, 200);
    assert.equal((await patchSelesai.json()).task.status, 'Selesai');

    // Invalid status fails with 400
    const badStatus = await fetch(`${baseUrl}/api/tasks/${algoTask.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Random' }),
    });
    assert.equal(badStatus.status, 400);

    const delRes = await fetch(`${baseUrl}/api/tasks/${algoTask.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
  });

  await t.test('Notes CRUD works end-to-end', async () => {
    const createRes = await fetch(`${baseUrl}/api/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Catatan Kuliah', content: 'Review materi struktur data' }),
    });
    assert.equal(createRes.status, 201);
    const { note } = await createRes.json();
    assert.equal(note.title, 'Catatan Kuliah');

    const patchRes = await fetch(`${baseUrl}/api/notes/${note.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Review selesai' }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal((await patchRes.json()).note.content, 'Review selesai');

    const listRes = await fetch(`${baseUrl}/api/notes`);
    assert.equal(listRes.status, 200);
    assert.equal((await listRes.json()).notes.length, 1);

    const delRes = await fetch(`${baseUrl}/api/notes/${note.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
  });

  await t.test('Daily form supports multiple custom tasks with individual deadlines', async () => {
    const wib = getWibParts();
    const ym = `${wib.year}-${String(wib.month).padStart(2, '0')}`;
    const nextDay = `${ym}-22`;
    const otherDay = `${ym}-25`;
    const otherWibDate = `${wib.year}-01-15`;

    const postRes = await fetch(`${baseUrl}/api/daily-form`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        wibDate: otherWibDate,
        masukKuliah: 'Ya',
        adaTugas: 'Isi sendiri',
        tasks: [
          { title: 'Presentasi Basis Data', deadlineDate: nextDay },
          { title: 'Laporan Jaringan', deadlineDate: otherDay },
        ],
      }),
    });
    assert.equal(postRes.status, 201);
    const created = await postRes.json();
    assert.equal(created.createdTasks.length, 2);
    assert.equal(created.createdTasks[0].title, 'Presentasi Basis Data');
    assert.equal(created.createdTasks[0].deadlineDate, nextDay);
    assert.equal(created.createdTasks[1].title, 'Laporan Jaringan');
    assert.equal(created.createdTasks[1].deadlineDate, otherDay);
    assert.equal(created.submission.tasks.length, 2);

    // Tugas teori / Laprak also support multiple tasks with individual deadlines
    const laprakRes = await fetch(`${baseUrl}/api/daily-form`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        wibDate: `${wib.year}-01-16`,
        masukKuliah: 'Ya',
        adaTugas: 'Laprak',
        tasks: [
          { title: 'Laprak Fisika', deadlineDate: nextDay },
          { title: 'Laprak Kimia', deadlineDate: otherDay },
        ],
      }),
    });
    assert.equal(laprakRes.status, 201);
    const laprakCreated = await laprakRes.json();
    assert.equal(laprakCreated.createdTasks.length, 2);
    assert.equal(laprakCreated.createdTasks[0].title, 'Laprak Fisika');
    assert.equal(laprakCreated.createdTasks[1].title, 'Laprak Kimia');
  });
});
