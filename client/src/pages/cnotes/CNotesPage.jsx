import { useState, useEffect, useCallback } from 'react';
import { FileText, Plus, Pencil, Trash2, Search, X } from 'lucide-react';
import { cnoteService, vendorsService, materialsService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

const STATUS_COLORS = { draft: '#8292aa', in_transit: '#f59e0b', received: '#10b981', verified: '#5b6cfa', rejected: '#f43f5e' };
const STATUSES = ['draft', 'in_transit', 'received', 'verified', 'rejected'];

export default function CNotesPage() {
  const { canManage, isAdmin } = useAuth();
  const [cnotes, setCNotes] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [vendorFilter, setVendorFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [form, setForm] = useState({});

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await cnoteService.getAll({ page, limit: 15, search, status: statusFilter, vendor_id: vendorFilter });
      setCNotes(data.data);
      setTotal(data.total);
    } catch { toast.error('Failed to load C-Notes'); }
    finally { setLoading(false); }
  }, [page, search, statusFilter, vendorFilter]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => {
    vendorsService.getAll({ limit: 100 }).then(({ data }) => setVendors(data.data)).catch(() => {});
    materialsService.getAll({ limit: 200 }).then(({ data }) => setMaterials(data.data || data)).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ vendor_id: '', material_id: '', quantity: '', transporter_name: '', vehicle_number: '', dispatch_date: '', arrival_date: '', po_number: '', invoice_number: '', status: 'draft', remarks: '', vendor_code: '' });
    setShowModal(true);
  };

  const openEdit = (cn) => {
    setEditing(cn);
    setForm({
      vendor_id: cn.vendor_id || '', material_id: cn.material_id || '', quantity: cn.quantity || '',
      transporter_name: cn.transporter_name || '', vehicle_number: cn.vehicle_number || '',
      dispatch_date: cn.dispatch_date || '', arrival_date: cn.arrival_date || '',
      po_number: cn.po_number || '', invoice_number: cn.invoice_number || '',
      status: cn.status || 'draft', remarks: cn.remarks || '', vendor_code: cn.vendor_code || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) { await cnoteService.update(editing.id, form); toast.success('C-Note updated'); }
      else { await cnoteService.create(form); toast.success('C-Note created'); }
      setShowModal(false);
      fetchData();
    } catch (err) { toast.error(err.response?.data?.error || 'Operation failed'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this C-Note?')) return;
    try { await cnoteService.delete(id); toast.success('C-Note deleted'); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Delete failed'); }
  };

  const totalPages = Math.ceil(total / 15);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><FileText size={22} /> Consignment Notes</h1>
          <p className="page-subtitle">Inbound vendor dispatches, transporter logs, and gate arrival verification</p>
        </div>
        {canManage() && (
          <div className="page-actions">
            <button className="btn btn-primary" onClick={openCreate} id="create-cnote-btn"><Plus size={16} /> New C-Note</button>
          </div>
        )}
      </div>

      <div className="table-wrapper">
        <div className="table-toolbar">
          <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 260 }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input className="form-input" style={{ paddingLeft: 32 }} placeholder="Search C-Notes…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} id="cnote-search" />
          </div>
          <select className="form-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} style={{ maxWidth: 160 }} id="cnote-status-filter">
            <option value="">All Statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
          <select className="form-select" value={vendorFilter} onChange={(e) => { setVendorFilter(e.target.value); setPage(1); }} style={{ maxWidth: 200 }} id="cnote-vendor-filter">
            <option value="">All Vendors</option>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          <div className="table-toolbar-right">
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{total} record{total !== 1 ? 's' : ''}</span>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>C-Note #</th>
                <th>Vendor</th>
                <th>Material</th>
                <th>Qty</th>
                <th>Transporter</th>
                <th>Vehicle</th>
                <th>Dispatch</th>
                <th>Arrival</th>
                <th>PO / Invoice</th>
                <th>Status</th>
                {canManage() && <th style={{ textAlign: 'right' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(5)].map((_, i) => <tr key={i}><td colSpan={11}><div className="skeleton" style={{ height: 18 }} /></td></tr>)
              ) : cnotes.length === 0 ? (
                <tr><td colSpan={11} className="table-empty"><div className="table-empty-icon"><FileText size={32} /></div><div className="table-empty-text">No C-Notes found</div></td></tr>
              ) : (
                cnotes.map((cn) => (
                  <tr key={cn.id}>
                    <td><code className="font-mono" style={{ fontWeight: 700, fontSize: 12, color: 'var(--primary-light)' }}>{cn.cnote_number}</code></td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text)' }}>{cn.vendor_name}</div>
                      {cn.vendor_code && <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{cn.vendor_code}</div>}
                    </td>
                    <td>{cn.material_name}</td>
                    <td className="font-mono tabular-nums">{Number(cn.quantity).toLocaleString('en-IN')} {cn.unit}</td>
                    <td>{cn.transporter_name || '—'}</td>
                    <td className="font-mono" style={{ fontSize: 12 }}>{cn.vehicle_number || '—'}</td>
                    <td className="font-mono" style={{ fontSize: 12 }}>{cn.dispatch_date || '—'}</td>
                    <td className="font-mono" style={{ fontSize: 12 }}>{cn.arrival_date || '—'}</td>
                    <td className="font-mono" style={{ fontSize: 11.5 }}>
                      <div>{cn.po_number || '—'}</div>
                      <div style={{ color: 'var(--text-muted)' }}>{cn.invoice_number || ''}</div>
                    </td>
                    <td>
                      <span className="badge badge-dot" style={{ background: `${STATUS_COLORS[cn.status] || '#888'}20`, color: STATUS_COLORS[cn.status] || '#888' }}>
                        {cn.status?.replace('_', ' ')}
                      </span>
                    </td>
                    {canManage() && (
                      <td>
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openEdit(cn)} title="Edit"><Pencil size={14} /></button>
                          {isAdmin() && (
                            <button className="btn btn-ghost btn-sm btn-icon" onClick={() => handleDelete(cn.id)} title="Delete" style={{ color: 'var(--danger)' }}><Trash2 size={14} /></button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="pagination">
            <span className="pagination-info">Page {page} of {totalPages}</span>
            <div className="pagination-controls">
              <button className="page-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>‹</button>
              <button className="page-btn" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>›</button>
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal modal-lg">
            <div className="modal-header">
              <h2 className="modal-title"><FileText size={18} /> {editing ? 'Edit C-Note' : 'Create New C-Note'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div className="form-group">
                  <label className="form-label required">Vendor</label>
                  <select className="form-select" value={form.vendor_id} onChange={(e) => setForm({ ...form, vendor_id: e.target.value })} required>
                    <option value="">Select Vendor</option>
                    {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Vendor Code</label>
                  <input className="form-input" value={form.vendor_code} onChange={(e) => setForm({ ...form, vendor_code: e.target.value })} placeholder="e.g. V-TATA" />
                </div>
                <div className="form-group">
                  <label className="form-label required">Material</label>
                  <select className="form-select" value={form.material_id} onChange={(e) => setForm({ ...form, material_id: e.target.value })} required>
                    <option value="">Select Material</option>
                    {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.material_id})</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label required">Quantity</label>
                  <input className="form-input" type="number" step="any" min="0" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
                </div>
                <div className="form-group"><label className="form-label">Transporter Name</label><input className="form-input" value={form.transporter_name} onChange={(e) => setForm({ ...form, transporter_name: e.target.value })} placeholder="e.g. Blue Dart" /></div>
                <div className="form-group"><label className="form-label">Vehicle Number</label><input className="form-input" value={form.vehicle_number} onChange={(e) => setForm({ ...form, vehicle_number: e.target.value })} placeholder="e.g. MH-01-AB-1234" /></div>
                <div className="form-group"><label className="form-label">Dispatch Date</label><input className="form-input" type="date" value={form.dispatch_date} onChange={(e) => setForm({ ...form, dispatch_date: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">Arrival Date</label><input className="form-input" type="date" value={form.arrival_date} onChange={(e) => setForm({ ...form, arrival_date: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">PO Number</label><input className="form-input" value={form.po_number} onChange={(e) => setForm({ ...form, po_number: e.target.value })} placeholder="e.g. PO-2026-0001" /></div>
                <div className="form-group"><label className="form-label">Invoice Number</label><input className="form-input" value={form.invoice_number} onChange={(e) => setForm({ ...form, invoice_number: e.target.value })} placeholder="e.g. INV-001" /></div>
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Remarks</label>
                  <textarea className="form-textarea" rows={2} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Update C-Note' : 'Create C-Note'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
