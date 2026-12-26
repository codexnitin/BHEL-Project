import { useState, useEffect, useCallback } from 'react';
import {
  Boxes,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  SlidersHorizontal,
  Undo2,
  Trash2,
  RefreshCw,
  X,
  BarChart3,
} from 'lucide-react';
import { inventoryService, materialsService, warehousesService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const TXN_TYPES = ['stock_in', 'stock_out', 'transfer', 'adjustment', 'return', 'disposal'];
const TYPE_CONFIG = {
  stock_in:   { label: 'Stock In',   color: 'var(--accent)',    icon: ArrowDownLeft },
  stock_out:  { label: 'Stock Out',  color: 'var(--danger)',    icon: ArrowUpRight },
  transfer:   { label: 'Transfer',   color: 'var(--info)',      icon: ArrowLeftRight },
  adjustment: { label: 'Adjustment', color: 'var(--warning)',   icon: SlidersHorizontal },
  return:     { label: 'Return',     color: 'var(--secondary)', icon: Undo2 },
  disposal:   { label: 'Disposal',   color: 'var(--text-muted)',icon: Trash2 },
};

function TransactionModal({ materials, warehouses, onClose, onSaved }) {
  const [form, setForm] = useState({ material_id: '', type: 'stock_in', quantity: '', to_location_id: '', from_location_id: '', notes: '', reference_number: '', unit_cost: '' });
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (warehouses.length > 0) {
      setLocations(warehouses.flatMap((wh) => (wh.locations || []).map((l) => ({ ...l, warehouse_name: wh.name }))));
    }
  }, [warehouses]);

  const f = (k) => ({ value: form[k] || '', onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.material_id || !form.quantity) { toast.error('Material and quantity are required'); return; }
    setLoading(true);
    try {
      await inventoryService.createTransaction(form);
      toast.success('Transaction recorded');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.error || 'Transaction failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <h2 className="modal-title"><Boxes size={17} /> Record Transaction</h2>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="form-label required">Transaction Type</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginTop: 6 }}>
                {TXN_TYPES.map((t) => {
                  const cfg = TYPE_CONFIG[t];
                  const Icon = cfg.icon;
                  const active = form.type === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      className="action-row"
                      style={{
                        flexDirection: 'column',
                        gap: 4,
                        padding: '10px 8px',
                        cursor: 'pointer',
                        borderColor: active ? cfg.color : undefined,
                        background: active ? 'var(--surface-2)' : undefined,
                        color: active ? cfg.color : 'var(--text-secondary)',
                        fontWeight: 600,
                        fontSize: 12,
                      }}
                      onClick={() => setForm({ ...form, type: t })}
                    >
                      <Icon size={16} />
                      <span>{cfg.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Material</label>
                <select className="form-select" value={form.material_id} onChange={(e) => setForm({ ...form, material_id: e.target.value })} id="txn-material">
                  <option value="">— Select Material —</option>
                  {materials.map((m) => <option key={m.id} value={m.id}>{m.name} — {m.quantity} {m.unit}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label required">Quantity</label>
                <input className="form-input" type="number" step="0.001" placeholder="0" {...f('quantity')} id="txn-qty" />
              </div>
            </div>

            {form.type === 'transfer' && (
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">From Location</label>
                  <select className="form-select" {...f('from_location_id')}>
                    <option value="">— Select —</option>
                    {locations.map((l) => <option key={l.id} value={l.id}>{l.warehouse_name} · {l.zone}-{l.rack}-{l.shelf}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">To Location</label>
                  <select className="form-select" {...f('to_location_id')}>
                    <option value="">— Select —</option>
                    {locations.map((l) => <option key={l.id} value={l.id}>{l.warehouse_name} · {l.zone}-{l.rack}-{l.shelf}</option>)}
                  </select>
                </div>
              </div>
            )}

            <div className="form-row">
              <div className="form-group"><label className="form-label">Reference #</label><input className="form-input" placeholder="PO#, GRN#, SIV#" {...f('reference_number')} /></div>
              <div className="form-group"><label className="form-label">Unit Cost (₹)</label><input className="form-input" type="number" placeholder="0.00" {...f('unit_cost')} /></div>
            </div>
            <div className="form-group"><label className="form-label">Notes</label><textarea className="form-textarea" placeholder="Reason for transaction…" {...f('notes')} /></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading} id="txn-submit">{loading ? 'Recording…' : 'Record Transaction'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function InventoryPage() {
  const { canManage } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [total, setTotal] = useState(0);
  const [materials, setMaterials] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const LIMIT = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await inventoryService.getTransactions({ page, limit: LIMIT, type: typeFilter });
      setTransactions(data.data || []);
      setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [page, typeFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    materialsService.getAll({ limit: 200 }).then(({ data }) => setMaterials(data.data || [])).catch(() => {});
    warehousesService.getAll().then(({ data }) => setWarehouses(data || [])).catch(() => {});
  }, []);

  const stockIn = transactions.filter((t) => t.type === 'stock_in').reduce((a, t) => a + +t.quantity, 0);
  const stockOut = transactions.filter((t) => t.type === 'stock_out').reduce((a, t) => a + +t.quantity, 0);
  const transfers = transactions.filter((t) => t.type === 'transfer').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Boxes size={20} /> Inventory Ledger</h1>
          <p className="page-subtitle">{total.toLocaleString('en-IN')} total stock transactions</p>
        </div>
        <div className="page-actions">
          {canManage() && <button className="btn btn-primary" onClick={() => setModal(true)} id="new-txn-btn"><Plus size={14} /> New Transaction</button>}
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header"><span className="kpi-label">Stock In</span><div className="kpi-icon" style={{ color: 'var(--accent)' }}><ArrowDownLeft size={14} /></div></div>
          <div className="kpi-value">{stockIn.toLocaleString('en-IN')}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-header"><span className="kpi-label">Stock Out</span><div className="kpi-icon" style={{ color: 'var(--danger)' }}><ArrowUpRight size={14} /></div></div>
          <div className="kpi-value">{stockOut.toLocaleString('en-IN')}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-header"><span className="kpi-label">Transfers</span><div className="kpi-icon" style={{ color: 'var(--info)' }}><ArrowLeftRight size={14} /></div></div>
          <div className="kpi-value">{transfers}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-header"><span className="kpi-label">Records</span><div className="kpi-icon"><BarChart3 size={14} /></div></div>
          <div className="kpi-value">{total.toLocaleString('en-IN')}</div>
        </div>
      </div>

      <div className="table-wrapper">
        <div className="table-toolbar">
          <span className="card-title">Transaction History</span>
          <div className="table-toolbar-right">
            <select className="form-select" style={{ maxWidth: 165 }} value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} id="txn-type-filter">
              <option value="">All Types</option>
              {TXN_TYPES.map((t) => <option key={t} value={t}>{TYPE_CONFIG[t].label}</option>)}
            </select>
            <button className="btn btn-secondary btn-sm btn-icon" onClick={load} title="Refresh"><RefreshCw size={13} /></button>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Date</th><th>Material</th><th>Type</th><th>Quantity</th><th>Reference</th><th>By</th><th>Notes</th></tr></thead>
            <tbody>
              {loading ? [...Array(6)].map((_, i) => <tr key={i}><td colSpan={7}><div className="skeleton" style={{ height: 16 }} /></td></tr>) :
                transactions.map((t) => {
                  const cfg = TYPE_CONFIG[t.type] || TYPE_CONFIG.stock_in;
                  return (
                    <tr key={t.id}>
                      <td className="font-mono" style={{ fontSize: 11.5 }}>{t.created_at ? format(new Date(t.created_at), 'dd MMM yy, HH:mm') : '—'}</td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text)' }}>{t.material_name}</div>
                        <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.mat_id}</div>
                      </td>
                      <td><span className="badge badge-neutral badge-dot" style={{ color: cfg.color }}>{cfg.label}</span></td>
                      <td className="font-mono tabular-nums" style={{ fontWeight: 600, color: t.type === 'stock_in' ? 'var(--accent)' : t.type === 'stock_out' ? 'var(--danger)' : 'var(--text)' }}>
                        {t.type === 'stock_out' || t.type === 'disposal' ? '-' : '+'}{Number(t.quantity).toLocaleString('en-IN')}
                      </td>
                      <td className="font-mono" style={{ fontSize: 12 }}>{t.reference_number || '—'}</td>
                      <td style={{ fontSize: 12.5 }}>{t.created_by_name || '—'}</td>
                      <td style={{ fontSize: 12, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.notes || '—'}</td>
                    </tr>
                  );
                })}
              {!loading && transactions.length === 0 && (
                <tr><td colSpan={7} className="table-empty"><div className="table-empty-icon"><Boxes size={28} /></div><div className="table-empty-text">No transactions recorded</div></td></tr>
              )}
            </tbody>
          </table>
        </div>
        {Math.ceil(total / LIMIT) > 1 && (
          <div className="pagination">
            <span className="pagination-info">Page {page} of {Math.ceil(total / LIMIT)}</span>
            <div className="pagination-controls">
              <button className="page-btn" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>‹</button>
              <button className="page-btn" disabled={page >= Math.ceil(total / LIMIT)} onClick={() => setPage((p) => p + 1)}>›</button>
            </div>
          </div>
        )}
      </div>

      {modal && <TransactionModal materials={materials} warehouses={warehouses} onClose={() => setModal(false)} onSaved={() => { setModal(false); load(); }} />}
    </div>
  );
}
