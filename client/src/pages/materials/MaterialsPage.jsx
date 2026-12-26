import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  Plus,
  QrCode,
  Upload,
  Download,
  RefreshCw,
  Pencil,
  Trash2,
  AlertTriangle,
  ShoppingCart,
  X,
  Search,
} from 'lucide-react';
import { materialsService, vendorsService, purchaseOrderService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

const STATUS_COLORS = {
  received: '#5b6cfa',
  under_review: '#f59e0b',
  quality_check: '#8b5cf6',
  approved: '#10b981',
  stored: '#0ea5e9',
  issued: '#64748b',
  rejected: '#f43f5e',
};

const STATUSES = ['received', 'under_review', 'quality_check', 'approved', 'stored', 'issued', 'rejected'];
const UNITS = ['pcs', 'kg', 'tons', 'meters', 'liters', 'boxes', 'sets', 'rolls', 'sheets', 'units'];

function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ''));
  return lines.slice(1).map((line) => {
    const vals = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || line.split(',');
    const row = {};
    headers.forEach((h, i) => {
      row[h] = (vals[i] || '').replace(/^"|"$/g, '').trim();
    });
    return {
      name: row.name || '',
      category: row.category || '',
      sku: row.sku || '',
      quantity: row.quantity ? Number(row.quantity) : 0,
      unit: row.unit || 'pcs',
      cost: row.cost ? Number(row.cost) : 0,
      min_stock_level: row.min_stock_level ? Number(row.min_stock_level) : 0,
      reorder_level: row.reorder_level ? Number(row.reorder_level) : 0,
      status: STATUSES.includes(row.status) ? row.status : 'received',
      description: row.description || '',
    };
  }).filter((r) => r.name);
}

