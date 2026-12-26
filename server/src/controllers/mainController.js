const db = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const { nextSequenceCode } = require('../utils/idGenerator');

const isSQLite = () => db.client.config.client === 'better-sqlite3';
const paginate = (q, page, limit) => q.limit(+limit).offset((+page - 1) * +limit);

async function insertAndFetch(table, data, idField = 'id') {
  const id = data[idField] || uuidv4();
  const row = { ...data, [idField]: id };
  await db(table).insert(row);
  return db(table).where({ [idField]: id }).first();
}

async function updateAndFetch(table, where, data) {
  await db(table).where(where).update(data);
  return db(table).where(where).first();
}

function parseJsonFields(row, fields) {
  if (!row || !isSQLite()) return row;
  const copy = { ...row };
  for (const f of fields) {
    if (typeof copy[f] === 'string') {
      try {
        copy[f] = JSON.parse(copy[f]);
      } catch {
        copy[f] = null;
      }
    }
  }
  return copy;
}

function pick(source, allowlist) {
  const out = {};
  for (const key of allowlist) {
    if (source[key] !== undefined) out[key] = source[key];
  }
  return out;
}

const VALID_ROLES = [
  'super_admin',
  'org_admin',
  'inventory_manager',
  'quality_manager',
  'warehouse_manager',
  'store_keeper',
  'material_team',
  'dtg_team',
  'viewer',
];

// ─── Vendors ──────────────────────────────────────────────────────────────────
exports.getAllVendors = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, status } = req.query;
    let q = db('vendors').where({ org_id: req.user.org_id });
    if (search) q = q.where(function () { this.where('name', 'like', `%${search}%`).orWhere('email', 'like', `%${search}%`).orWhere('contact_person', 'like', `%${search}%`); });
    if (status) q = q.where({ status });
    const total = await q.clone().count('id as c').first();
    const data = await paginate(q.orderBy('name'), page, limit);
    res.json({ data, total: +total.c });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to fetch vendors' }); }
};

exports.getVendor = async (req, res) => {
  try {
    const vendor = await db('vendors').where({ id: req.params.id, org_id: req.user.org_id }).first();
    if (!vendor) return res.status(404).json({ error: 'Vendor not found' });
    const materials = await db('materials').where({ vendor_id: vendor.id }).select('id', 'material_id', 'name', 'status', 'quantity', 'unit');
    const pos = await db('purchase_orders').where({ vendor_id: vendor.id }).orderBy('created_at', 'desc').limit(10);
    res.json({ ...vendor, materials, purchase_orders: pos });
  } catch (e) { res.status(500).json({ error: 'Failed to fetch vendor' }); }
};

const VENDOR_FIELDS = ['name', 'contact_person', 'email', 'phone', 'address', 'rating', 'status', 'notes'];

