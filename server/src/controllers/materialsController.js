const db = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const { nextSequenceCode } = require('../utils/idGenerator');

const paginate = (query, page = 1, limit = 20) => query.limit(+limit).offset((+page - 1) * +limit);

const MATERIAL_FIELDS = [
  'name',
  'category',
  'sku',
  'vendor_id',
  'quantity',
  'unit',
  'cost',
  'location_id',
  'status',
  'hsn_code',
  'description',
  'brand',
  'model',
  'serial_number',
  'batch_number',
  'expiry_date',
  'min_stock_level',
  'reorder_level',
  'workflow_id',
  'barcode',
];

function pickFields(source, allowlist) {
  const out = {};
  for (const key of allowlist) {
    if (source[key] !== undefined) {
      out[key] = source[key] === '' ? null : source[key];
    }
  }
  return out;
}

exports.getAll = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, category, status, vendor_id, low_stock } = req.query;
    let query = db('materials')
      .where({ 'materials.org_id': req.user.org_id })
      .leftJoin('vendors', 'materials.vendor_id', 'vendors.id')
      .leftJoin('locations', 'materials.location_id', 'locations.id')
      .leftJoin('warehouses', 'locations.warehouse_id', 'warehouses.id')
      .select(
        'materials.*',
        'vendors.name as vendor_name',
        'locations.zone',
        'locations.rack',
        'locations.shelf',
        'warehouses.name as warehouse_name'
      );

    if (search) {
      query = query.where((b) =>
        b
          .where('materials.name', 'like', `%${search}%`)
          .orWhere('materials.material_id', 'like', `%${search}%`)
          .orWhere('materials.sku', 'like', `%${search}%`)
          .orWhere('materials.category', 'like', `%${search}%`)
      );
    }
    if (category) query = query.where('materials.category', category);
    if (status) query = query.where('materials.status', status);
    if (vendor_id) query = query.where('materials.vendor_id', vendor_id);
    if (low_stock === 'true') {
      query = query.whereRaw('materials.quantity <= materials.min_stock_level AND materials.min_stock_level > 0');
    }

    const total = await query.clone().clearSelect().count('materials.id as count').first();
    const data = await paginate(query.orderBy('materials.created_at', 'desc'), +page, +limit);

    res.json({ data, total: +total.count, page: +page, limit: +limit });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch materials' });
  }
};

