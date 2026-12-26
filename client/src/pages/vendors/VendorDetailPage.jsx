import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Factory, Star, ArrowLeft, ChevronRight } from 'lucide-react';
import { vendorsService } from '../../services/api';
import { format } from 'date-fns';

export default function VendorDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [vendor, setVendor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('materials');

  useEffect(() => {
    vendorsService.getOne(id).then(({ data }) => setVendor(data)).catch(() => navigate('/vendors')).finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading) return <div className="skeleton" style={{ height: 380 }} />;
  if (!vendor) return null;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14, fontSize: 12.5, color: 'var(--text-muted)' }}>
        <span style={{ cursor: 'pointer', color: 'var(--text-secondary)' }} onClick={() => navigate('/vendors')}>Vendors</span>
        <ChevronRight size={13} />
        <span style={{ color: 'var(--text)' }}>{vendor.name}</span>
      </div>

      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 42, height: 42, borderRadius: 9, background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Factory size={20} />
          </div>
          <div>
            <h1 className="page-title">{vendor.name}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--warning)', fontSize: 12.5, fontWeight: 600 }}>
                <Star size={13} fill="currentColor" /> {Number(vendor.rating || 0).toFixed(1)} / 5.0
              </span>
              <span className={`badge badge-dot ${vendor.status === 'active' ? 'badge-success' : 'badge-danger'}`}>{vendor.status}</span>
            </div>
          </div>
        </div>
        <button className="btn btn-secondary" onClick={() => navigate('/vendors')}><ArrowLeft size={14} /> Back</button>
      </div>

      <div className="charts-grid-equal">
        <div className="card">
          <div className="card-header"><span className="card-title">Contact Information</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[['Contact Person', vendor.contact_person], ['Email', vendor.email], ['Phone', vendor.phone], ['Address', vendor.address]].map(([l, v]) => (
              <div key={l} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, fontSize: 13, paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
                <span className="text-muted">{l}</span>
                <span style={{ color: 'var(--text)', fontWeight: 500, textAlign: 'right' }}>{v || '—'}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 0 }}>
          <div className="kpi-card">
            <div className="kpi-label">Materials</div>
            <div className="kpi-value" style={{ marginTop: 8 }}>{vendor.materials?.length || 0}</div>
            <div className="kpi-meta">Supplied SKUs</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Orders</div>
            <div className="kpi-value" style={{ marginTop: 8 }}>{vendor.purchase_orders?.length || 0}</div>
            <div className="kpi-meta">Purchase orders</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Rating</div>
            <div className="kpi-value" style={{ marginTop: 8 }}>{Number(vendor.rating || 0).toFixed(1)}</div>
            <div className="kpi-meta">Out of 5.0</div>
          </div>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab-btn${tab === 'materials' ? ' active' : ''}`} onClick={() => setTab('materials')}>Materials Supplied</button>
        <button className={`tab-btn${tab === 'purchase_orders' ? ' active' : ''}`} onClick={() => setTab('purchase_orders')}>Purchase Orders</button>
      </div>

      {tab === 'materials' && (
        <div className="table-wrapper">
          <div className="table-scroll">
            <table>
              <thead><tr><th>Material ID</th><th>Name</th><th>Status</th><th>Quantity</th></tr></thead>
              <tbody>
                {(vendor.materials || []).map((m) => (
                  <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/materials/${m.id}`)}>
                    <td><code className="font-mono" style={{ fontSize: 12, color: 'var(--primary-light)' }}>{m.material_id}</code></td>
                    <td style={{ fontWeight: 600, color: 'var(--text)' }}>{m.name}</td>
                    <td><span className="badge badge-neutral">{m.status?.replace('_', ' ')}</span></td>
                    <td className="font-mono">{m.quantity} {m.unit}</td>
                  </tr>
                ))}
                {!vendor.materials?.length && <tr><td colSpan={4} className="table-empty"><div className="table-empty-text">No materials</div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'purchase_orders' && (
        <div className="table-wrapper">
          <div className="table-scroll">
            <table>
              <thead><tr><th>PO Number</th><th>Status</th><th>Total</th><th>Date</th></tr></thead>
              <tbody>
                {(vendor.purchase_orders || []).map((po) => (
                  <tr key={po.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/purchase-orders/${po.id}`)}>
                    <td><code className="font-mono" style={{ fontSize: 12, color: 'var(--primary-light)' }}>{po.po_number}</code></td>
                    <td><span className="badge badge-neutral">{po.status}</span></td>
                    <td className="font-mono" style={{ fontWeight: 600, color: 'var(--text)' }}>₹{Number(po.total || 0).toLocaleString('en-IN')}</td>
                    <td className="font-mono" style={{ fontSize: 12 }}>{po.created_at ? format(new Date(po.created_at), 'dd MMM yyyy') : '—'}</td>
                  </tr>
                ))}
                {!vendor.purchase_orders?.length && <tr><td colSpan={4} className="table-empty"><div className="table-empty-text">No purchase orders</div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
