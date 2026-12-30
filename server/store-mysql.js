// The same store on RDS for MySQL, for a server shared by many schools.
// Same functions as store.js, but each one waits for the network.

import mysql from 'mysql2/promise';
import { KEEP_DAYS } from './store.js';

const TABLES = [
  `CREATE TABLE IF NOT EXISTS classes (code CHAR(6) PRIMARY KEY, \`lock\` CHAR(64) NOT NULL, spec TEXT NOT NULL, created DATETIME(3) NOT NULL, INDEX (created)) CHARACTER SET utf8mb4`,
  `CREATE TABLE IF NOT EXISTS results (n INT NOT NULL AUTO_INCREMENT PRIMARY KEY, class CHAR(6) NOT NULL, pupil SMALLINT NOT NULL, data TEXT NOT NULL, idea VARCHAR(16),
    created DATETIME(3) NOT NULL, INDEX (class, n), INDEX (created)) CHARACTER SET utf8mb4`,
];

export class MysqlStore {
  static async open(url) {
    const store = new MysqlStore();
    store.pool = mysql.createPool({ uri: url, connectionLimit: 8, timezone: 'Z' });
    for (const table of TABLES) await store.pool.query(table);
    await store.forgetOld();
    return store;
  }

  async addClass({ code, lock, lab }) {
    const [{ affectedRows }] = await this.pool.execute('INSERT IGNORE INTO classes (code, `lock`, spec, created) VALUES (?, ?, ?, ?)', [code, lock, JSON.stringify(lab), new Date()]);
    return affectedRows === 1;
  }

  async classOf(code) {
    const [[row]] = await this.pool.execute('SELECT `lock`, spec FROM classes WHERE code = ?', [code]);
    return row ? { lock: row.lock, lab: JSON.parse(row.spec) } : null;
  }

  async addResult(code, { pupil, idea, ...data }) {
    const [{ insertId }] = await this.pool.execute('INSERT INTO results (class, pupil, data, created) VALUES (?, ?, ?, ?)', [code, pupil, JSON.stringify(data), new Date()]);
    return insertId;
  }

  async setIdea(n, idea) {
    await this.pool.execute('UPDATE results SET idea = ? WHERE n = ?', [idea, n]);
  }

  async results(code) {
    const [rows] = await this.pool.execute('SELECT pupil, data, idea FROM results WHERE class = ? ORDER BY n', [code]);
    return rows.map((r) => ({ pupil: r.pupil, ...JSON.parse(r.data), idea: r.idea }));
  }

  async forgetOld() {
    const limit = new Date(Date.now() - KEEP_DAYS * 86400000);
    let gone = 0;
    for (const table of ['results', 'classes']) gone += (await this.pool.execute(`DELETE FROM ${table} WHERE created < ?`, [limit]))[0].affectedRows;
    return gone;
  }

  close() {
    return this.pool.end();
  }
}
