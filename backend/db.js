import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(__dirname, '../data/miaw.db');

function toPgPlaceholders(sql) {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

function createSqliteAdapter(sqliteDb) {
  const adapter = {
    kind: 'sqlite',
    raw: sqliteDb,
    async get(sql, params = []) {
      return sqliteDb.prepare(sql).get(...params);
    },
    async all(sql, params = []) {
      return sqliteDb.prepare(sql).all(...params);
    },
    async run(sql, params = []) {
      const info = sqliteDb.prepare(sql).run(...params);
      return { lastInsertRowid: Number(info.lastInsertRowid || 0), changes: info.changes };
    },
    async tx(fn) {
      sqliteDb.exec('BEGIN');
      try {
        const result = await fn(adapter);
        sqliteDb.exec('COMMIT');
        return result;
      } catch (err) {
        sqliteDb.exec('ROLLBACK');
        throw err;
      }
    },
    close() {
      sqliteDb.close();
    },
  };
  return adapter;
}

function createPgQueryRunner(clientOrPool) {
  return {
    kind: 'postgres',
    async get(sql, params = []) {
      const res = await clientOrPool.query(toPgPlaceholders(sql), params);
      return res.rows[0];
    },
    async all(sql, params = []) {
      const res = await clientOrPool.query(toPgPlaceholders(sql), params);
      return res.rows;
    },
    async run(sql, params = []) {
      let pgSql = toPgPlaceholders(sql).trim();
      const isInsertWithId = /^INSERT\s+INTO\s+(daily_forms|tasks|notes)\b/i.test(pgSql)
        && !/\bRETURNING\b/i.test(pgSql);
      if (isInsertWithId) {
        pgSql = `${pgSql} RETURNING id`;
      }
      const res = await clientOrPool.query(pgSql, params);
      return {
        lastInsertRowid: res.rows[0]?.id ? Number(res.rows[0].id) : 0,
        changes: res.rowCount || 0,
      };
    },
  };
}

/**
 * Opens local SQLite database, migrates legacy tables if needed,
 * and returns a unified async DB adapter.
 */
export function initDatabase(dbPath = process.env.MIAW_DB_PATH || DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');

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
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT 'default',
      title TEXT NOT NULL,
      description TEXT,
      deadline_date TEXT NOT NULL,
      deadline_time TEXT,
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

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      endpoint TEXT UNIQUE NOT NULL,
      subscription_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sent_push_logs (
      log_key TEXT PRIMARY KEY,
      sent_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const dailyCols = db.prepare('PRAGMA table_info(daily_forms)').all();
  if (dailyCols.length > 0 && !dailyCols.some((col) => col.name === 'tasks_json')) {
    db.exec('ALTER TABLE daily_forms ADD COLUMN tasks_json TEXT;');
  }
  const refreshedDailyCols = db.prepare('PRAGMA table_info(daily_forms)').all();
  const dailyTableSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='daily_forms'").get()?.sql || '';
  const needsDailyRebuild =
    (refreshedDailyCols.length > 0 && !refreshedDailyCols.some((col) => col.name === 'user_id')) ||
    /\bUNIQUE\b/i.test(dailyTableSql);

  if (needsDailyRebuild) {
    const hasUserId = refreshedDailyCols.some((col) => col.name === 'user_id');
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
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO daily_forms (id, user_id, wib_date, masuk_kuliah, ada_tugas, custom_tugas, deadline_date, tasks_json, created_at)
      SELECT id, ${hasUserId ? 'user_id' : "'default'"}, wib_date, masuk_kuliah, ada_tugas, custom_tugas, deadline_date, tasks_json, created_at
      FROM daily_forms_legacy;
      DROP TABLE daily_forms_legacy;
    `);
  }

  const taskCols = db.prepare('PRAGMA table_info(tasks)').all();
  if (taskCols.length > 0 && !taskCols.some((col) => col.name === 'user_id')) {
    db.exec("ALTER TABLE tasks ADD COLUMN user_id TEXT NOT NULL DEFAULT 'default';");
  }
  if (taskCols.length > 0 && !taskCols.some((col) => col.name === 'deadline_time')) {
    db.exec('ALTER TABLE tasks ADD COLUMN deadline_time TEXT;');
  }
  if (taskCols.length > 0 && !taskCols.some((col) => col.name === 'description')) {
    db.exec('ALTER TABLE tasks ADD COLUMN description TEXT;');
  }
  const noteCols = db.prepare('PRAGMA table_info(notes)').all();
  if (noteCols.length > 0 && !noteCols.some((col) => col.name === 'user_id')) {
    db.exec("ALTER TABLE notes ADD COLUMN user_id TEXT NOT NULL DEFAULT 'default';");
  }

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

  db.prepare("DELETE FROM tasks WHERE source = 'seed'").run();

  return createSqliteAdapter(db);
}

/**
 * Connects to Supabase PostgreSQL via DATABASE_URL, ensures schema exists,
 * and returns the same async DB adapter interface as SQLite.
 */
export async function initPgDatabase(connectionString = process.env.DATABASE_URL) {
  const pool = new pg.Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 5,
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_cat_states (
      user_id TEXT PRIMARY KEY,
      food_stock INTEGER NOT NULL DEFAULT 1,
      is_muted INTEGER NOT NULL DEFAULT 0,
      last_fed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS daily_forms (
      id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL DEFAULT 'default',
      wib_date TEXT NOT NULL,
      masuk_kuliah TEXT NOT NULL CHECK (masuk_kuliah IN ('Ya', 'Libur')),
      ada_tugas TEXT NOT NULL CHECK (ada_tugas IN ('Tidak ada', 'Tugas teori', 'Laprak', 'Isi sendiri')),
      custom_tugas TEXT,
      deadline_date TEXT,
      tasks_json TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    ALTER TABLE daily_forms DROP CONSTRAINT IF EXISTS daily_forms_user_id_wib_date_key;
    ALTER TABLE daily_forms DROP CONSTRAINT IF EXISTS daily_forms_wib_date_key;

    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL DEFAULT 'default',
      title TEXT NOT NULL,
      description TEXT,
      deadline_date TEXT NOT NULL,
      deadline_time TEXT,
      status TEXT NOT NULL DEFAULT 'Belum' CHECK (status IN ('Belum', 'Proses', 'Selesai')),
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    ALTER TABLE tasks ADD COLUMN IF NOT EXISTS deadline_time TEXT;
    ALTER TABLE tasks ADD COLUMN IF NOT EXISTS description TEXT;

    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL DEFAULT 'default',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      wib_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL,
      endpoint TEXT UNIQUE NOT NULL,
      subscription_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS sent_push_logs (
      log_key TEXT PRIMARY KEY,
      sent_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );
  `);

  const runner = createPgQueryRunner(pool);
  return {
    ...runner,
    async tx(fn) {
      const client = await pool.connect();
      const txRunner = createPgQueryRunner(client);
      try {
        await client.query('BEGIN');
        const result = await fn(txRunner);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}

let cachedAppDbPromise = null;

/**
 * Returns a cached database adapter for serverless / production handlers:
 * uses Supabase PostgreSQL when DATABASE_URL is set, otherwise local SQLite.
 */
export function getAppDatabase() {
  if (!cachedAppDbPromise) {
    cachedAppDbPromise = process.env.DATABASE_URL
      ? initPgDatabase(process.env.DATABASE_URL)
      : Promise.resolve(initDatabase());
  }
  return cachedAppDbPromise;
}