exports.createVendor = async (req, res) => {
  try {
    const payload = pick(req.body, VENDOR_FIELDS);
    if (!payload.name) return res.status(400).json({ error: 'Vendor name is required' });
    const v = await insertAndFetch('vendors', { ...payload, id: uuidv4(), org_id: req.user.org_id });
    res.status(201).json(v);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to create vendor' }); }
};

exports.updateVendor = async (req, res) => {
  try {
    const existing = await db('vendors').where({ id: req.params.id, org_id: req.user.org_id }).first();
    if (!existing) return res.status(404).json({ error: 'Vendor not found' });
    req._prevValue = existing;
    const v = await updateAndFetch('vendors', { id: req.params.id }, { ...pick(req.body, VENDOR_FIELDS), updated_at: new Date().toISOString() });
    res.json(v);
  } catch (e) { res.status(500).json({ error: 'Failed to update vendor' }); }
};

exports.deleteVendor = async (req, res) => {
  try {
    const existing = await db('vendors').where({ id: req.params.id, org_id: req.user.org_id }).first();
    if (!existing) return res.status(404).json({ error: 'Vendor not found' });
    req._prevValue = existing;
    await db('vendors').where({ id: req.params.id }).delete();
    res.json({ message: 'Vendor deleted' });
  } catch (e) { res.status(500).json({ error: 'Failed to delete vendor' }); }
};

// ─── Warehouses ───────────────────────────────────────────────────────────────
exports.getAllWarehouses = async (req, res) => {
  try {
    const wh = await db('warehouses').where({ org_id: req.user.org_id }).orderBy('name');
    const whWithStats = await Promise.all(wh.map(async (w) => {
      const locCount = await db('locations').where({ warehouse_id: w.id }).count('id as c').first();
      const matCount = await db('materials').join('locations', 'materials.location_id', 'locations.id').where({ 'locations.warehouse_id': w.id }).count('materials.id as c').first();
      return { ...parseJsonFields(w, ['zones']), location_count: +locCount.c, material_count: +matCount.c };
    }));
    res.json(whWithStats);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to fetch warehouses' }); }
};

exports.getWarehouse = async (req, res) => {
  try {
    const wh = await db('warehouses').where({ id: req.params.id, org_id: req.user.org_id }).first();
    if (!wh) return res.status(404).json({ error: 'Warehouse not found' });
    const locs = await db('locations').where({ warehouse_id: wh.id });
    const materials = await db('materials').join('locations', 'materials.location_id', 'locations.id').where({ 'locations.warehouse_id': wh.id }).select('materials.*', 'locations.zone', 'locations.rack', 'locations.shelf');
    res.json({ ...parseJsonFields(wh, ['zones']), locations: locs, materials });
  } catch (e) { res.status(500).json({ error: 'Failed to fetch warehouse' }); }
};

const WAREHOUSE_FIELDS = ['name', 'address', 'manager_name', 'manager_phone', 'zones', 'is_active'];

exports.createWarehouse = async (req, res) => {
  try {
    const body = pick(req.body, WAREHOUSE_FIELDS);
    if (!body.name) return res.status(400).json({ error: 'Warehouse name is required' });
    if (body.zones && typeof body.zones !== 'string') body.zones = JSON.stringify(body.zones);
    const w = await insertAndFetch('warehouses', { ...body, id: uuidv4(), org_id: req.user.org_id });
    res.status(201).json(parseJsonFields(w, ['zones']));
  } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to create warehouse' }); }
};

exports.updateWarehouse = async (req, res) => {
  try {
    const body = pick(req.body, WAREHOUSE_FIELDS);
    if (body.zones && typeof body.zones !== 'string') body.zones = JSON.stringify(body.zones);
    const w = await updateAndFetch('warehouses', { id: req.params.id, org_id: req.user.org_id }, { ...body, updated_at: new Date().toISOString() });
    if (!w) return res.status(404).json({ error: 'Warehouse not found' });
    res.json(parseJsonFields(w, ['zones']));
  } catch (e) { res.status(500).json({ error: 'Failed to update warehouse' }); }
};

exports.createLocation = async (req, res) => {
  try {
    const wh = await db('warehouses').where({ id: req.params.warehouseId, org_id: req.user.org_id }).first();
    if (!wh) return res.status(404).json({ error: 'Warehouse not found' });
    const body = pick(req.body, ['zone', 'rack', 'shelf', 'capacity', 'unit']);
    const loc = await insertAndFetch('locations', { ...body, id: uuidv4(), warehouse_id: req.params.warehouseId });
    res.status(201).json(loc);
  } catch (e) { res.status(500).json({ error: 'Failed to create location' }); }
};

// ─── Inventory Transactions ────────────────────────────────────────────────────
exports.getTransactions = async (req, res) => {
  try {
    const { page = 1, limit = 20, material_id, type } = req.query;
    let q = db('inventory_transactions')
      .where({ 'inventory_transactions.org_id': req.user.org_id })
      .leftJoin('materials', 'inventory_transactions.material_id', 'materials.id')
      .leftJoin('users', 'inventory_transactions.created_by', 'users.id')
      .select('inventory_transactions.*', 'materials.name as material_name', 'materials.material_id as mat_id', 'users.name as created_by_name');
    if (material_id) q = q.where({ 'inventory_transactions.material_id': material_id });
    if (type) q = q.where({ 'inventory_transactions.type': type });
    const total = await q.clone().clearSelect().count('inventory_transactions.id as c').first();
    const data = await q.orderBy('inventory_transactions.created_at', 'desc').limit(+limit).offset((+page - 1) * +limit);
    res.json({ data, total: +total.c });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to fetch transactions' }); }
};

exports.createTransaction = async (req, res) => {
  try {
    const { material_id, type, quantity, from_location_id, to_location_id, notes, reference_number, unit_cost } = req.body;
    const material = await db('materials').where({ id: material_id, org_id: req.user.org_id }).first();
    if (!material) return res.status(404).json({ error: 'Material not found' });

    const qtyNum = Number(quantity);
    if (Number.isNaN(qtyNum) || qtyNum < 0) return res.status(400).json({ error: 'Quantity must be a valid non-negative number' });

    let newQty = +material.quantity;
    if (type === 'stock_in' || type === 'return') newQty += qtyNum;
    else if (type === 'stock_out' || type === 'disposal') {
      if (newQty < qtyNum) return res.status(400).json({ error: 'Insufficient stock' });
      newQty -= qtyNum;
    } else if (type === 'adjustment') {
      newQty = qtyNum;
    }

    const updateData = { quantity: newQty, total_value: newQty * +material.cost, updated_at: new Date().toISOString() };
    if (to_location_id) updateData.location_id = to_location_id;
    await db('materials').where({ id: material_id }).update(updateData);

    const txn = await insertAndFetch('inventory_transactions', {
      id: uuidv4(),
      org_id: req.user.org_id,
      material_id,
      type,
      quantity: qtyNum,
      from_location_id: from_location_id || null,
      to_location_id: to_location_id || null,
      notes,
      reference_number,
      unit_cost: unit_cost ?? material.cost,
      created_by: req.user.id,
    });

    if (newQty <= +material.min_stock_level && +material.min_stock_level > 0) {
      await db('notifications').insert({
        id: uuidv4(),
        org_id: req.user.org_id,
        user_id: req.user.id,
        type: 'low_stock',
        title: 'Low Stock Alert',
        body: `${material.name} stock is critically low (${newQty} ${material.unit})`,
        entity_type: 'material',
        entity_id: material_id,
        is_read: false,
      }).catch(() => {});
    }

    if (req.io) req.io.to(`org-${req.user.org_id}`).emit('dashboard-updated', { type: 'transaction', action: 'created' });
    res.status(201).json(txn);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Transaction failed' }); }
};

// ─── Quality Inspections ───────────────────────────────────────────────────────
exports.getInspections = async (req, res) => {
  try {
    const { page = 1, limit = 20, result, material_id } = req.query;
    let q = db('quality_inspections')
      .where({ 'quality_inspections.org_id': req.user.org_id })
      .leftJoin('materials', 'quality_inspections.material_id', 'materials.id')
      .leftJoin('users', 'quality_inspections.inspector_id', 'users.id')
      .select('quality_inspections.*', 'materials.name as material_name', 'materials.material_id as mat_id', 'users.name as inspector_name');
    if (result) q = q.where({ 'quality_inspections.result': result });
    if (material_id) q = q.where({ 'quality_inspections.material_id': material_id });
    const total = await q.clone().clearSelect().count('quality_inspections.id as c').first();
    const data = await q.orderBy('quality_inspections.created_at', 'desc').limit(+limit).offset((+page - 1) * +limit);
    res.json({ data, total: +total.c });
  } catch (e) { res.status(500).json({ error: 'Failed to fetch inspections' }); }
};

exports.createInspection = async (req, res) => {
  try {
    const orgId = req.user.org_id;
    const prefix = `QI-${new Date().getFullYear()}-`;
    const inspectionNumber = await nextSequenceCode(db, 'quality_inspections', 'inspection_number', orgId, prefix, 4);
    const body = pick(req.body, ['material_id', 'notes', 'checklist', 'quantity_inspected', 'quantity_passed', 'quantity_failed']);
    if (body.checklist && typeof body.checklist !== 'string') body.checklist = JSON.stringify(body.checklist);
    const insp = await insertAndFetch('quality_inspections', {
      ...body,
      id: uuidv4(),
      org_id: orgId,
      inspection_number: inspectionNumber,
      inspector_id: req.user.id,
      result: 'pending',
    });
    if (req.io) req.io.to(`org-${orgId}`).emit('dashboard-updated', { type: 'inspection', action: 'created' });
    res.status(201).json(insp);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to create inspection' }); }
};

exports.updateInspection = async (req, res) => {
  try {
    const body = pick(req.body, ['result', 'notes', 'checklist', 'quantity_inspected', 'quantity_passed', 'quantity_failed']);
    if (body.checklist && typeof body.checklist !== 'string') body.checklist = JSON.stringify(body.checklist);
    const updated = await updateAndFetch('quality_inspections', { id: req.params.id, org_id: req.user.org_id }, {
      ...body,
      inspected_at: body.result && body.result !== 'pending' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    });
    if (!updated) return res.status(404).json({ error: 'Inspection not found' });
    if (body.result === 'pass') {
      await db('materials').where({ id: updated.material_id }).update({ status: 'approved', updated_at: new Date().toISOString() });
    } else if (body.result === 'fail') {
      await db('materials').where({ id: updated.material_id }).update({ status: 'rejected', updated_at: new Date().toISOString() });
      await db('notifications').insert({
        id: uuidv4(),
        org_id: req.user.org_id,
        user_id: req.user.id,
        type: 'inspection_failed',
        title: 'Inspection Failed',
        body: `Inspection ${updated.inspection_number} has failed`,
        entity_type: 'inspection',
        entity_id: updated.id,
        is_read: false,
      }).catch(() => {});
    }
    if (req.io) req.io.to(`org-${req.user.org_id}`).emit('dashboard-updated', { type: 'inspection', action: 'updated' });
    res.json(updated);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to update inspection' }); }
};

// ─── Purchase Orders ────────────────────────────────────────────────────────────
exports.getAllPOs = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, vendor_id } = req.query;
    let q = db('purchase_orders')
      .where({ 'purchase_orders.org_id': req.user.org_id })
      .leftJoin('vendors', 'purchase_orders.vendor_id', 'vendors.id')
      .leftJoin('users', 'purchase_orders.created_by', 'users.id')
      .select('purchase_orders.*', 'vendors.name as vendor_name', 'users.name as created_by_name');
    if (status) q = q.where({ 'purchase_orders.status': status });
    if (vendor_id) q = q.where({ 'purchase_orders.vendor_id': vendor_id });
    const total = await q.clone().clearSelect().count('purchase_orders.id as c').first();
    const data = await q.orderBy('purchase_orders.created_at', 'desc').limit(+limit).offset((+page - 1) * +limit);
    res.json({ data, total: +total.c });
  } catch (e) { res.status(500).json({ error: 'Failed to fetch purchase orders' }); }
};

exports.getPO = async (req, res) => {
  try {
    const po = await db('purchase_orders')
      .where({ 'purchase_orders.id': req.params.id, 'purchase_orders.org_id': req.user.org_id })
      .leftJoin('vendors', 'purchase_orders.vendor_id', 'vendors.id')
      .select('purchase_orders.*', 'vendors.name as vendor_name', 'vendors.email as vendor_email', 'vendors.phone as vendor_phone', 'vendors.address as vendor_address')
      .first();
    if (!po) return res.status(404).json({ error: 'PO not found' });
    const items = await db('po_items').where({ po_id: po.id }).leftJoin('materials', 'po_items.material_id', 'materials.id').select('po_items.*', 'materials.name as material_name');
    res.json({ ...po, items });
  } catch (e) { res.status(500).json({ error: 'Failed to fetch PO' }); }
};

exports.createPO = async (req, res) => {
  try {
    const orgId = req.user.org_id;
    const prefix = `PO-${new Date().getFullYear()}-`;
    const poNumber = await nextSequenceCode(db, 'purchase_orders', 'po_number', orgId, prefix, 4);
    const { items, ...rest } = req.body;
    const poData = pick(rest, ['vendor_id', 'status', 'subtotal', 'tax', 'discount', 'total', 'order_date', 'expected_delivery', 'notes', 'terms']);
    const poId = uuidv4();
    const po = await insertAndFetch('purchase_orders', { ...poData, id: poId, org_id: orgId, po_number: poNumber, created_by: req.user.id });
    if (items?.length) {
      await db('po_items').insert(items.map((i) => ({
        id: uuidv4(),
        po_id: poId,
        material_id: i.material_id || null,
        description: i.description || '',
        quantity: Number(i.quantity || 0),
        unit: i.unit || 'pcs',
        unit_price: Number(i.unit_price || 0),
        total: Number(i.total || 0),
        received_qty: Number(i.received_qty || 0),
      })));
    }
    if (req.io) req.io.to(`org-${orgId}`).emit('dashboard-updated', { type: 'po', action: 'created' });
    res.status(201).json(po);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to create PO' }); }
};

// 1-click reorder draft PO from a low-stock material
exports.createPOFromLowStock = async (req, res) => {
  try {
    const orgId = req.user.org_id;
    const { material_id } = req.body;
    const material = await db('materials').where({ id: material_id, org_id: orgId }).first();
    if (!material) return res.status(404).json({ error: 'Material not found' });

    const targetQty = Math.max(Number(material.reorder_level || 0), Number(material.min_stock_level || 0) * 2, 10);
    const orderQty = Math.max(1, Math.ceil(targetQty - Number(material.quantity || 0)));
    const unitPrice = Number(material.cost || 0);
    const subtotal = orderQty * unitPrice;
    const tax = Math.round(subtotal * 0.18 * 100) / 100;
    const total = subtotal + tax;

    const prefix = `PO-${new Date().getFullYear()}-`;
    const poNumber = await nextSequenceCode(db, 'purchase_orders', 'po_number', orgId, prefix, 4);
    const poId = uuidv4();

    const po = await insertAndFetch('purchase_orders', {
      id: poId,
      org_id: orgId,
      po_number: poNumber,
      vendor_id: material.vendor_id || null,
      status: 'draft',
      subtotal,
      tax,
      discount: 0,
      total,
      order_date: new Date().toISOString().split('T')[0],
      expected_delivery: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      notes: `Auto-generated replenishment draft for low-stock item ${material.material_id} (${material.name}). Current stock: ${material.quantity} ${material.unit}.`,
      created_by: req.user.id,
    });

    await db('po_items').insert({
      id: uuidv4(),
      po_id: poId,
      material_id: material.id,
      description: material.name,
      quantity: orderQty,
      unit: material.unit || 'pcs',
      unit_price: unitPrice,
      total: subtotal,
      received_qty: 0,
    });

    if (req.io) req.io.to(`org-${orgId}`).emit('dashboard-updated', { type: 'po', action: 'created' });
    res.status(201).json(po);
  } catch (e) {
    console.error('Draft PO error:', e);
    res.status(500).json({ error: 'Failed to create draft purchase order' });
  }
};

exports.updatePO = async (req, res) => {
  try {
    const poData = pick(req.body, ['vendor_id', 'status', 'subtotal', 'tax', 'discount', 'total', 'order_date', 'expected_delivery', 'notes', 'terms']);
    const po = await updateAndFetch('purchase_orders', { id: req.params.id, org_id: req.user.org_id }, { ...poData, updated_at: new Date().toISOString() });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (req.io) req.io.to(`org-${req.user.org_id}`).emit('dashboard-updated', { type: 'po', action: 'updated' });
    res.json(po);
  } catch (e) { res.status(500).json({ error: 'Failed to update PO' }); }
};

// ─── Movements ─────────────────────────────────────────────────────────────────
exports.getMovements = async (req, res) => {
  try {
    const { page = 1, limit = 20, material_id } = req.query;
    let q = db('movements')
      .where({ 'movements.org_id': req.user.org_id })
      .leftJoin('materials', 'movements.material_id', 'materials.id')
      .leftJoin('users', 'movements.moved_by', 'users.id')
      .select('movements.*', 'materials.name as material_name', 'materials.material_id as mat_id', 'users.name as moved_by_name');
    if (material_id) q = q.where({ 'movements.material_id': material_id });
    const total = await q.clone().clearSelect().count('movements.id as c').first();
    const data = await q.orderBy('movements.moved_at', 'desc').limit(+limit).offset((+page - 1) * +limit);
    res.json({ data, total: +total.c });
  } catch (e) { res.status(500).json({ error: 'Failed to fetch movements' }); }
};

exports.createMovement = async (req, res) => {
  try {
    const payload = pick(req.body, ['material_id', 'from_location_id', 'to_location_id', 'from_warehouse', 'to_warehouse', 'department', 'reason']);
    const mv = await insertAndFetch('movements', { ...payload, id: uuidv4(), org_id: req.user.org_id, moved_by: req.user.id });
    if (payload.to_location_id) {
      await db('materials').where({ id: payload.material_id }).update({ location_id: payload.to_location_id });
    }
    res.status(201).json(mv);
  } catch (e) { res.status(500).json({ error: 'Failed to create movement' }); }
};

// ─── Notifications ─────────────────────────────────────────────────────────────
exports.getNotifications = async (req, res) => {
  try {
    const notifs = await db('notifications').where({ user_id: req.user.id }).orderBy('created_at', 'desc').limit(50);
    const unread = notifs.filter((n) => !n.is_read).length;
    res.json({ data: notifs, unread });
  } catch (e) { res.status(500).json({ error: 'Failed to fetch notifications' }); }
};

exports.markRead = async (req, res) => {
  try {
    await db('notifications').where({ user_id: req.user.id, id: req.params.id }).update({ is_read: true });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: 'Failed to mark notification' }); }
};

exports.markAllRead = async (req, res) => {
  try {
    await db('notifications').where({ user_id: req.user.id }).update({ is_read: true });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: 'Failed to mark all notifications' }); }
};

