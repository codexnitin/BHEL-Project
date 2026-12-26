import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Factory, Plus, Search, Mail, Phone, Pencil, Trash2, Star, X } from 'lucide-react';
import { vendorsService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

function VendorModal({ vendor, onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', contact_person: '', email: '', phone: '', address: '', rating: 4, status: 'active', notes: '', ...vendor });
  const [loading, setLoading] = useState(false);
  const f = (k) => ({ value: form[k] ?? '', onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name) { toast.error('Vendor name is required'); return; }
    setLoading(true);
    try {
      if (vendor?.id) { await vendorsService.update(vendor.id, form); toast.success('Vendor updated'); }
      else { await vendorsService.create(form); toast.success('Vendor added'); }
      onSaved();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title"><Factory size={17} /> {vendor?.id ? 'Edit Vendor' : 'New Vendor'}</h2>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Vendor Name</label><input className="form-input" placeholder="Company name" {...f('name')} id="vendor-name" /></div>
              <div className="form-group"><label className="form-label">Contact Person</label><input className="form-input" placeholder="Name" {...f('contact_person')} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Email</label><input className="form-input" type="email" placeholder="vendor@company.com" {...f('email')} /></div>
              <div className="form-group"><label className="form-label">Phone</label><input className="form-input" placeholder="+91-XXXXXXXXXX" {...f('phone')} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Rating (0–5)</label><input className="form-input" type="number" min="0" max="5" step="0.1" {...f('rating')} /></div>
              <div className="form-group"><label className="form-label">Status</label><select className="form-select" {...f('status')}><option value="active">Active</option><option value="inactive">Inactive</option><option value="blacklisted">Blacklisted</option></select></div>
            </div>
            <div className="form-group"><label className="form-label">Address</label><textarea className="form-textarea" placeholder="Full address" {...f('address')} /></div>
            <div className="form-group"><label className="form-label">Notes</label><textarea className="form-textarea" placeholder="Internal notes" {...f('notes')} /></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving…' : vendor?.id ? 'Update' : 'Create Vendor'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function VendorsPage() {
  const navigate = useNavigate();
  const { canManage, isAdmin } = useAuth();
  const [vendors, setVendors] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await vendorsService.getAll({ search, limit: 50 });
      setVendors(data.data || []);
      setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [search]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this vendor?')) return;
    try { await vendorsService.delete(id); toast.success('Vendor deleted'); load(); }
    catch (err) { toast.error(err.response?.data?.error || 'Delete failed'); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Factory size={20} /> Vendors</h1>
          <p className="page-subtitle">{total} supplier{total !== 1 ? 's' : ''} registered</p>
        </div>
        <div className="page-actions">
          {canManage() && <button className="btn btn-primary" onClick={() => setModal('create')} id="add-vendor-btn"><Plus size={14} /> New Vendor</button>}
        </div>
      </div>

      <div style={{ marginBottom: 16, position: 'relative', maxWidth: 300 }}>
        <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        <input className="form-input" style={{ paddingLeft: 32 }} placeholder="Search vendors…" value={search} onChange={(e) => setSearch(e.target.value)} id="vendor-search" />
      </div>

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 }}>
          {[...Array(6)].map((_, i) => <div key={i} className="skeleton" style={{ height: 160 }} />)}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 }}>
          {vendors.map((v) => (
            <div
              key={v.id}
              className="card"
              style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 12 }}
              onClick={() => navigate(`/vendors/${v.id}`)}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 7, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
                    <Factory size={16} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 650, fontSize: 13.5, color: 'var(--text)' }}>{v.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{v.contact_person || 'No contact'}</div>
                  </div>
                </div>
                <span className={`badge badge-dot ${v.status === 'active' ? 'badge-success' : v.status === 'blacklisted' ? 'badge-danger' : 'badge-neutral'}`}>{v.status}</span>
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--warning)', fontSize: 12, fontWeight: 600 }}>
                <Star size={13} fill="currentColor" />
                <span className="font-mono">{Number(v.rating || 0).toFixed(1)}</span>
                <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>/ 5.0</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--text-secondary)' }}>
                {v.email && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Mail size={12} style={{ color: 'var(--text-muted)' }} /> {v.email}</span>}
                {v.phone && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Phone size={12} style={{ color: 'var(--text-muted)' }} /> {v.phone}</span>}
              </div>

              <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--border)' }} onClick={(e) => e.stopPropagation()}>
                <button className="btn btn-secondary btn-sm" onClick={() => setModal(v)} id={`edit-vendor-${v.id}`}><Pencil size={12.5} /> Edit</button>
                {isAdmin() && <button className="btn btn-ghost btn-sm btn-icon" onClick={() => handleDelete(v.id)} style={{ color: 'var(--danger)' }} title="Delete"><Trash2 size={13} /></button>}
              </div>
            </div>
          ))}
          {vendors.length === 0 && (
            <div style={{ gridColumn: '1 / -1' }} className="card">
              <div className="table-empty"><div className="table-empty-icon"><Factory size={28} /></div><div className="table-empty-text">No vendors found</div></div>
            </div>
          )}
        </div>
      )}

      {modal && <VendorModal vendor={modal === 'create' ? null : modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </div>
  );
}
