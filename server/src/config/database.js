require('dotenv').config();
const knex = require('knex');
const path = require('path');

const usePostgres = process.env.USE_POSTGRES === 'true';

let db;

if (usePostgres) {
  const dbUrl = process.env.DATABASE_URL || '';
  const isLocalDb = !dbUrl || /localhost|127\.0\.0\.1/.test(dbUrl);
  const useSsl = process.env.DB_SSL === 'true' || (!isLocalDb && process.env.DB_SSL !== 'false');

  db = knex({
    client: 'pg',
    connection: dbUrl
      ? {
          connectionString: dbUrl,
          ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
        }
      : {
          host: process.env.DB_HOST || 'localhost',
          port: process.env.DB_PORT || 5432,
          database: process.env.DB_NAME || 'smimp_db',
          user: process.env.DB_USER || 'smimp_user',
          password: process.env.DB_PASS || 'smimp_pass',
        },
    pool: { min: 2, max: 10 },
    migrations: { tableName: 'knex_migrations' },
  });
} else {
  const dbPath = process.env.SQLITE_PATH || path.join(__dirname, '../../smimp.db');
  let useNodeSqliteFallback = false;

  try {
    const BetterSqlite3 = require('better-sqlite3');
    // Verify native addon actually loads under current OS/Node policy
    const probe = new BetterSqlite3(':memory:');
    probe.close();
  } catch (err) {
    useNodeSqliteFallback = true;
    console.log(`ℹ️  Using built-in node:sqlite driver (better-sqlite3 unavailable: ${err.code || 'native addon blocked'})`);
  }

  console.log('📁 Using SQLite database at:', dbPath);

  if (useNodeSqliteFallback) {
    const Client_BetterSQLite3 = require('knex/lib/dialects/better-sqlite3');
    const NodeSqliteDriver = require('./sqliteAdapter');

    class Client_NodeSQLite extends Client_BetterSQLite3 {
      _driver() {
        return NodeSqliteDriver;
      }
      acquireRawConnection() {
        return Promise.resolve(new this.driver(this.connectionSettings.filename));
      }
    }

    db = knex({
      client: Client_NodeSQLite,
      connection: { filename: dbPath },
      useNullAsDefault: true,
      migrations: { tableName: 'knex_migrations' },
      pool: {
        afterCreate: (conn, done) => {
          conn.pragma('journal_mode = WAL');
          conn.pragma('foreign_keys = ON');
          done(null, conn);
        },
      },
    });
    // Preserve compatibility with migrations/controllers checking client === 'better-sqlite3'
    db.client.config.client = 'better-sqlite3';
  } else {
    db = knex({
      client: 'better-sqlite3',
      connection: { filename: dbPath },
      useNullAsDefault: true,
      migrations: { tableName: 'knex_migrations' },
      pool: {
        afterCreate: (conn, done) => {
          conn.pragma('journal_mode = WAL');
          conn.pragma('foreign_keys = ON');
          done(null, conn);
        },
      },
    });
  }
}

module.exports = db;
