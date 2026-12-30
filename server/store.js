// Classes and results, in one SQLite file. No photo, no movement, and no name is asked:
// a pupil is a number on the list of the teacher.

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const KEEP_DAYS = 90;

export class Store {
  constructor(file) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA secure_delete = ON;
      CREATE TABLE IF NOT EXISTS classes (code TEXT PRIMARY KEY, lock TEXT NOT NULL, spec TEXT NOT NULL, created TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS results (n INTEGER PRIMARY KEY, class TEXT NOT NULL, pupil INTEGER NOT NULL, data TEXT NOT NULL, idea TEXT, created TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS results_class ON results (class, n);`);
    this.forgetOld();
  }

  // "lock" is the hash of the key that only the teacher has. Returns false when the code is already used.
  addClass({ code, lock, lab }) {
    return this.db.prepare('INSERT OR IGNORE INTO classes VALUES (?, ?, ?, ?)').run(code, lock, JSON.stringify(lab), new Date().toISOString()).changes === 1;
  }

  classOf(code) {
    const row = this.db.prepare('SELECT lock, spec FROM classes WHERE code = ?').get(code);
    return row ? { lock: row.lock, lab: JSON.parse(row.spec) } : null;
  }

  // Returns the number of the result: its idea comes later.
  addResult(code, { pupil, idea, ...data }) {
    return this.db.prepare('INSERT INTO results (class, pupil, data, created) VALUES (?, ?, ?, ?)').run(code, pupil, JSON.stringify(data), new Date().toISOString()).lastInsertRowid;
  }

  setIdea(n, idea) {
    this.db.prepare('UPDATE results SET idea = ? WHERE n = ?').run(idea, n);
  }

  results(code) {
    return this.db.prepare('SELECT pupil, data, idea FROM results WHERE class = ? ORDER BY n').all(code).map((r) => ({ pupil: r.pupil, ...JSON.parse(r.data), idea: r.idea }));
  }

  forgetOld() {
    const limit = new Date(Date.now() - KEEP_DAYS * 86400000).toISOString();
    return ['results', 'classes'].reduce((n, table) => n + this.db.prepare(`DELETE FROM ${table} WHERE created < ?`).run(limit).changes, 0);
  }

  close() {
    this.db.close();
  }
}
