/**
 * Generates collision-safe sequential business IDs (e.g. MAT-0011, PO-2026-0003)
 * by inspecting the highest existing numeric suffix rather than COUNT(*),
 * so deleting records never causes duplicate IDs.
 */
async function nextSequenceCode(db, table, column, orgId, prefix, pad = 4) {
  const rows = await db(table)
    .where({ org_id: orgId })
    .where(column, 'like', `${prefix}%`)
    .select(column);

  let maxNum = 0;
  for (const row of rows) {
    const val = String(row[column] || '');
    const suffix = val.slice(prefix.length);
    const parsed = parseInt(suffix, 10);
    if (!Number.isNaN(parsed) && parsed > maxNum) maxNum = parsed;
  }

  return `${prefix}${String(maxNum + 1).padStart(pad, '0')}`;
}

module.exports = { nextSequenceCode };
