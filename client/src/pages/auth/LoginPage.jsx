import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, Sun, Moon, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/api';
import BrandMark from '../../components/common/BrandMark';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import toast from 'react-hot-toast';

const PIPELINE_STEPS = [
  { num: '01', title: 'Consignment Intake', sub: 'C-Notes, transporter logs, gate arrival verification', tag: 'Inbound' },
  { num: '02', title: 'Quality Gate', sub: 'Checklist pass/fail inspection before stock approval', tag: 'QC' },
  { num: '03', title: 'Bin Inventory', sub: 'Zone, rack & shelf tracking with live valuation', tag: 'Stores' },
  { num: '04', title: 'Store Issue Voucher', sub: 'Approval queue with atomic stock deductions', tag: 'Outbound' },
];

export default function LoginPage() {
  const { login, register, loginWithGoogle, theme, toggleTheme } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [authConfig, setAuthConfig] = useState({
    googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
    publicSignupEnabled: true,
    allowedDomains: [],
  });

  useEffect(() => {
    authService
      .getConfig()
      .then(({ data }) => {
        setAuthConfig({
          googleClientId: data.googleClientId || import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
          publicSignupEnabled: data.publicSignupEnabled !== false,
          allowedDomains: data.allowedDomains || [],
        });
      })
      .catch(() => {});
  }, []);

  const handleGoogleCredential = useCallback(
    async (credential) => {
      setError('');
      setLoading(true);
      try {
        const user = await loginWithGoogle(credential);
        toast.success(`Signed in as ${user.name}`);
        navigate('/');
      } catch (err) {
        const msg = err.response?.data?.error || 'Google sign-in failed';
        setError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [loginWithGoogle, navigate]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }
    if (mode === 'signup') {
      if (name.trim().length < 2) {
        setError('Enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        await login(email.trim(), password);
      } else {
        await register({ name: name.trim(), email: email.trim(), password, department: department.trim() });
        toast.success('Account created');
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || (mode === 'signin' ? 'Sign-in failed' : 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-split">
      {/* Left Architectural Blueprint Column */}
      <aside className="auth-showcase">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BrandMark size={28} inverted />
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em', color: '#f4f4f2' }}>SMIMP</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: '#9c9c94', border: '1px solid rgba(255,255,255,0.16)', padding: '1px 6px', borderRadius: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Ops v3
          </span>
        </div>

        <div style={{ maxWidth: 460 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#2dd4bf', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 14 }}>
            Smart Material &amp; Inventory Platform
          </div>
          <h1 style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.03em', color: '#f4f4f2' }}>
            Precision control from gate receipt to shop-floor issue.
          </h1>
          <p style={{ fontSize: 14, color: '#a1a199', marginTop: 14, lineHeight: 1.6 }}>
            A single auditable ledger for consignments, quality inspections, purchase orders, warehouse bins, and store issue vouchers.
          </p>

          <div className="auth-spec-list">
            {PIPELINE_STEPS.map((step) => (
              <div key={step.num} className="auth-spec-row">
                <span className="auth-spec-num">{step.num}</span>
                <div>
                  <div className="auth-spec-title">{step.title}</div>
                  <div className="auth-spec-sub">{step.sub}</div>
                </div>
                <span className="auth-spec-tag">{step.tag}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, fontFamily: 'var(--font-mono)', fontSize: 10.5, color: '#787870' }}>
          <span>RBAC · AUDIT TRAIL · SOCKET.IO SYNC</span>
          <span>SQLITE / POSTGRES</span>
        </div>
      </aside>

      {/* Right Authentication Panel (Flex-stacked so controls NEVER overlap) */}
      <main className="auth-panel">
        <div className="auth-panel-top">
          <div className="auth-panel-brand-mobile">
            <BrandMark size={26} />
            <span style={{ fontWeight: 700, fontSize: 14.5, letterSpacing: '-0.02em' }}>SMIMP</span>
          </div>
          <div style={{ flex: 1 }} />
          <button
            type="button"
            className="topbar-btn"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            style={{ border: '1px solid var(--border)', background: 'var(--surface)' }}
            id="auth-theme-toggle"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>

        <div className="auth-panel-center">
          <div className="auth-card">
            <div style={{ marginBottom: 18 }}>
              <h2 className="auth-title">{mode === 'signin' ? 'Sign in' : 'Create account'}</h2>
              <p className="auth-subtitle">
                {mode === 'signin'
                  ? 'Continue to your SMIMP operations workspace'
                  : 'Register with Google or email — admins manage role access'}
              </p>
            </div>

            {authConfig.publicSignupEnabled && (
              <div className="tabs" style={{ marginBottom: 16 }}>
                <button
                  type="button"
                  className={`tab-btn${mode === 'signin' ? ' active' : ''}`}
                  onClick={() => { setMode('signin'); setError(''); }}
                  id="auth-tab-signin"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={`tab-btn${mode === 'signup' ? ' active' : ''}`}
                  onClick={() => { setMode('signup'); setError(''); }}
                  id="auth-tab-signup"
                >
                  Create Account
                </button>
              </div>
            )}

            <GoogleSignInButton
              clientId={authConfig.googleClientId}
              theme={theme}
              disabled={loading}
              onCredential={handleGoogleCredential}
              onError={(msg) => setError(msg)}
            />

            {authConfig.allowedDomains.length > 0 && (
              <p className="form-hint" style={{ marginTop: 8, textAlign: 'center' }}>
                Allowed domains: {authConfig.allowedDomains.map((d) => `@${d}`).join(', ')}
              </p>
            )}

            <div className="auth-divider">or email</div>

            {error && (
              <div className="auth-alert" role="alert" style={{ marginBottom: 12 }}>
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} id="login-form">
              {mode === 'signup' && (
                <div className="form-row" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div className="form-group">
                    <label className="form-label required" htmlFor="signup-name">Full name</label>
                    <input
                      id="signup-name"
                      type="text"
                      className="form-input"
                      placeholder="Alex Sharma"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="signup-dept">Department</label>
                    <input
                      id="signup-dept"
                      type="text"
                      className="form-input"
                      placeholder="Stores / QC"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label required" htmlFor="login-email">Email</label>
                <input
                  id="login-email"
                  type="email"
                  className="form-input"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  autoFocus
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label required" htmlFor="login-password">Password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="login-password"
                    type={showPass ? 'text' : 'password'}
                    className="form-input"
                    placeholder={mode === 'signup' ? 'Minimum 8 characters' : 'Enter password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    style={{ paddingRight: 38 }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-lg" disabled={loading} id="login-submit" style={{ width: '100%', marginTop: 4 }}>
                {loading ? (
                  <>
                    <div className="spinner" />
                    {mode === 'signin' ? 'Signing in…' : 'Creating account…'}
                  </>
                ) : (
                  <>
                    {mode === 'signin' ? 'Continue' : 'Create account'}
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>

            <p style={{ textAlign: 'center', marginTop: 16, fontSize: 11.5, color: 'var(--text-muted)' }}>
              New accounts start with <strong style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Viewer</strong> access.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
