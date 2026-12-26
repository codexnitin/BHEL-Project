import { useState, useEffect, useCallback } from 'react';
import {
  ClipboardCheck,
  Plus,
  Check,
  X,
  PackageCheck,
  Pencil,
  Trash2,
  Printer,
  Search,
} from 'lucide-react';
import { sivService, materialsService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

const STATUS_COLORS = { pending: '#f59e0b', approved: '#5b6cfa', issued: '#10b981', rejected: '#f43f5e', returned: '#8292aa' };
const STATUSES = ['pending', 'approved', 'issued', 'rejected', 'returned'];
const DEPARTMENTS = ['Assembly Line 1', 'Assembly Line 2', 'Assembly Line 3', 'Fabrication Shop', 'Maintenance', 'Safety Department', 'Quality Control', 'DTG', 'Stores', 'IT'];

function PrintVoucherModal({ siv, onClose }) {
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header no-print">
          <h2 className="modal-title"><Printer size={18} /> Store Issue Voucher — {siv.siv_number}</h2>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid var(--border)', paddingBottom: 14 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800 }}>SMIMP</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Smart Material &amp; Inventory Management Platform</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="font-mono" style={{ fontSize: 16, fontWeight: 700, color: 'var(--primary-light)' }}>{siv.siv_number}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'capitalize' }}>Status: {siv.status}</div>
            </div>
          </div>

          <div className="form-row" style={{ gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div><div className="form-hint">Material</div><div style={{ fontWeight: 700, fontSize: 14 }}>{siv.material_name}</div></div>
            <div><div className="form-hint">Quantity Issued</div><div className="font-mono" style={{ fontWeight: 700, fontSize: 15 }}>{Number(siv.quantity_issued).toLocaleString('en-IN')}</div></div>
            <div><div className="form-hint">Department</div><div style={{ fontWeight: 600 }}>{siv.department}</div></div>
            <div><div className="form-hint">Requested By</div><div style={{ fontWeight: 600 }}>{siv.requested_by}</div></div>
            <div><div className="form-hint">Approved By</div><div style={{ fontWeight: 600 }}>{siv.approved_by_name || 'Pending'}</div></div>
            <div><div className="form-hint">Date Issued</div><div className="font-mono">{siv.date_issued || 'Not yet issued'}</div></div>
          </div>

          {siv.remarks && (
            <div style={{ padding: 12, borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div className="form-hint">Remarks</div>
              <div style={{ fontSize: 13, marginTop: 2 }}>{siv.remarks}</div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, marginTop: 28, paddingTop: 12 }}>
            {['Requested By', 'Approved By', 'Issued By (Store)'].map((label) => (
              <div key={label} style={{ borderTop: '1px solid var(--border-light)', paddingTop: 8, fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                {label}
              </div>
            ))}
          </div>
        </div>
        <div className="modal-footer no-print">
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
          <button className="btn btn-primary" onClick={() => window.print()}><Printer size={15} /> Print Voucher</button>
        </div>
      </div>
    </div>
  );
}

export default function SIVPage() {
  const { canManage, isAdmin } = useAuth();
  const [sivs, setSIVs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [printing, setPrinting] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [form, setForm] = useState({});

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await sivService.getAll({ page, limit: 15, search, status: statusFilter, department: deptFilter });
      setSIVs(data.data);
      setTotal(data.total);
    } catch { toast.error('Failed to load SIVs'); }
    finally { setLoading(false); }
  }, [page, search, statusFilter, deptFilter]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => {
    materialsService.getAll({ limit: 200 }).then(({ data }) => setMaterials(data.data || data)).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ material_id: '', department: '', requested_by: '', quantity_issued: '', remarks: '' });
    setShowModal(true);
  };

  const openEdit = (siv) => {
    setEditing(siv);
    setForm({
      material_id: siv.material_id || '',
      department: siv.department || '',
      requested_by: siv.requested_by || '',
      quantity_issued: siv.quantity_issued || '',
      remarks: siv.remarks || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) { await sivService.update(editing.id, form); toast.success('SIV updated'); }
      else { await sivService.create(form); toast.success('SIV created'); }
      setShowModal(false);
      fetchData();
    } catch (err) { toast.error(err.response?.data?.error || 'Operation failed'); }
  };

  const handleApprove = async (id) => {
    try { await sivService.approve(id); toast.success('SIV approved'); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Approval failed'); }
  };

  const handleReject = async (siv) => {
    const reason = window.prompt(`Reason for rejecting ${siv.siv_number}:`, 'Not approved');
    if (reason === null) return;
    try { await sivService.reject(siv.id, reason); toast.success('SIV rejected'); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Rejection failed'); }
  };

  const handleIssue = async (id) => {
    if (!window.confirm('Issue material for this SIV? This will deduct inventory.')) return;
    try { await sivService.issue(id); toast.success('SIV issued — inventory deducted'); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Issue failed'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this SIV?')) return;
    try { await sivService.delete(id); toast.success('SIV deleted'); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Delete failed'); }
  };

  const totalPages = Math.ceil(total / 15);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><ClipboardCheck size={22} /> Store Issue Vouchers</h1>
          <p className="page-subtitle">Departmental material requisitions, approvals, and atomic stock deductions</p>
        </div>
        {canManage() && (
          <div className="page-actions">
            <button className="btn btn-primary" onClick={openCreate} id="create-siv-btn"><Plus size={16} /> New SIV</button>
          </div>
        )}
      </div>

      <div className="table-wrapper">
        <div className="table-toolbar">
          <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 260 }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input className="form-input" style={{ paddingLeft: 32 }} placeholder="Search SIVs…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} id="siv-search" />
          </div>
          <select className="form-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} style={{ maxWidth: 160 }} id="siv-status-filter">
            <option value="">All Statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="form-select" value={deptFilter} onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }} style={{ maxWidth: 190 }} id="siv-dept-filter">
            <option value="">All Departments</option>
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <div className="table-toolbar-right">
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{total} record{total !== 1 ? 's' : ''}</span>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>SIV #</th>
                <th>Material</th>
                <th>Department</th>
                <th>Requested By</th>
                <th>Approved By</th>
                <th>Qty</th>
                <th>Date Issued</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(5)].map((_, i) => <tr key={i}><td colSpan={9}><div className="skeleton" style={{ height: 18 }} /></td></tr>)
              ) : sivs.length === 0 ? (
                <tr><td colSpan={9} className="table-empty"><div className="table-empty-icon"><ClipboardCheck size={32} /></div><div className="table-empty-text">No SIVs found</div></td></tr>
              ) : (
                sivs.map((siv) => (
                  <tr key={siv.id}>
                    <td><code className="font-mono" style={{ fontWeight: 700, fontSize: 12, color: 'var(--primary-light)' }}>{siv.siv_number}</code></td>
                    <td style={{ fontWeight: 600, color: 'var(--text)' }}>{siv.material_name}</td>
                    <td><span className="badge badge-neutral">{siv.department}</span></td>
                    <td>{siv.requested_by}</td>
                    <td>{siv.approved_by_name || <span className="text-muted">—</span>}</td>
                    <td className="font-mono tabular-nums">{Number(siv.quantity_issued).toLocaleString('en-IN')}</td>
                    <td className="font-mono" style={{ fontSize: 12 }}>{siv.date_issued || <span className="text-muted">Pending</span>}</td>
                    <td>
                      <span className="badge badge-dot" style={{ background: `${STATUS_COLORS[siv.status] || '#888'}20`, color: STATUS_COLORS[siv.status] || '#888' }}>
                        {siv.status}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setPrinting(siv)} title="Print voucher"><Printer size={14} /></button>
                        {siv.status === 'pending' && isAdmin() && (
                          <>
                            <button className="btn btn-success btn-sm" onClick={() => handleApprove(siv.id)}><Check size={13} /> Approve</button>
                            <button className="btn btn-secondary btn-sm btn-icon" onClick={() => handleReject(siv)} title="Reject" style={{ color: 'var(--danger)' }}><X size={14} /></button>
                          </>
                        )}
                        {siv.status === 'approved' && canManage() && (
                          <button className="btn btn-primary btn-sm" onClick={() => handleIssue(siv.id)}><PackageCheck size={13} /> Issue</button>
                        )}
                        {siv.status === 'pending' && canManage() && (
                          <>
                            <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openEdit(siv)} title="Edit"><Pencil size={14} /></button>
                            {isAdmin() && (
                              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => handleDelete(siv.id)} title="Delete" style={{ color: 'var(--danger)' }}><Trash2 size={14} /></button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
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
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title"><ClipboardCheck size={18} /> {editing ? 'Edit SIV' : 'Create New SIV'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="form-group">
                  <label className="form-label required">Material</label>
                  <select className="form-select" value={form.material_id} onChange={(e) => setForm({ ...form, material_id: e.target.value })} required>
                    <option value="">Select Material</option>
                    {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.material_id}) — Stock: {m.quantity} {m.unit}</option>)}
                  </select>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label required">Department</label>
                    <select className="form-select" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} required>
                      <option value="">Select Department</option>
                      {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label required">Requested By</label>
                    <input className="form-input" value={form.requested_by} onChange={(e) => setForm({ ...form, requested_by: e.target.value })} placeholder="Person requesting" required />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label required">Quantity to Issue</label>
                  <input className="form-input" type="number" step="any" min="0.01" value={form.quantity_issued} onChange={(e) => setForm({ ...form, quantity_issued: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Remarks</label>
                  <textarea className="form-textarea" rows={2} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} placeholder="Purpose / justification" />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Update SIV' : 'Create SIV'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {printing && <PrintVoucherModal siv={printing} onClose={() => setPrinting(null)} />}
    </div>
  );
}