// ─── Audit Logs ────────────────────────────────────────────────────────────────
exports.getAuditLogs = async (req, res) => {
  try {
    const { page = 1, limit = 50, action, entity_type, user_id } = req.query;
    let q = db('audit_logs').where({ org_id: req.user.org_id });
    if (action) q = q.where({ action });
    if (entity_type) q = q.where({ entity_type });
    if (user_id) q = q.where({ user_id });
    const total = await q.clone().count('id as c').first();
    const data = await q.orderBy('timestamp', 'desc').limit(+limit).offset((+page - 1) * +limit);
    res.json({ data, total: +total.c });
  } catch (e) { res.status(500).json({ error: 'Failed to fetch audit logs' }); }
};

// ─── Global Search (Materials, Vendors, POs, C-Notes, SIVs) ───────────────────
exports.globalSearch = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) return res.json({ results: [] });
    const orgId = req.user.org_id;
    const [materials, vendors, pos, hasCnotes, hasSivs] = await Promise.all([
      db('materials').where({ org_id: orgId }).where(function () { this.where('name', 'like', `%${q}%`).orWhere('material_id', 'like', `%${q}%`).orWhere('sku', 'like', `%${q}%`); }).limit(5).select('id', 'material_id', 'name', 'status', 'category'),
      db('vendors').where({ org_id: orgId }).where('name', 'like', `%${q}%`).limit(4).select('id', 'name', 'email', 'status'),
      db('purchase_orders').where({ org_id: orgId }).where('po_number', 'like', `%${q}%`).limit(4).select('id', 'po_number', 'status', 'total'),
      db.schema.hasTable('consignment_notes'),
      db.schema.hasTable('store_issue_vouchers'),
    ]);

    const cnotes = hasCnotes
      ? await db('consignment_notes').where({ org_id: orgId }).where(function () { this.where('cnote_number', 'like', `%${q}%`).orWhere('material_name', 'like', `%${q}%`).orWhere('vendor_name', 'like', `%${q}%`); }).limit(4).select('id', 'cnote_number', 'material_name', 'vendor_name', 'status')
      : [];
    const sivs = hasSivs
      ? await db('store_issue_vouchers').where({ org_id: orgId }).where(function () { this.where('siv_number', 'like', `%${q}%`).orWhere('material_name', 'like', `%${q}%`).orWhere('department', 'like', `%${q}%`); }).limit(4).select('id', 'siv_number', 'material_name', 'department', 'status')
      : [];

    res.json({
      results: [
        ...materials.map((m) => ({ type: 'material', id: m.id, title: m.name, subtitle: `${m.material_id} · ${m.category || 'Uncategorized'}`, status: m.status })),
        ...vendors.map((v) => ({ type: 'vendor', id: v.id, title: v.name, subtitle: v.email || 'Vendor', status: v.status })),
        ...pos.map((p) => ({ type: 'purchase_order', id: p.id, title: p.po_number, subtitle: `₹${Number(p.total || 0).toLocaleString('en-IN')}`, status: p.status })),
        ...cnotes.map((c) => ({ type: 'cnote', id: c.id, title: c.cnote_number, subtitle: `${c.material_name || 'Shipment'} · ${c.vendor_name || ''}`, status: c.status })),
        ...sivs.map((s) => ({ type: 'siv', id: s.id, title: s.siv_number, subtitle: `${s.material_name || 'Issue'} · ${s.department || ''}`, status: s.status })),
      ],
    });
  } catch (e) { res.status(500).json({ error: 'Search failed' }); }
};

