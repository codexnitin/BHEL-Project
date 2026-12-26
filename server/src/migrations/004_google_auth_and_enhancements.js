/**
 * Migration 004: Add Google OAuth metadata, last login tracking, and SIV rejection reason.
 * Cross-database compatible (SQLite + PostgreSQL) and idempotent.
 */
exports.up = async function (knex) {
  const hasAuthProvider = await knex.schema.hasColumn('users', 'auth_provider');
  const hasGoogleSub = await knex.schema.hasColumn('users', 'google_sub');
  const hasLastLogin = await knex.schema.hasColumn('users', 'last_login_at');

  if (!hasAuthProvider || !hasGoogleSub || !hasLastLogin) {
    await knex.schema.alterTable('users', (t) => {
      if (!hasAuthProvider) t.string('auth_provider').defaultTo('local');
      if (!hasGoogleSub) t.string('google_sub').nullable();
      if (!hasLastLogin) t.timestamp('last_login_at').nullable();
    });
  }

  const hasSivTable = await knex.schema.hasTable('store_issue_vouchers');
  if (hasSivTable) {
    const hasRejectionReason = await knex.schema.hasColumn('store_issue_vouchers', 'rejection_reason');
    if (!hasRejectionReason) {
      await knex.schema.alterTable('store_issue_vouchers', (t) => {
        t.text('rejection_reason').nullable();
      });
    }
  }

  console.log('✅ Migration 004: Google auth fields and SIV rejection metadata ready');
};

exports.down = async function (knex) {
  const hasAuthProvider = await knex.schema.hasColumn('users', 'auth_provider');
  const hasGoogleSub = await knex.schema.hasColumn('users', 'google_sub');
  const hasLastLogin = await knex.schema.hasColumn('users', 'last_login_at');

  if (hasAuthProvider || hasGoogleSub || hasLastLogin) {
    await knex.schema.alterTable('users', (t) => {
      if (hasAuthProvider) t.dropColumn('auth_provider');
      if (hasGoogleSub) t.dropColumn('google_sub');
      if (hasLastLogin) t.dropColumn('last_login_at');
    });
  }
};
