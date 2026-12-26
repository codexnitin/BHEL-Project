import { useState } from 'react';
import { Settings, User, Lock, ShieldCheck, CheckCircle2, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/api';
import toast from 'react-hot-toast';

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const [profileForm, setProfileForm] = useState({ name: user?.name || '', phone: user?.phone || '', department: user?.department || '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [tab, setTab] = useState('profile');

  const isGoogleOnly = user?.google_linked && !user?.has_password;

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileLoading(true);
    try {
      const { data } = await authService.updateProfile(profileForm);
      updateUser(data);
      toast.success('Profile updated successfully');
    } catch { toast.error('Profile update failed'); }
    finally { setProfileLoading(false); }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) { toast.error('Passwords do not match'); return; }
    if (passwordForm.newPassword.length < 8) { toast.error('Password must be at least 8 characters'); return; }
    setPasswordLoading(true);
    try {
      await authService.changePassword({
        currentPassword: isGoogleOnly ? undefined : passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      toast.success(isGoogleOnly ? 'Password set successfully' : 'Password changed successfully');
      updateUser({ has_password: true, auth_provider: user?.google_linked ? 'both' : 'local' });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) { toast.error(err.response?.data?.error || 'Password update failed'); }
    finally { setPasswordLoading(false); }
  };

  const initials = user?.name?.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() || 'U';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Settings size={22} /> Settings</h1>
          <p className="page-subtitle">Manage your profile, linked sign-in methods, and security</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18, alignItems: 'start' }}>
        <div style={{ maxWidth: 290 }}>
          <div className="card" style={{ textAlign: 'center', padding: 24 }}>
            <div className="user-avatar" style={{ width: 76, height: 76, fontSize: 28, margin: '0 auto 14px' }}>
              {user?.avatar_url ? <img src={user.avatar_url} alt={user.name} referrerPolicy="no-referrer" /> : initials}
            </div>
            <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text)' }}>{user?.name}</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>{user?.email}</div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
              <span className="badge badge-primary">{user?.role?.replace('_', ' ')}</span>
              {user?.google_linked && <span className="badge badge-info">Google</span>}
            </div>
            {user?.department && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>{user.department}</div>}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 12 }}>
            {[
              { id: 'profile', label: 'Profile Details', icon: User },
              { id: 'security', label: 'Security & Sign-In', icon: Lock },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`nav-item${tab === id ? ' active' : ''}`}
                onClick={() => setTab(id)}
                id={`settings-tab-${id}`}
              >
                <span className="nav-icon"><Icon size={16} /></span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ gridColumn: 'span 2', minWidth: 0 }}>
          {tab === 'profile' && (
            <div className="card">
              <div className="card-header"><span className="card-title">Profile Information</span></div>
              <form onSubmit={handleProfileSave} id="profile-form" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label required">Full Name</label>
                    <input className="form-input" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} id="profile-name" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input className="form-input" value={user?.email} disabled style={{ opacity: 0.65 }} />
                    <span className="form-hint">Primary account identifier</span>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Phone</label>
                    <input className="form-input" placeholder="+91-XXXXXXXXXX" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} id="profile-phone" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Department</label>
                    <input className="form-input" placeholder="Your department" value={profileForm.department} onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })} id="profile-dept" />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary" disabled={profileLoading} id="save-profile-btn">
                    {profileLoading ? <><div className="spinner" /> Saving…</> : 'Save Profile'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {tab === 'security' && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">{isGoogleOnly ? 'Set Account Password' : 'Change Password'}</span>
              </div>
              {isGoogleOnly && (
                <div className="setup-box" style={{ marginTop: 0, marginBottom: 16 }}>
                  Your account currently signs in with <strong>Google</strong>. Optionally set a password below to enable email/password login as well.
                </div>
              )}
              <form onSubmit={handlePasswordChange} id="password-form" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {!isGoogleOnly && (
                  <div className="form-group">
                    <label className="form-label required">Current Password</label>
                    <input className="form-input" type="password" placeholder="Enter current password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} id="current-password" />
                  </div>
                )}
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label required">New Password</label>
                    <input className="form-input" type="password" placeholder="Min 8 characters" value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} id="new-password" />
                  </div>
                  <div className="form-group">
                    <label className="form-label required">Confirm Password</label>
                    <input className="form-input" type="password" placeholder="Repeat new password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })} id="confirm-password" />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary" disabled={passwordLoading} id="change-password-btn">
                    <Lock size={15} /> {passwordLoading ? 'Updating…' : isGoogleOnly ? 'Set Password' : 'Update Password'}
                  </button>
                </div>
              </form>

              <div className="divider" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
                <div style={{ fontWeight: 700, color: 'var(--text)' }}>Connected Sign-In Methods</div>
                <div className="action-row">
                  <Mail size={16} style={{ color: 'var(--primary-light)' }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>Email &amp; Password</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{user?.email}</div>
                  </div>
                  <span className={`badge ${user?.has_password ? 'badge-success' : 'badge-neutral'}`}>
                    {user?.has_password ? 'Active' : 'Not Set'}
                  </span>
                </div>
                <div className="action-row">
                  <ShieldCheck size={16} style={{ color: user?.google_linked ? 'var(--accent)' : 'var(--text-muted)' }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>Google OAuth 2.0</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {user?.google_linked ? 'Linked to your verified Google account' : 'Sign in with Google using the same email to link automatically'}
                    </div>
                  </div>
                  <span className={`badge ${user?.google_linked ? 'badge-success' : 'badge-neutral'}`}>
                    {user?.google_linked ? <><CheckCircle2 size={11} /> Linked</> : 'Unlinked'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
