// The same store on RDS for MySQL, for a server shared by many schools.
// Same five functions as store.js, but each one waits for the network.

import { randomUUID } from 'node:crypto';
import mysql from 'mysql2/promise';
import { KEEP_DAYS, firstLabs } from './store.js';

const TABLES = [
  `CREATE TABLE IF NOT EXISTS labs (n INT NOT NULL AUTO_INCREMENT UNIQUE, id VARCHAR(64) PRIMARY KEY, spec MEDIUMTEXT NOT NULL,
    source VARCHAR(16) NOT NULL, created DATETIME(3) NOT NULL) CHARACTER SET utf8mb4`,
  `CREATE TABLE IF NOT EXISTS attempts (n INT NOT NULL AUTO_INCREMENT PRIMARY KEY, room CHAR(6) NOT NULL, seat VARCHAR(32) NOT NULL, lab VARCHAR(64) NOT NULL,
    mistakes TEXT NOT NULL, seconds INT NOT NULL, created DATETIME(3) NOT NULL, INDEX (room, seat), INDEX (created)) CHARACTER SET utf8mb4`,
];

export class MysqlStore {
  static async open(url) {
    const store = new MysqlStore();
    store.pool = mysql.createPool({ uri: url, connectionLimit: 8, timezone: 'Z' });
    for (const table of TABLES) await store.pool.query(table);
    for (const { id, lab } of firstLabs()) await store.pool.execute('INSERT IGNORE INTO labs (id, spec, source, created) VALUES (?, ?, ?, ?)', [id, JSON.stringify(lab), 'book', new Date()]);
    await store.forgetOld();
    return store;
  }

  async labs() {
    const [rows] = await this.pool.query('SELECT id, spec, source FROM labs ORDER BY source, n');
    return rows.map((r) => ({ id: r.id, source: r.source, lab: JSON.parse(r.spec) }));
  }

  async addLab(spec, source) {
    const id = randomUUID();
    await this.pool.execute('INSERT INTO labs (id, spec, source, created) VALUES (?, ?, ?, ?)', [id, JSON.stringify(spec), source, new Date()]);
    return id;
  }

  async addAttempt({ room, seat, lab, mistakes, seconds }) {
    await this.pool.execute('INSERT INTO attempts (room, seat, lab, mistakes, seconds, created) VALUES (?, ?, ?, ?, ?, ?)', [room, seat, lab, JSON.stringify(mistakes), seconds, new Date()]);
  }

  async history(room, seat) {
    const [rows] = await this.pool.execute('SELECT mistakes FROM attempts WHERE room = ? AND seat = ? ORDER BY n DESC LIMIT 5', [room, seat]);
    return rows.reverse().flatMap((r) => JSON.parse(r.mistakes));
  }

  async forgetOld() {
    const [{ affectedRows }] = await this.pool.execute('DELETE FROM attempts WHERE created < ?', [new Date(Date.now() - KEEP_DAYS * 86400000)]);
    return affectedRows;
  }

  close() {
    return this.pool.end();
  }
}
