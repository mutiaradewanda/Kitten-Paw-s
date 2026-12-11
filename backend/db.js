import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getWibParts } from './wib.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(__dirname, '../data/miaw.db');

/**
 * Opens SQLite database, migrates legacy v1 tables if needed,
 * and initializes schema for cat state, daily forms, tasks, and notes.
 */
export function initDatabase(dbPath = process.env.MIAW_DB_PATH || DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');

  // Migrate legacy tasks table from v1 if it lacks deadline_date
  const legacyTasksInfo = db.prepare('PRAGMA table_info(tasks)').all();
  if (legacyTasksInfo.length > 0 && !legacyTasksInfo.some((col) => col.name === 'deadline_date')) {
    db.exec('DROP TABLE IF EXISTS tasks;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS cat_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      food_stock INTEGER NOT NULL DEFAULT 1,
      is_muted INTEGER NOT NULL DEFAULT 0,
      last_fed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS daily_forms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wib_date TEXT UNIQUE NOT NULL,
      masuk_kuliah TEXT NOT NULL CHECK (masuk_kuliah IN ('Ya', 'Libur')),
      ada_tugas TEXT NOT NULL CHECK (ada_tugas IN ('Tidak ada', 'Tugas teori', 'Laprak', 'Isi sendiri')),
      custom_tugas TEXT,
      deadline_date TEXT,
      tasks_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      deadline_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Belum' CHECK (status IN ('Belum', 'Proses', 'Selesai')),
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      wib_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const dailyCols = db.prepare('PRAGMA table_info(daily_forms)').all();
  if (dailyCols.length > 0 && !dailyCols.some((col) => col.name === 'tasks_json')) {
    db.exec('ALTER TABLE daily_forms ADD COLUMN tasks_json TEXT;');
  }

  const catCount = db.prepare('SELECT COUNT(*) AS count FROM cat_state').get().count;
  if (catCount === 0) {
    db.prepare('INSERT INTO cat_state (id, food_stock, is_muted, last_fed_at) VALUES (1, 1, 0, NULL)').run();
  }

  // Seed one helpful sample deadline task & note on fresh database so Calendar & Notifications are immediately demonstrable
  const taskCount = db.prepare('SELECT COUNT(*) AS count FROM tasks').get().count;
  if (taskCount === 0) {
    const { year, month } = getWibParts();
    const ym = `${year}-${String(month).padStart(2, '0')}`;
    const insertTask = db.prepare(
      'INSERT INTO tasks (title, deadline_date, status, source) VALUES (?, ?, ?, ?)'
    );
    insertTask.run('Laprak Praktikum', `${ym}-12`, 'Belum', 'seed');
    insertTask.run('Tugas Teori Mingguan', `${ym}-15`, 'Proses', 'seed');
  }

  return db;
}
