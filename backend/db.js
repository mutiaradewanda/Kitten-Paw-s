import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(__dirname, '../data/miaw.db');

/**
 * Opens SQLite database, migrates legacy tables if needed,
 * and initializes per-device isolated schema for cat state, daily forms, tasks, and notes.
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
    CREATE TABLE IF NOT EXISTS user_cat_states (
      user_id TEXT PRIMARY KEY,
      food_stock INTEGER NOT NULL DEFAULT 1,
      is_muted INTEGER NOT NULL DEFAULT 0,
      last_fed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS daily_forms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT 'default',
      wib_date TEXT NOT NULL,
      masuk_kuliah TEXT NOT NULL CHECK (masuk_kuliah IN ('Ya', 'Libur')),
      ada_tugas TEXT NOT NULL CHECK (ada_tugas IN ('Tidak ada', 'Tugas teori', 'Laprak', 'Isi sendiri')),
      custom_tugas TEXT,
      deadline_date TEXT,
      tasks_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, wib_date)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT 'default',
      title TEXT NOT NULL,
      deadline_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Belum' CHECK (status IN ('Belum', 'Proses', 'Selesai')),
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT 'default',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      wib_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Migrate legacy single-user daily_forms (lacking user_id or UNIQUE(user_id, wib_date))
  const dailyCols = db.prepare('PRAGMA table_info(daily_forms)').all();
  if (dailyCols.length > 0 && !dailyCols.some((col) => col.name === 'tasks_json')) {
    db.exec('ALTER TABLE daily_forms ADD COLUMN tasks_json TEXT;');
  }
  const refreshedDailyCols = db.prepare('PRAGMA table_info(daily_forms)').all();
  if (refreshedDailyCols.length > 0 && !refreshedDailyCols.some((col) => col.name === 'user_id')) {
    db.exec(`
      ALTER TABLE daily_forms RENAME TO daily_forms_legacy;
      CREATE TABLE daily_forms (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL DEFAULT 'default',
        wib_date TEXT NOT NULL,
        masuk_kuliah TEXT NOT NULL CHECK (masuk_kuliah IN ('Ya', 'Libur')),
        ada_tugas TEXT NOT NULL CHECK (ada_tugas IN ('Tidak ada', 'Tugas teori', 'Laprak', 'Isi sendiri')),
        custom_tugas TEXT,
        deadline_date TEXT,
        tasks_json TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(user_id, wib_date)
      );
      INSERT INTO daily_forms (id, user_id, wib_date, masuk_kuliah, ada_tugas, custom_tugas, deadline_date, tasks_json, created_at)
      SELECT id, 'default', wib_date, masuk_kuliah, ada_tugas, custom_tugas, deadline_date, tasks_json, created_at
      FROM daily_forms_legacy;
      DROP TABLE daily_forms_legacy;
    `);
  }

  // Migrate legacy tasks/notes tables to include user_id
  const taskCols = db.prepare('PRAGMA table_info(tasks)').all();
  if (taskCols.length > 0 && !taskCols.some((col) => col.name === 'user_id')) {
    db.exec("ALTER TABLE tasks ADD COLUMN user_id TEXT NOT NULL DEFAULT 'default';");
  }
  const noteCols = db.prepare('PRAGMA table_info(notes)').all();
  if (noteCols.length > 0 && !noteCols.some((col) => col.name === 'user_id')) {
    db.exec("ALTER TABLE notes ADD COLUMN user_id TEXT NOT NULL DEFAULT 'default';");
  }

  // Migrate legacy cat_state (id = 1) into user_cat_states('default') if present
  const hasLegacyCat = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='cat_state'").get();
  if (hasLegacyCat) {
    const legacyRow = db.prepare('SELECT * FROM cat_state WHERE id = 1').get();
    const defaultCat = db.prepare("SELECT * FROM user_cat_states WHERE user_id = 'default'").get();
    if (legacyRow && !defaultCat) {
      db.prepare('INSERT INTO user_cat_states (user_id, food_stock, is_muted, last_fed_at) VALUES (?, ?, ?, ?)')
        .run('default', legacyRow.food_stock, legacyRow.is_muted, legacyRow.last_fed_at);
    }
    db.exec('DROP TABLE IF EXISTS cat_state;');
  }

  // Hapus data contoh bawaan ('seed') agar notifikasi hanya muncul dari tugas yang benar-benar diinput user
  db.prepare("DELETE FROM tasks WHERE source = 'seed'").run();

  return db;
}