function BulkImportModal({ onClose, onImported }) {
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const parsed = parseCSV(String(ev.target?.result || ''));
      setRows(parsed);
      if (parsed.length === 0) toast.error('No valid rows found in CSV');
    };
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const csv = [
      'name,category,sku,quantity,unit,cost,min_stock_level,reorder_level,status,description',
      'Aluminum Sheet 4mm,Raw Material,AL-4MM-01,120,sheets,1450,30,60,received,6061 industrial grade',
      'Circuit Breaker 32A,Electrical,CB-32A-09,65,pcs,620,20,40,approved,DIN rail mount MCB',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smimp_materials_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (!rows.length) return;
    setLoading(true);
    try {
      const { data } = await materialsService.bulkImport(rows);
      toast.success(`Imported ${data.imported} material${data.imported !== 1 ? 's' : ''}`);
      onImported();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Bulk import failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <h2 className="modal-title"><Upload size={18} /> Bulk Import Materials (CSV)</h2>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 14, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>Upload a CSV spreadsheet</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Columns: name, category, sku, quantity, unit, cost, min_stock_level, reorder_level, status</div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={downloadTemplate}>
              <Download size={14} /> Template CSV
            </button>
          </div>

          <label style={{ border: '1.5px dashed var(--border-light)', borderRadius: 12, padding: 26, textAlign: 'center', cursor: 'pointer', background: 'var(--bg-secondary)' }}>
            <input type="file" accept=".csv,text/csv" onChange={handleFile} style={{ display: 'none' }} />
            <Upload size={24} style={{ color: 'var(--primary-light)', marginBottom: 6 }} />
            <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>
              {fileName || 'Click to choose a .csv file'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              {rows.length ? `${rows.length} valid row(s) ready to import` : 'UTF-8 CSV files up to 5MB'}
            </div>
          </label>

          {rows.length > 0 && (
            <div className="table-wrapper" style={{ maxHeight: 240, overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr><th>Name</th><th>Category</th><th>SKU</th><th>Qty</th><th>Cost</th></tr>
                </thead>
                <tbody>
                  {rows.slice(0, 12).map((r, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 600, color: 'var(--text)' }}>{r.name}</td>
                      <td>{r.category || '—'}</td>
                      <td className="font-mono">{r.sku || '—'}</td>
                      <td className="font-mono">{r.quantity} {r.unit}</td>
                      <td className="font-mono">₹{r.cost}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!rows.length || loading} onClick={handleImport}>
            {loading ? <><div className="spinner" /> Importing…</> : `Import ${rows.length} Row${rows.length !== 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function MaterialModal({ material, vendors, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: '', category: '', sku: '', vendor_id: '', quantity: '', unit: 'pcs',
    cost: '', location_id: '', status: 'received', description: '', brand: '',
    min_stock_level: '', reorder_level: '', hsn_code: '', serial_number: '', batch_number: '',
    ...material,
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name) { toast.error('Material name is required'); return; }
    setLoading(true);
    try {
      if (material?.id) {
        await materialsService.update(material.id, form);
        toast.success('Material updated');
      } else {
        await materialsService.create(form);
        toast.success('Material created');
      }
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save material');
    } finally { setLoading(false); }
  };

  const f = (k) => ({ value: form[k] ?? '', onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <h2 className="modal-title"><Package size={18} /> {material?.id ? 'Edit Material' : 'New Material'}</h2>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Material Name</label>
                <input className="form-input" placeholder="e.g. Copper Cable 25mm²" {...f('name')} id="mat-name" />
              </div>
              <div className="form-group">
                <label className="form-label">Category</label>
                <input className="form-input" placeholder="e.g. Electrical" {...f('category')} id="mat-category" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">SKU</label><input className="form-input" placeholder="Stock Keeping Unit" {...f('sku')} id="mat-sku" /></div>
              <div className="form-group"><label className="form-label">HSN Code</label><input className="form-input" placeholder="HSN/SAC Code" {...f('hsn_code')} /></div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Vendor</label>
                <select className="form-select" {...f('vendor_id')} id="mat-vendor">
                  <option value="">— Select Vendor —</option>
                  {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-select" {...f('status')} id="mat-status">
                  {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Quantity</label><input className="form-input" type="number" step="any" min="0" placeholder="0" {...f('quantity')} id="mat-qty" /></div>
              <div className="form-group"><label className="form-label">Unit</label><select className="form-select" {...f('unit')}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Unit Cost (₹)</label><input className="form-input" type="number" step="any" min="0" placeholder="0.00" {...f('cost')} id="mat-cost" /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Min Stock Level</label><input className="form-input" type="number" step="any" min="0" placeholder="Alert threshold" {...f('min_stock_level')} /></div>
              <div className="form-group"><label className="form-label">Reorder Level</label><input className="form-input" type="number" step="any" min="0" placeholder="Target restock" {...f('reorder_level')} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Brand</label><input className="form-input" placeholder="Brand name" {...f('brand')} /></div>
              <div className="form-group"><label className="form-label">Serial Number</label><input className="form-input" placeholder="Serial #" {...f('serial_number')} /></div>
              <div className="form-group"><label className="form-label">Batch Number</label><input className="form-input" placeholder="Batch #" {...f('batch_number')} /></div>
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-textarea" placeholder="Material description, specifications…" {...f('description')} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading} id="mat-save-btn">
              {loading ? <><div className="spinner" /> Saving…</> : material?.id ? 'Update Material' : 'Create Material'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function MaterialsPage() {
  const navigate = useNavigate();
  const { canManage, isAdmin } = useAuth();
  const [materials, setMaterials] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [categories, setCategories] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const LIMIT = 15;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await materialsService.getAll({
        page,
        limit: LIMIT,
        search,
        category,
        status,
        low_stock: lowStockOnly ? 'true' : undefined,
      });
      setMaterials(data.data);
      setTotal(data.total);
    } catch {} finally { setLoading(false); }
  }, [page, search, category, status, lowStockOnly]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    materialsService.getCategories().then(({ data }) => setCategories(data)).catch(() => {});
    vendorsService.getAll({ limit: 100 }).then(({ data }) => setVendors(data.data || [])).catch(() => {});
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this material? This action cannot be undone.')) return;
    try {
      await materialsService.delete(id);
      toast.success('Material deleted');
      load();
    } catch (err) { toast.error(err.response?.data?.error || 'Delete failed'); }
  };

  const handleQuickPO = async (m) => {
    try {
      const { data: po } = await purchaseOrderService.createFromLowStock(m.id);
      toast.success(`Draft ${po.po_number} created`);
      navigate(`/purchase-orders/${po.id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not draft PO');
    }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Package size={22} /> Materials</h1>
          <p className="page-subtitle">{total.toLocaleString('en-IN')} material{total !== 1 ? 's' : ''} in catalog</p>
        </div>
        <div className="page-actions">
          {canManage() && (
            <>
              <button className="btn btn-secondary" onClick={() => setImportOpen(true)} id="materials-import-btn">
                <Upload size={15} /> Import CSV
              </button>
              <button className="btn btn-secondary" onClick={() => navigate('/qr')} id="materials-qr-btn">
                <QrCode size={15} /> QR Scan
              </button>
              <button className="btn btn-primary" onClick={() => setModal('create')} id="materials-add-btn">
                <Plus size={16} /> New Material
              </button>
            </>
          )}
        </div>
      </div>

      <div className="table-wrapper">
        <div className="table-toolbar">
          <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 280 }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              className="form-input"
              style={{ paddingLeft: 32 }}
              placeholder="Search name, ID, SKU…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              id="materials-search"
            />
          </div>
          <select className="form-select" style={{ maxWidth: 180 }} value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} id="materials-category-filter">
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="form-select" style={{ maxWidth: 160 }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} id="materials-status-filter">
            <option value="">All Statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
          <button
            className={`btn btn-sm ${lowStockOnly ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setLowStockOnly((v) => !v); setPage(1); }}
            style={lowStockOnly ? { background: 'var(--warning)', borderColor: 'var(--warning)', boxShadow: 'none' } : undefined}
          >
            <AlertTriangle size={13} /> Low Stock
          </button>
          <div className="table-toolbar-right">
            <button className="btn btn-secondary btn-sm" onClick={load}><RefreshCw size={13} /> Refresh</button>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Material</th>
                <th>Category</th>
                <th>Vendor</th>
                <th>Stock</th>
                <th>Value (₹)</th>
                <th>Status</th>
                <th>Location</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(7)].map((_, i) => <tr key={i}><td colSpan={9}><div className="skeleton" style={{ height: 18 }} /></td></tr>)
              ) : materials.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="table-empty">
                      <div className="table-empty-icon"><Package size={32} /></div>
                      <div className="table-empty-text">No materials found</div>
                      <div className="table-empty-sub">{search || lowStockOnly ? 'Adjust your filters to see more results' : 'Add your first material or import via CSV'}</div>
                    </div>
                  </td>
                </tr>
              ) : (
                materials.map((m) => {
                  const isLow = Number(m.min_stock_level) > 0 && Number(m.quantity) <= Number(m.min_stock_level);
                  const stColor = STATUS_COLORS[m.status] || '#8292aa';
                  return (
                    <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/materials/${m.id}`)}>
                      <td><code className="font-mono" style={{ fontSize: 12, color: 'var(--primary-light)' }}>{m.material_id}</code></td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text)' }}>{m.name}</div>
                        {m.sku && <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>SKU: {m.sku}</div>}
                      </td>
                      <td><span className="badge badge-neutral">{m.category || '—'}</span></td>
                      <td style={{ fontSize: 12.5 }}>{m.vendor_name || <span className="text-muted">—</span>}</td>
                      <td className="font-mono tabular-nums" style={{ fontSize: 12.5 }}>
                        <span style={{ color: isLow ? 'var(--warning)' : 'var(--text)', fontWeight: isLow ? 700 : 500 }}>
                          {Number(m.quantity).toLocaleString('en-IN')}
                        </span>{' '}
                        <span style={{ color: 'var(--text-muted)' }}>{m.unit}</span>
                        {isLow && <AlertTriangle size={13} style={{ color: 'var(--warning)', marginLeft: 5, verticalAlign: 'middle' }} />}
                      </td>
                      <td className="font-mono tabular-nums" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                        ₹{Number(m.total_value || 0).toLocaleString('en-IN')}
                      </td>
                      <td>
                        <span className="badge badge-dot" style={{ background: `${stColor}20`, color: stColor }}>
                          {m.status?.replace('_', ' ')}
                        </span>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        {m.warehouse_name ? (
                          <div>
                            <div style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>{m.warehouse_name}</div>
                            <div className="font-mono" style={{ color: 'var(--text-muted)', fontSize: 11 }}>{m.zone}-{m.rack}-{m.shelf}</div>
                          </div>
                        ) : '—'}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                          {isLow && canManage() && (
                            <button className="btn btn-secondary btn-sm btn-icon" onClick={() => handleQuickPO(m)} title="Draft reorder PO" style={{ color: 'var(--warning)' }}>
                              <ShoppingCart size={14} />
                            </button>
                          )}
                          {canManage() && (
                            <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setModal(m)} title="Edit" id={`edit-mat-${m.id}`}>
                              <Pencil size={14} />
                            </button>
                          )}
                          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => navigate(`/qr?material=${m.id}`)} title="QR Code">
                            <QrCode size={14} />
                          </button>
                          {isAdmin() && (
                            <button className="btn btn-ghost btn-sm btn-icon" onClick={() => handleDelete(m.id)} title="Delete" style={{ color: 'var(--danger)' }}>
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="pagination">
            <span className="pagination-info">
              Showing {Math.min((page - 1) * LIMIT + 1, total)}–{Math.min(page * LIMIT, total)} of {total.toLocaleString('en-IN')}
            </span>
            <div className="pagination-controls">
              <button className="page-btn" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>‹</button>
              {[...Array(Math.min(totalPages, 5))].map((_, i) => {
                const p = i + 1;
                return <button key={p} className={`page-btn${page === p ? ' active' : ''}`} onClick={() => setPage(p)}>{p}</button>;
              })}
              <button className="page-btn" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>›</button>
            </div>
          </div>
        )}
      </div>

      {modal && (
        <MaterialModal
          material={modal === 'create' ? null : modal}
          vendors={vendors}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); load(); }}
        />
      )}
      {importOpen && (
        <BulkImportModal
          onClose={() => setImportOpen(false)}
          onImported={() => { setImportOpen(false); load(); }}
        />
      )}
    </div>
  );
}
