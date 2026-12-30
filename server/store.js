// Labs and attempts, in one SQLite file. No name, no photo, no raw movement:
// a seat is a random number that is forgotten with the room.

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mixLab } from '../shared/lab.js';

export const KEEP_DAYS = 90;

const FIRST_LABS = [
  ['titration-hcl', { type: 'titration', analyte: { product: 'HCl', c: 0.1, mL: 20 }, titrant: { product: 'NaOH', c: 0.1 }, tolerance_mL: 0.2 }],
  ['titration-vinegar', { type: 'titration', analyte: { product: 'CH3COOH', c: 0.08, mL: 20 }, titrant: { product: 'NaOH', c: 0.1 }, tolerance_mL: 0.2 }],
  ['titration-ammonia', { type: 'titration', analyte: { product: 'NH3', c: 0.1, mL: 15 }, titrant: { product: 'HCl', c: 0.1 }, tolerance_mL: 0.2 }],
  ['dilution-copper', { type: 'dilution', product: 'CuSO4', stock_c: 0.5, target_c: 0.05, final_mL: 100 }],
  ['dilution-permanganate', { type: 'dilution', product: 'KMnO4', stock_c: 0.01, target_c: 0.001, final_mL: 50 }],
  ...['copper-hydroxide', 'iron3-hydroxide', 'silver-chloride', 'carbon-dioxide', 'iron-thiocyanate'].map((id) => [`mix-${id}`, mixLab(id)]),
];

export const firstLabs = () => FIRST_LABS.map(([id, lab]) => ({ id, lab: structuredClone(lab) }));

export class Store {
  constructor(file) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA secure_delete = ON;
      CREATE TABLE IF NOT EXISTS labs (id TEXT PRIMARY KEY, spec TEXT NOT NULL, source TEXT NOT NULL, created TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS attempts (id TEXT PRIMARY KEY, room TEXT NOT NULL, seat TEXT NOT NULL, lab TEXT NOT NULL,
        mistakes TEXT NOT NULL, seconds INTEGER NOT NULL, created TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS attempts_seat ON attempts (room, seat, created);`);
    const insert = this.db.prepare('INSERT OR REPLACE INTO labs VALUES (?, ?, ?, ?)');
    for (const [id, spec] of FIRST_LABS) insert.run(id, JSON.stringify(spec), 'book', '2026-12-30');
    this.forgetOld();
  }

  labs() {
    return this.db.prepare('SELECT id, spec, source FROM labs ORDER BY source, rowid').all().map((r) => ({ id: r.id, source: r.source, lab: JSON.parse(r.spec) }));
  }

  addLab(spec, source) {
    const id = randomUUID();
    this.db.prepare('INSERT INTO labs VALUES (?, ?, ?, ?)').run(id, JSON.stringify(spec), source, new Date().toISOString());
    return id;
  }

  addAttempt({ room, seat, lab, mistakes, seconds }) {
    this.db.prepare('INSERT INTO attempts VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(randomUUID(), room, seat, lab, JSON.stringify(mistakes), seconds, new Date().toISOString());
  }

  history(room, seat) {
    return this.db.prepare('SELECT mistakes FROM attempts WHERE room = ? AND seat = ? ORDER BY created DESC, rowid DESC LIMIT 5')
      .all(room, seat).reverse().flatMap((r) => JSON.parse(r.mistakes));
  }

  forgetOld() {
    const limit = new Date(Date.now() - KEEP_DAYS * 86400000).toISOString();
    return this.db.prepare('DELETE FROM attempts WHERE created < ?').run(limit).changes;
  }

  close() {
    this.db.close();
  }
}
