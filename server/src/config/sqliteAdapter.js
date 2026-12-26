/**
 * Minimal better-sqlite3 compatible wrapper around Node.js built-in `node:sqlite` (DatabaseSync).
 * Used automatically when `better-sqlite3` native bindings are unavailable (e.g. Node 24+/26+
 * or Windows Application Control environments without C++ build tools).
 */
const { DatabaseSync } = require('node:sqlite');

function normalizeBindings(args) {
  if (args.length === 0) return [];
  if (args.length === 1 && Array.isArray(args[0])) return args[0];
  return args;
}

function sanitizeValue(v) {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v instanceof Date) return v.toISOString();
  return v;
}

class NodeSqliteDriver {
  constructor(filename) {
    this._db = new DatabaseSync(filename === ':memory:' ? ':memory:' : filename);
    this.open = true;
    this.inTransaction = false;
  }

  pragma(source) {
    const stmt = this._db.prepare(`PRAGMA ${source}`);
    try {
      return stmt.all();
    } catch {
      this._db.exec(`PRAGMA ${source}`);
      return [];
    }
  }

  exec(sql) {
    this._db.exec(sql);
    return this;
  }

  prepare(sql) {
    const rawStmt = this._db.prepare(sql);
    // Determine if statement returns rows (SELECT/PRAGMA/WITH/RETURNING)
    const isReader = /^\s*(SELECT|PRAGMA|WITH|EXPLAIN)\b/i.test(sql) || /\bRETURNING\b/i.test(sql);

    return {
      reader: isReader,
      all: (...args) => {
        const bindings = normalizeBindings(args).map(sanitizeValue);
        return rawStmt.all(...bindings).map((row) => ({ ...row }));
      },
      get: (...args) => {
        const bindings = normalizeBindings(args).map(sanitizeValue);
        const row = rawStmt.get(...bindings);
        return row ? { ...row } : undefined;
      },
      run: (...args) => {
        const bindings = normalizeBindings(args).map(sanitizeValue);
        const info = rawStmt.run(...bindings);
        return {
          changes: Number(info.changes ?? 0),
          lastInsertRowid: info.lastInsertRowid,
        };
      },
    };
  }

  close() {
    if (this.open) {
      this._db.close();
      this.open = false;
    }
    return this;
  }
}

module.exports = NodeSqliteDriver;
