import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100svh', background: 'var(--bg)', flexDirection: 'column', textAlign: 'center', gap: 12, padding: 24 }}>
      <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Error 404</div>
      <h1 style={{ fontSize: 32, fontWeight: 700, color: 'var(--text)', letterSpacing: '-0.03em' }}>Page not found</h1>
      <p style={{ fontSize: 13.5, color: 'var(--text-muted)', maxWidth: 360 }}>The requested view doesn&apos;t exist or may have been moved.</p>
      <button className="btn btn-primary" style={{ marginTop: 8 }} onClick={() => navigate('/')} id="go-home-btn">
        <ArrowLeft size={14} /> Back to Dashboard
      </button>
    </div>
  );
}
