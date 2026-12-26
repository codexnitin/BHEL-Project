require('dotenv').config();
const path = require('path');

const usePostgres = process.env.USE_POSTGRES === 'true';

module.exports = usePostgres
  ? {
      client: 'pg',
      connection: process.env.DATABASE_URL || {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        database: process.env.DB_NAME || 'smimp_db',
        user: process.env.DB_USER || 'smimp_user',
        password: process.env.DB_PASS || 'smimp_pass',
      },
      pool: { min: 2, max: 10 },
      migrations: {
        directory: path.join(__dirname, 'src/migrations'),
        tableName: 'knex_migrations',
      },
      seeds: {
        directory: path.join(__dirname, 'src/migrations'),
      },
    }
  : {
      client: 'better-sqlite3',
      connection: {
        filename: process.env.SQLITE_PATH || path.join(__dirname, 'smimp.db'),
      },
      useNullAsDefault: true,
      migrations: {
        directory: path.join(__dirname, 'src/migrations'),
        tableName: 'knex_migrations',
      },
      seeds: {
        directory: path.join(__dirname, 'src/migrations'),
      },
    };