// ─── Dashboard ─────────────────────────────────────────────────────────────────
exports.getDashboard = async (req, res) => {
  try {
    const orgId = req.user.org_id;
    const [
      totalMaterials, inventoryValue, lowStockItems, pendingInspectionsList,
      totalVendors, totalWarehouses, activePOs,
      recentMaterials, recentTransactions, categoryBreakdown, qualityStats, statusBreakdown,
    ] = await Promise.all([
      db('materials').where({ org_id: orgId }).count('id as c').first(),
      db('materials').where({ org_id: orgId }).sum('total_value as v').first(),
      db('materials')
        .where({ 'materials.org_id': orgId })
        .whereRaw('materials.quantity <= materials.min_stock_level AND materials.min_stock_level > 0')
        .leftJoin('vendors', 'materials.vendor_id', 'vendors.id')
        .select('materials.id', 'materials.material_id', 'materials.name', 'materials.quantity', 'materials.unit', 'materials.min_stock_level', 'materials.reorder_level', 'materials.cost', 'vendors.name as vendor_name')
        .orderByRaw('(materials.min_stock_level - materials.quantity) DESC')
        .limit(8),
      db('quality_inspections')
        .where({ 'quality_inspections.org_id': orgId, 'quality_inspections.result': 'pending' })
        .leftJoin('materials', 'quality_inspections.material_id', 'materials.id')
        .select('quality_inspections.id', 'quality_inspections.inspection_number', 'quality_inspections.quantity_inspected', 'materials.name as material_name', 'materials.material_id as mat_code')
        .orderBy('quality_inspections.created_at', 'desc')
        .limit(5),
      db('vendors').where({ org_id: orgId }).count('id as c').first(),
      db('warehouses').where({ org_id: orgId }).count('id as c').first(),
      db('purchase_orders').where({ org_id: orgId }).whereIn('status', ['draft', 'sent', 'acknowledged', 'partial']).count('id as c').first(),
      db('materials').where({ org_id: orgId }).orderBy('created_at', 'desc').limit(6),
      db('inventory_transactions')
        .where({ 'inventory_transactions.org_id': orgId })
        .leftJoin('materials', 'inventory_transactions.material_id', 'materials.id')
        .leftJoin('users', 'inventory_transactions.created_by', 'users.id')
        .select('inventory_transactions.*', 'materials.name as material_name', 'materials.unit', 'users.name as created_by_name')
        .orderBy('inventory_transactions.created_at', 'desc')
        .limit(8),
      db('materials').where({ org_id: orgId }).groupBy('category').select('category').count('id as count').sum('total_value as value'),
      db('quality_inspections').where({ org_id: orgId }).groupBy('result').select('result').count('id as count'),
      db('materials').where({ org_id: orgId }).groupBy('status').select('status').count('id as count'),
    ]);

    let totalCNotes = 0, pendingCNotes = 0, totalSIVs = 0, pendingSIVs = 0;
    let pendingSIVList = [];
    let activeCNoteList = [];

    try {
      if (await db.schema.hasTable('consignment_notes')) {
        const cn1 = await db('consignment_notes').where({ org_id: orgId }).count('id as c').first();
        const cn2 = await db('consignment_notes').where({ org_id: orgId }).whereIn('status', ['draft', 'in_transit']).count('id as c').first();
        totalCNotes = +cn1.c;
        pendingCNotes = +cn2.c;
        activeCNoteList = await db('consignment_notes')
          .where({ org_id: orgId })
          .whereIn('status', ['draft', 'in_transit'])
          .orderBy('created_at', 'desc')
          .limit(5);
      }
      if (await db.schema.hasTable('store_issue_vouchers')) {
        const sv1 = await db('store_issue_vouchers').where({ org_id: orgId }).count('id as c').first();
        const sv2 = await db('store_issue_vouchers').where({ org_id: orgId, status: 'pending' }).count('id as c').first();
        totalSIVs = +sv1.c;
        pendingSIVs = +sv2.c;
        pendingSIVList = await db('store_issue_vouchers')
          .where({ org_id: orgId, status: 'pending' })
          .orderBy('created_at', 'desc')
          .limit(5);
      }
    } catch (_) {}

    // Real 6-month activity trend aggregated in JS (works identically on SQLite, node:sqlite & Postgres)
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({
        key,
        month: d.toLocaleString('en-US', { month: 'short' }),
        stockIn: 0,
        stockOut: 0,
        transactions: 0,
      });
    }
    const monthMap = new Map(months.map((m) => [m.key, m]));
    const allTxns = await db('inventory_transactions').where({ org_id: orgId }).select('type', 'quantity', 'created_at');
    for (const t of allTxns) {
      const dt = t.created_at ? new Date(t.created_at) : null;
      if (!dt || Number.isNaN(dt.getTime())) continue;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const bucket = monthMap.get(key);
      if (!bucket) continue;
      bucket.transactions += 1;
      if (t.type === 'stock_in' || t.type === 'return') bucket.stockIn += Number(t.quantity || 0);
      if (t.type === 'stock_out' || t.type === 'disposal') bucket.stockOut += Number(t.quantity || 0);
    }

    const lowStockTotalRow = await db('materials')
      .where({ org_id: orgId })
      .whereRaw('quantity <= min_stock_level AND min_stock_level > 0')
      .count('id as c')
      .first();

    const pendingInspTotalRow = await db('quality_inspections')
      .where({ org_id: orgId, result: 'pending' })
      .count('id as c')
      .first();

    res.json({
      kpis: {
        totalMaterials: +totalMaterials.c,
        inventoryValue: +(inventoryValue.v || 0),
        lowStockCount: +(lowStockTotalRow?.c || 0),
        pendingInspections: +(pendingInspTotalRow?.c || 0),
        totalVendors: +totalVendors.c,
        totalWarehouses: +totalWarehouses.c,
        activePOs: +activePOs.c,
        totalCNotes,
        pendingCNotes,
        totalSIVs,
        pendingSIVs,
      },
      recentMaterials,
      recentTransactions,
      lowStockItems,
      pendingInspectionsList,
      pendingSIVList,
      activeCNoteList,
      categoryBreakdown,
      statusBreakdown,
      monthlyTrend: months,
      qualityStats,
    });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to fetch dashboard data' }); }
};