exports.getOne = async (req, res) => {
  try {
    const material = await db('materials')
      .where({ 'materials.id': req.params.id, 'materials.org_id': req.user.org_id })
      .leftJoin('vendors', 'materials.vendor_id', 'vendors.id')
      .leftJoin('locations', 'materials.location_id', 'locations.id')
      .leftJoin('warehouses', 'locations.warehouse_id', 'warehouses.id')
      .leftJoin('users', 'materials.created_by', 'users.id')
      .select(
        'materials.*',
        'vendors.name as vendor_name',
        'locations.zone',
        'locations.rack',
        'locations.shelf',
        'warehouses.name as warehouse_name',
        'users.name as created_by_name'
      )
      .first();
    if (!material) return res.status(404).json({ error: 'Material not found' });

    const history = await db('material_status_history')
      .where({ material_id: material.id })
      .leftJoin('users', 'material_status_history.changed_by', 'users.id')
      .select('material_status_history.*', 'users.name as changed_by_name')
      .orderBy('changed_at', 'asc');

    const files = await db('files').where({ entity_type: 'material', entity_id: material.id });
    const inspections = await db('quality_inspections').where({ material_id: material.id }).orderBy('created_at', 'desc').limit(5);
    const transactions = await db('inventory_transactions').where({ material_id: material.id }).orderBy('created_at', 'desc').limit(10);

    res.json({ ...material, history, files, inspections, transactions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch material' });
  }
};

exports.create = async (req, res) => {
  try {
    const orgId = req.user.org_id;
    const payload = pickFields(req.body, MATERIAL_FIELDS);
    if (!payload.name) return res.status(400).json({ error: 'Material name is required' });

    const materialId = await nextSequenceCode(db, 'materials', 'material_id', orgId, 'MAT-', 4);
    const id = uuidv4();
    const quantity = Number(payload.quantity ?? 0);
    const cost = Number(payload.cost ?? 0);

    const data = {
      ...payload,
      id,
      org_id: orgId,
      material_id: materialId,
      quantity,
      cost,
      unit: payload.unit || 'pcs',
      status: payload.status || 'received',
      min_stock_level: Number(payload.min_stock_level ?? 0),
      reorder_level: Number(payload.reorder_level ?? 0),
      total_value: quantity * cost,
      created_by: req.user.id,
    };

    await db('materials').insert(data);
    const created = await db('materials').where({ id }).first();

    await db('material_status_history').insert({
      id: uuidv4(),
      material_id: id,
      to_status: created.status || 'received',
      notes: 'Material registered',
      changed_by: req.user.id,
    });

    if (req.io) req.io.to(`org-${orgId}`).emit('dashboard-updated', { type: 'material', action: 'created' });
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create material' });
  }
};

exports.update = async (req, res) => {
  try {
    const existing = await db('materials').where({ id: req.params.id, org_id: req.user.org_id }).first();
    if (!existing) return res.status(404).json({ error: 'Material not found' });

    req._prevValue = existing;
    const payload = pickFields(req.body, MATERIAL_FIELDS);

    const nextQty = payload.quantity !== undefined ? Number(payload.quantity ?? 0) : Number(existing.quantity ?? 0);
    const nextCost = payload.cost !== undefined ? Number(payload.cost ?? 0) : Number(existing.cost ?? 0);

    const updateData = {
      ...payload,
      quantity: nextQty,
      cost: nextCost,
      total_value: nextQty * nextCost,
      updated_at: new Date().toISOString(),
    };
    if (payload.min_stock_level !== undefined) updateData.min_stock_level = Number(payload.min_stock_level ?? 0);
    if (payload.reorder_level !== undefined) updateData.reorder_level = Number(payload.reorder_level ?? 0);

    await db('materials').where({ id: req.params.id }).update(updateData);
    const updated = await db('materials').where({ id: req.params.id }).first();

    if (payload.status && payload.status !== existing.status) {
      await db('material_status_history').insert({
        id: uuidv4(),
        material_id: updated.id,
        from_status: existing.status,
        to_status: updated.status,
        notes: req.body.status_notes || '',
        changed_by: req.user.id,
      });
    }

    if (req.io) req.io.to(`org-${req.user.org_id}`).emit('dashboard-updated', { type: 'material', action: 'updated' });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update material' });
  }
};

exports.deleteMaterial = async (req, res) => {
  try {
    const existing = await db('materials').where({ id: req.params.id, org_id: req.user.org_id }).first();
    if (!existing) return res.status(404).json({ error: 'Material not found' });
    req._prevValue = existing;
    await db('materials').where({ id: req.params.id }).delete();
    if (req.io) req.io.to(`org-${req.user.org_id}`).emit('dashboard-updated', { type: 'material', action: 'deleted' });
    res.json({ message: 'Material deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete material' });
  }
};

exports.bulkImport = async (req, res) => {
  try {
    const rows = Array.isArray(req.body.materials) ? req.body.materials : [];
    if (rows.length === 0) {
      return res.status(400).json({ error: 'No materials provided for import' });
    }

    const orgId = req.user.org_id;
    const nextCode = await nextSequenceCode(db, 'materials', 'material_id', orgId, 'MAT-', 4);
    let counter = parseInt(nextCode.replace('MAT-', ''), 10) - 1;

    const prepared = [];
    let skipped = 0;

    for (const raw of rows) {
      const payload = pickFields(raw, MATERIAL_FIELDS);
      if (!payload.name) {
        skipped++;
        continue;
      }
      counter++;
      const qty = Number(payload.quantity ?? 0);
      const cost = Number(payload.cost ?? 0);
      prepared.push({
        ...payload,
        id: uuidv4(),
        org_id: orgId,
        material_id: raw.material_id || `MAT-${String(counter).padStart(4, '0')}`,
        quantity: Number.isNaN(qty) ? 0 : qty,
        cost: Number.isNaN(cost) ? 0 : cost,
        unit: payload.unit || 'pcs',
        status: payload.status || 'received',
        min_stock_level: Number(payload.min_stock_level ?? 0) || 0,
        reorder_level: Number(payload.reorder_level ?? 0) || 0,
        total_value: (Number.isNaN(qty) ? 0 : qty) * (Number.isNaN(cost) ? 0 : cost),
        created_by: req.user.id,
      });
    }

    if (prepared.length === 0) {
      return res.status(400).json({ error: 'No valid rows found (each row requires a material name)' });
    }

    await db('materials').insert(prepared);
    if (req.io) req.io.to(`org-${orgId}`).emit('dashboard-updated', { type: 'material', action: 'bulk_import' });
    res.json({ imported: prepared.length, skipped });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Bulk import failed' });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const cats = await db('materials').where({ org_id: req.user.org_id }).distinct('category').whereNotNull('category').pluck('category');
    res.json(cats);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
};

exports.getLowStock = async (req, res) => {
  try {
    const items = await db('materials')
      .where({ 'materials.org_id': req.user.org_id })
      .whereRaw('materials.quantity <= materials.min_stock_level AND materials.min_stock_level > 0')
      .leftJoin('vendors', 'materials.vendor_id', 'vendors.id')
      .select('materials.*', 'vendors.name as vendor_name')
      .orderByRaw('(materials.min_stock_level - materials.quantity) DESC');
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch low stock items' });
  }
};
