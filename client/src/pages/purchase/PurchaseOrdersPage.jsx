import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ReceiptText, Plus, X, Trash2 } from 'lucide-react';
import { purchaseOrderService, vendorsService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const PO_STATUSES = ['draft', 'sent', 'acknowledged', 'partial', 'received', 'closed', 'cancelled'];
const STATUS_CONFIG = {
  draft:        { color: 'var(--text-muted)',    bg: 'var(--surface-3)' },
  sent:         { color: 'var(--info)',          bg: 'var(--info-glow)' },
  acknowledged: { color: 'var(--primary-light)', bg: 'var(--primary-glow)' },
  partial:      { color: 'var(--warning)',       bg: 'var(--warning-glow)' },
  received:     { color: 'var(--accent)',        bg: 'var(--accent-glow)' },
  closed:       { color: 'var(--text-muted)',    bg: 'var(--surface-2)' },
  cancelled:    { color: 'var(--danger)',        bg: 'var(--danger-glow)' },
};

function POModal({ vendors, onClose, onSaved }) {
  const [form, setForm] = useState({ vendor_id: '', order_date: new Date().toISOString().split('T')[0], expected_delivery: '', notes: '', terms: '', subtotal: 0, tax: 0, discount: 0, total: 0 });
  const [items, setItems] = useState([{ description: '', quantity: 1, unit: 'pcs', unit_price: 0, total: 0 }]);
  const [loading, setLoading] = useState(false);

  const updateItem = (idx, key, value) => {
    const newItems = [...items];
    newItems[idx] = { ...newItems[idx], [key]: value };
    if (key === 'quantity' || key === 'unit_price') {
      newItems[idx].total = (newItems[idx].quantity || 0) * (newItems[idx].unit_price || 0);
    }
    setItems(newItems);
    const subtotal = newItems.reduce((a, i) => a + +(i.total || 0), 0);
    setForm((f) => ({ ...f, subtotal, total: subtotal + +(f.tax || 0) - +(f.discount || 0) }));
  };

  const addItem = () => setItems([...items, { description: '', quantity: 1, unit: 'pcs', unit_price: 0, total: 0 }]);
  const removeItem = (idx) => setItems(items.filter((_, i) => i !== idx));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.vendor_id) { toast.error('Select a vendor'); return; }
    setLoading(true);
    try {
      await purchaseOrderService.create({ ...form, items });
      toast.success('Purchase order created');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-xl">
        <div className="modal-header"><h2 className="modal-title"><ReceiptText size={18} /> New Purchase Order</h2><button className="modal-close" onClick={onClose}><X size={16} /></button></div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Vendor</label><select className="form-select" value={form.vendor_id} onChange={(e) => setForm({ ...form, vendor_id: e.target.value })} id="po-vendor"><option value="">— Select Vendor —</option>{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Order Date</label><input className="form-input" type="date" value={form.order_date} onChange={(e) => setForm({ ...form, order_date: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Expected Delivery</label><input className="form-input" type="date" value={form.expected_delivery} onChange={(e) => setForm({ ...form, expected_delivery: e.target.value })} /></div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <label className="form-label" style={{ margin: 0 }}>Line Items</label>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addItem} id="add-po-item"><Plus size={13} /> Add Item</button>
              </div>
              <div className="table-wrapper">
                <div className="table-scroll">
                  <table>
                    <thead><tr><th>Description</th><th style={{ width: 90 }}>Qty</th><th style={{ width: 95 }}>Unit</th><th style={{ width: 120 }}>Unit Price</th><th style={{ width: 110 }}>Total</th><th style={{ width: 42 }}></th></tr></thead>
                    <tbody>
                      {items.map((item, idx) => (
                        <tr key={idx}>
                          <td style={{ padding: 6 }}><input className="form-input" placeholder="Item description" value={item.description} onChange={(e) => updateItem(idx, 'description', e.target.value)} /></td>
                          <td style={{ padding: 6 }}><input className="form-input" type="number" value={item.quantity} onChange={(e) => updateItem(idx, 'quantity', +e.target.value)} /></td>
                          <td style={{ padding: 6 }}><select className="form-select" value={item.unit} onChange={(e) => updateItem(idx, 'unit', e.target.value)}>{['pcs', 'kg', 'tons', 'meters', 'liters', 'boxes', 'sets', 'units'].map((u) => <option key={u}>{u}</option>)}</select></td>
                          <td style={{ padding: 6 }}><input className="form-input" type="number" value={item.unit_price} onChange={(e) => updateItem(idx, 'unit_price', +e.target.value)} /></td>
                          <td className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--accent)' }}>₹{Number(item.total || 0).toLocaleString('en-IN')}</td>
                          <td style={{ padding: 6 }}>{items.length > 1 && <button type="button" className="btn btn-ghost btn-sm btn-icon" style={{ color: 'var(--danger)' }} onClick={() => removeItem(idx)}><Trash2 size={14} /></button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <div style={{ width: 280, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span className="text-muted">Subtotal</span><span className="font-mono tabular-nums" style={{ fontWeight: 600 }}>₹{Number(form.subtotal).toLocaleString('en-IN')}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                  <span className="text-muted">Tax (₹)</span>
                  <input className="form-input" type="number" style={{ width: 110, height: 32, textAlign: 'right' }} value={form.tax} onChange={(e) => { const v = +e.target.value; setForm((f) => ({ ...f, tax: v, total: f.subtotal + v - f.discount })); }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                  <span className="text-muted">Discount (₹)</span>
                  <input className="form-input" type="number" style={{ width: 110, height: 32, textAlign: 'right' }} value={form.discount} onChange={(e) => { const v = +e.target.value; setForm((f) => ({ ...f, discount: v, total: f.subtotal + f.tax - v })); }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderTop: '1px solid var(--border-light)', fontSize: 16, fontWeight: 800 }}>
                  <span>Total</span>
                  <span className="font-mono tabular-nums" style={{ color: 'var(--accent)' }}>₹{Number(form.total).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group"><label className="form-label">Notes</label><textarea className="form-textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Terms &amp; Conditions</label><textarea className="form-textarea" value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} /></div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading} id="po-submit">{loading ? 'Creating…' : 'Create Purchase Order'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PurchaseOrdersPage() {
  const navigate = useNavigate();
  const { canManage } = useAuth();
  const [pos, setPOs] = useState([]);
  const [total, setTotal] = useState(0);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const LIMIT = 15;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await purchaseOrderService.getAll({ page, limit: LIMIT, status: statusFilter });
      setPOs(data.data || []);
      setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [page, statusFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { vendorsService.getAll({ limit: 100 }).then(({ data }) => setVendors(data.data || [])).catch(() => {}); }, []);

  const updateStatus = async (po, status) => {
    try {
      await purchaseOrderService.update(po.id, { status });
      toast.success(`PO marked ${status}`);
      load();
    } catch { toast.error('Update failed'); }
  };

  const totalValue = pos.reduce((a, p) => a + +(p.total || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><ReceiptText size={22} /> Purchase Orders</h1>
          <p className="page-subtitle">{total} order{total !== 1 ? 's' : ''} · ₹{totalValue.toLocaleString('en-IN')} shown value</p>
        </div>
        <div className="page-actions">
          {canManage() && <button className="btn btn-primary" onClick={() => setModal(true)} id="create-po-btn"><Plus size={16} /> New PO</button>}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        <button className={`btn btn-sm ${statusFilter === '' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => { setStatusFilter(''); setPage(1); }}>All</button>
        {PO_STATUSES.map((s) => {
          const cfg = STATUS_CONFIG[s];
          const active = statusFilter === s;
          return (
            <button
              key={s}
              className="btn btn-sm"
              style={{
                background: active ? cfg.bg : 'var(--surface-2)',
                color: active ? cfg.color : 'var(--text-secondary)',
                border: `1px solid ${active ? cfg.color : 'var(--border)'}`,
                textTransform: 'capitalize',
              }}
              onClick={() => { setStatusFilter(s); setPage(1); }}
            >
              {s}
            </button>
          );
        })}
      </div>

      <div className="table-wrapper">
        <div className="table-scroll">
          <table>
            <thead><tr><th>PO Number</th><th>Vendor</th><th>Status</th><th>Order Date</th><th>Expected Delivery</th><th>Total (₹)</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>
              {loading ? [...Array(6)].map((_, i) => <tr key={i}><td colSpan={7}><div className="skeleton" style={{ height: 18 }} /></td></tr>) :
                pos.map((po) => {
                  const cfg = STATUS_CONFIG[po.status] || STATUS_CONFIG.draft;
                  return (
                    <tr key={po.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/purchase-orders/${po.id}`)}>
                      <td><code className="font-mono" style={{ fontSize: 12, color: 'var(--primary-light)', fontWeight: 700 }}>{po.po_number}</code></td>
                      <td style={{ fontWeight: 600, color: 'var(--text)' }}>{po.vendor_name || 'Unassigned'}</td>
                      <td><span className="badge badge-dot" style={{ background: cfg.bg, color: cfg.color }}>{po.status}</span></td>
                      <td className="font-mono" style={{ fontSize: 12 }}>{po.order_date ? format(new Date(po.order_date), 'dd MMM yyyy') : '—'}</td>
                      <td className="font-mono" style={{ fontSize: 12 }}>{po.expected_delivery ? format(new Date(po.expected_delivery), 'dd MMM yyyy') : '—'}</td>
                      <td className="font-mono tabular-nums" style={{ fontWeight: 700, color: 'var(--accent)' }}>₹{Number(po.total || 0).toLocaleString('en-IN')}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                          {po.status === 'draft' && canManage() && <button className="btn btn-primary btn-sm" onClick={() => updateStatus(po, 'sent')}>Send</button>}
                          {po.status === 'sent' && canManage() && <button className="btn btn-secondary btn-sm" onClick={() => updateStatus(po, 'received')}>Mark Received</button>}
                          {!['closed', 'cancelled', 'received'].includes(po.status) && canManage() && (
                            <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => updateStatus(po, 'cancelled')}>Cancel</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              {!loading && pos.length === 0 && <tr><td colSpan={7} className="table-empty"><div className="table-empty-icon"><ReceiptText size={32} /></div><div className="table-empty-text">No purchase orders</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {modal && <POModal vendors={vendors} onClose={() => setModal(false)} onSaved={() => { setModal(false); load(); }} />}
    </div>
  );
}