// ─── Users (Admin) ─────────────────────────────────────────────────────────────
exports.getUsers = async (req, res) => {
  try {
    const users = await db('users')
      .where({ org_id: req.user.org_id })
      .select('id', 'name', 'email', 'role', 'department', 'phone', 'avatar_url', 'auth_provider', 'last_login_at', 'is_active', 'created_at')
      .orderBy('created_at', 'desc');
    res.json(users);
  } catch (e) { res.status(500).json({ error: 'Failed to fetch users' }); }
};

exports.createUser = async (req, res) => {
  try {
    const bcrypt = require('bcryptjs');
    const email = String(req.body.email || '').trim().toLowerCase();
    const role = VALID_ROLES.includes(req.body.role) ? req.body.role : 'viewer';
    if (!req.body.name || !email) return res.status(400).json({ error: 'Name and email are required' });

    const existing = await db('users').where({ email }).first();
    if (existing) return res.status(409).json({ error: 'A user with this email already exists' });

    const hash = await bcrypt.hash(req.body.password || 'Welcome@123', 12);
    const user = await insertAndFetch('users', {
      id: uuidv4(),
      org_id: req.user.org_id,
      name: String(req.body.name).trim(),
      email,
      password_hash: hash,
      role,
      department: req.body.department || '',
      phone: req.body.phone || '',
      auth_provider: 'local',
      is_active: req.body.is_active !== false,
    });
    const { password_hash, reset_token, google_sub, ...safe } = user;
    res.status(201).json(safe);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to create user' }); }
};

exports.updateUser = async (req, res) => {
  try {
    const updates = { updated_at: new Date().toISOString() };
    if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
    if (req.body.department !== undefined) updates.department = req.body.department;
    if (req.body.phone !== undefined) updates.phone = req.body.phone;
    if (req.body.is_active !== undefined) updates.is_active = Boolean(req.body.is_active);
    if (req.body.role !== undefined && VALID_ROLES.includes(req.body.role)) updates.role = req.body.role;

    const u = await updateAndFetch('users', { id: req.params.id, org_id: req.user.org_id }, updates);
    if (!u) return res.status(404).json({ error: 'User not found' });
    const { password_hash, reset_token, google_sub, ...safe } = u;
    res.json(safe);
  } catch (e) { res.status(500).json({ error: 'Failed to update user' }); }
};

// ─── Workflows ─────────────────────────────────────────────────────────────────
exports.getWorkflows = async (req, res) => {
  try {
    const wf = await db('workflows').where({ org_id: req.user.org_id }).orderBy('name');
    res.json(wf.map((w) => parseJsonFields(w, ['stages'])));
  } catch (e) { res.status(500).json({ error: 'Failed to fetch workflows' }); }
};

exports.createWorkflow = async (req, res) => {
  try {
    const body = pick(req.body, ['name', 'stages', 'is_default']);
    if (body.stages && typeof body.stages !== 'string') body.stages = JSON.stringify(body.stages);
    const wf = await insertAndFetch('workflows', { ...body, id: uuidv4(), org_id: req.user.org_id });
    res.status(201).json(parseJsonFields(wf, ['stages']));
  } catch (e) { res.status(500).json({ error: 'Failed to create workflow' }); }
};

exports.updateWorkflow = async (req, res) => {
  try {
    const body = pick(req.body, ['name', 'stages', 'is_default']);
    if (body.stages && typeof body.stages !== 'string') body.stages = JSON.stringify(body.stages);
    const wf = await updateAndFetch('workflows', { id: req.params.id, org_id: req.user.org_id }, { ...body, updated_at: new Date().toISOString() });
    if (!wf) return res.status(404).json({ error: 'Workflow not found' });
    res.json(parseJsonFields(wf, ['stages']));
  } catch (e) { res.status(500).json({ error: 'Failed to update workflow' }); }
};

// ─── Organization ──────────────────────────────────────────────────────────────
exports.getOrg = async (req, res) => {
  try {
    const org = await db('organizations').where({ id: req.user.org_id }).first();
    res.json(parseJsonFields(org, ['settings']));
  } catch (e) { res.status(500).json({ error: 'Failed to fetch organization' }); }
};

exports.updateOrg = async (req, res) => {
  try {
    const updates = pick(req.body, ['name', 'industry', 'address', 'contact_email', 'contact_phone', 'logo_url', 'default_currency', 'default_unit', 'settings']);
    if (updates.settings && typeof updates.settings !== 'string') updates.settings = JSON.stringify(updates.settings);
    const org = await updateAndFetch('organizations', { id: req.user.org_id }, { ...updates, updated_at: new Date().toISOString() });
    res.json(parseJsonFields(org, ['settings']));
  } catch (e) { res.status(500).json({ error: 'Failed to update organization' }); }
};
