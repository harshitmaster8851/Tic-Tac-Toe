// The same D1 queries run against Node's built-in SQLite for tests and Docker.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';

export function openDatabase(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  sqlite.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;');
  sqlite.exec('CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)');
  const dir = new URL('../drizzle/', import.meta.url);
  for (const file of readdirSync(dir).filter(n => n.endsWith('.sql')).sort()) {
    if (sqlite.prepare('SELECT 1 FROM migrations WHERE name = ?').get(file)) continue;
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      sqlite.exec(readFileSync(new URL(file, dir), 'utf8'));
      sqlite.prepare('INSERT INTO migrations VALUES (?)').run(file);
      sqlite.exec('COMMIT');
    } catch (e) {
      sqlite.exec('ROLLBACK');
      throw e;
    }
  }
  return {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      return { bind(...args) {
        return {
          async first() { return stmt.get(...args) ?? null; },
          async all() { return { results: stmt.all(...args) }; },
          async run() { return { meta: stmt.run(...args) }; }
        };
      }};
    },
    close() { sqlite.close(); }
  };
}
