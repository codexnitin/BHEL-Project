import { useState, useEffect, useCallback } from 'react';
import { Users, Plus, Pencil, Search, X, Shield } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { usersService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

const ROLES = [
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

const ROLE_COLORS = {
  super_admin: '#f43f5e',
  org_admin: '#8b5cf6',
  inventory_manager: '#5b6cfa',
  quality_manager: '#0ea5e9',
  warehouse_manager: '#10b981',
  store_keeper: '#f59e0b',
  material_team: '#14b8a6',
  dtg_team: '#6366f1',
  viewer: '#8292aa',
};

function UserModal({ user, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'viewer',
    department: '',
    phone: '',
    password: '',
    is_active: true,
    ...user,
  });
  const [loading, setLoading] = useState(false);
  const f = (k) => ({ value: form[k] || '', onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.role) { toast.error('Name, email and role are required'); return; }
    if (!user?.id && !form.password) { toast.error('Password is required for new users'); return; }
    setLoading(true);
    try {
      if (user?.id) {
        await usersService.update(user.id, {
          name: form.name,
          role: form.role,
          department: form.department,
          phone: form.phone,
          is_active: form.is_active,
        });
        toast.success('User updated');
      } else {
        await usersService.create(form);
        toast.success('User created');
      }
      onSaved();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title"><Users size={18} /> {user?.id ? 'Edit User' : 'New User'}</h2>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Full Name</label><input className="form-input" placeholder="Full name" {...f('name')} id="user-name" /></div>
              <div className="form-group"><label className="form-label required">Email</label><input className="form-input" type="email" placeholder="user@org.com" {...f('email')} disabled={Boolean(user?.id)} id="user-email" /></div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Role</label>
                <select className="form-select" {...f('role')} id="user-role">
                  {ROLES.map((r) => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div className="form-group"><label className="form-label">Department</label><input className="form-input" placeholder="Department" {...f('department')} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Phone</label><input className="form-input" placeholder="+91-XXXXXXXXXX" {...f('phone')} /></div>
              {!user?.id && <div className="form-group"><label className="form-label required">Password</label><input className="form-input" type="password" placeholder="Min 8 characters" {...f('password')} id="user-password" /></div>}
            </div>
            {user?.id && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={Boolean(form.is_active)}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                />
                <span>Account is active (allow sign-in)</span>
              </label>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading} id="user-save-btn">
              {loading ? 'Saving…' : user?.id ? 'Update User' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UsersPage() {
  const { isAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try { const { data } = await usersService.getAll(); setUsers(data || []); }
    catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = users.filter(
    (u) => !search || u.name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()) || u.role?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Users size={22} /> User Management</h1>
          <p className="page-subtitle">{users.length} member{users.length !== 1 ? 's' : ''} · Promote Google or email sign-ups to operational roles</p>
        </div>
        <div className="page-actions">
          {isAdmin() && (
            <button className="btn btn-primary" onClick={() => setModal('create')} id="add-user-btn">
              <Plus size={16} /> New User
            </button>
          )}
        </div>
      </div>

      <div style={{ marginBottom: 16, position: 'relative', maxWidth: 320 }}>
        <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        <input className="form-input" style={{ paddingLeft: 32 }} placeholder="Search name, email, or role…" value={search} onChange={(e) => setSearch(e.target.value)} id="user-search" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 14 }}>
        {loading ? (
          [...Array(6)].map((_, i) => <div key={i} className="skeleton" style={{ height: 132 }} />)
        ) : (
          filtered.map((u) => {
            const initials = u.name?.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() || 'U';
            const color = ROLE_COLORS[u.role] || '#8292aa';
            const isGoogle = u.auth_provider === 'google' || u.auth_provider === 'both';
            return (
              <div key={u.id} className="card">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div className="user-avatar" style={{ width: 44, height: 44, fontSize: 15, background: `${color}22`, color }}>
                    {u.avatar_url ? <img src={u.avatar_url} alt={u.name} referrerPolicy="no-referrer" /> : initials}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>{u.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.email}</div>
                    <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>
                      <span className="badge badge-dot" style={{ background: `${color}20`, color }}>{u.role?.replace('_', ' ')}</span>
                      {isGoogle && <span className="badge badge-info">Google</span>}
                      {u.department && <span className="badge badge-neutral">{u.department}</span>}
                      {!u.is_active && <span className="badge badge-danger">Inactive</span>}
                    </div>
                    {u.last_login_at && (
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Shield size={11} /> Last active {formatDistanceToNow(new Date(u.last_login_at), { addSuffix: true })}
                      </div>
                    )}
                  </div>
                  {isAdmin() && (
                    <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setModal(u)} id={`edit-user-${u.id}`} title="Edit user">
                      <Pencil size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
        {!loading && filtered.length === 0 && (
          <div style={{ gridColumn: '1 / -1' }} className="card">
            <div className="table-empty"><div className="table-empty-icon"><Users size={32} /></div><div className="table-empty-text">No users found</div></div>
          </div>
        )}
      </div>

      {modal && <UserModal user={modal === 'create' ? null : modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </div>
  );
}
