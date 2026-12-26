import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Package,
  QrCode,
  ArrowLeft,
  ChevronRight,
  Warehouse,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import { materialsService } from '../../services/api';
import { QRCodeSVG } from 'qrcode.react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const STATUS_BADGE = {
  received: 'badge-info',
  under_review: 'badge-warning',
  quality_check: 'badge-purple',
  approved: 'badge-success',
  stored: 'badge-primary',
  issued: 'badge-neutral',
  rejected: 'badge-danger',
};

export default function MaterialDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [material, setMaterial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');
  const [showQR, setShowQR] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await materialsService.getOne(id);
      setMaterial(data);
    } catch {
      toast.error('Material not found');
      navigate('/materials');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div>
        <div className="skeleton" style={{ height: 34, width: 280, marginBottom: 14 }} />
        <div className="skeleton" style={{ height: 220 }} />
      </div>
    );
  }
  if (!material) return null;

  const qrData = JSON.stringify({
    id: material.id,
    material_id: material.material_id,
    name: material.name,
    status: material.status,
    location: material.warehouse_name,
  });

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14, fontSize: 12.5, color: 'var(--text-muted)' }}>
        <span style={{ cursor: 'pointer', color: 'var(--text-secondary)' }} onClick={() => navigate('/materials')}>Materials</span>
        <ChevronRight size={13} />
        <span style={{ color: 'var(--text)' }}>{material.name}</span>
      </div>

      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ width: 42, height: 42, borderRadius: 9, background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text)', flexShrink: 0 }}>
            <Package size={20} />
          </div>
          <div>
            <h1 className="page-title">{material.name}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
              <code className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)', background: 'var(--surface-3)', padding: '2px 7px', borderRadius: 4 }}>{material.material_id}</code>
              {material.sku && <code className="font-mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>SKU: {material.sku}</code>}
              <span className={`badge badge-dot ${STATUS_BADGE[material.status] || 'badge-neutral'}`}>{material.status?.replace('_', ' ')}</span>
            </div>
          </div>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={() => setShowQR(true)} id="show-qr-btn"><QrCode size={14} /> QR Label</button>
          <button className="btn btn-secondary" onClick={() => navigate('/materials')} id="back-materials"><ArrowLeft size={14} /> Back</button>
        </div>
      </div>

      <div className="tabs">
        {['overview', 'history', 'inspections', 'transactions', 'files'].map((t) => (
          <button key={t} className={`tab-btn${tab === t ? ' active' : ''}`} onClick={() => setTab(t)} id={`mat-tab-${t}`}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="charts-grid-equal">
          <div className="card">
            <div className="card-header"><span className="card-title">Specifications</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                ['Category', material.category],
                ['Brand', material.brand],
                ['HSN Code', material.hsn_code],
                ['Serial Number', material.serial_number],
                ['Batch Number', material.batch_number],
                ['Vendor', material.vendor_name],
                ['Created By', material.created_by_name],
                ['Created At', material.created_at ? format(new Date(material.created_at), 'dd MMM yyyy, hh:mm a') : '—'],
              ].map(([label, value]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
                  <span className="text-muted">{label}</span>
                  <span style={{ color: 'var(--text)', fontWeight: 500 }}>{value || '—'}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card">
              <div className="card-header"><span className="card-title">Stock Metrics</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { label: 'Current Qty', value: `${Number(material.quantity).toLocaleString('en-IN')} ${material.unit}`, color: +material.quantity <= +material.min_stock_level && material.min_stock_level > 0 ? 'var(--warning)' : 'var(--text)' },
                  { label: 'Unit Cost', value: `₹${Number(material.cost).toLocaleString('en-IN')}` },
                  { label: 'Total Value', value: `₹${Number(material.total_value || 0).toLocaleString('en-IN')}`, color: 'var(--accent)' },
                  { label: 'Min Stock', value: `${material.min_stock_level || 0} ${material.unit}` },
                  { label: 'Reorder At', value: `${material.reorder_level || 0} ${material.unit}` },
                ].map(({ label, value, color }) => (
                  <div key={label} style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</div>
                    <div className="font-mono tabular-nums" style={{ fontSize: 15, fontWeight: 700, color: color || 'var(--text)' }}>{value}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header"><span className="card-title">Storage Location</span></div>
              {material.warehouse_name ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 650, color: 'var(--text)', marginBottom: 6 }}>
                    <Warehouse size={16} style={{ color: 'var(--text-muted)' }} /> {material.warehouse_name}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    Zone: <strong className="font-mono">{material.zone}</strong> · Rack: <strong className="font-mono">{material.rack}</strong> · Shelf: <strong className="font-mono">{material.shelf}</strong>
                  </div>
                </div>
              ) : (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No location assigned</div>
              )}
            </div>

            {material.description && (
              <div className="card">
                <div className="card-header"><span className="card-title">Description</span></div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>{material.description}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="card">
          <div className="card-header"><span className="card-title">Status History</span></div>
          {!material.history?.length ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', padding: 32 }}>No history yet</div>
          ) : (
            <div className="timeline">
              {material.history.map((h) => (
                <div key={h.id} className="timeline-item">
                  <div className="timeline-date">{h.changed_at ? format(new Date(h.changed_at), 'dd MMM yyyy, hh:mm a') : ''} · {h.changed_by_name || 'System'}</div>
                  <div className="timeline-title" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                    {h.from_status && <><span className="badge badge-neutral">{h.from_status.replace('_', ' ')}</span> →</>}
                    <span className={`badge badge-dot ${STATUS_BADGE[h.to_status] || 'badge-neutral'}`}>{h.to_status?.replace('_', ' ')}</span>
                  </div>
                  {h.notes && <div className="timeline-content" style={{ marginTop: 3 }}>{h.notes}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'inspections' && (
        <div className="table-wrapper">
          <div className="table-toolbar"><span className="card-title">Quality Inspections</span></div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Inspection #</th><th>Inspector</th><th>Result</th><th>Qty</th><th>Date</th><th>Notes</th></tr></thead>
              <tbody>
                {(material.inspections || []).map((i) => (
                  <tr key={i.id}>
                    <td><code className="font-mono" style={{ fontSize: 12 }}>{i.inspection_number}</code></td>
                    <td>{i.inspector_name || '—'}</td>
                    <td><span className={`badge ${i.result === 'pass' ? 'badge-success' : i.result === 'fail' ? 'badge-danger' : 'badge-warning'}`}>{i.result}</span></td>
                    <td className="font-mono">{i.quantity_inspected}</td>
                    <td className="font-mono" style={{ fontSize: 12 }}>{i.inspected_at ? format(new Date(i.inspected_at), 'dd MMM yyyy') : '—'}</td>
                    <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>{i.notes}</td>
                  </tr>
                ))}
                {!material.inspections?.length && <tr><td colSpan={6} className="table-empty"><div className="table-empty-text">No inspections</div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'transactions' && (
        <div className="table-wrapper">
          <div className="table-toolbar"><span className="card-title">Inventory Transactions</span></div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Date</th><th>Type</th><th>Quantity</th><th>Reference</th><th>Notes</th></tr></thead>
              <tbody>
                {(material.transactions || []).map((t) => (
                  <tr key={t.id}>
                    <td className="font-mono" style={{ fontSize: 12 }}>{t.created_at ? format(new Date(t.created_at), 'dd MMM yyyy') : '—'}</td>
                    <td><span className="badge badge-neutral">{t.type?.replace('_', ' ')}</span></td>
                    <td className="font-mono">{t.quantity}</td>
                    <td className="font-mono" style={{ fontSize: 12 }}>{t.reference_number || '—'}</td>
                    <td>{t.notes || '—'}</td>
                  </tr>
                ))}
                {!material.transactions?.length && <tr><td colSpan={5} className="table-empty"><div className="table-empty-text">No transactions</div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'files' && (
        <div className="card">
          <div className="card-header"><span className="card-title">Attached Files</span></div>
          {!material.files?.length ? (
            <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)', fontSize: 13 }}>No files attached</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
              {material.files.map((f) => (
                <div key={f.id} className="action-row">
                  <FileText size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.original_name}</div>
                    <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{(f.size / 1024).toFixed(1)} KB</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showQR && (
        <div className="modal-overlay" onClick={() => setShowQR(false)}>
          <div className="modal" style={{ maxWidth: 360, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title"><QrCode size={16} /> QR Label</h2>
              <button className="modal-close" onClick={() => setShowQR(false)}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <div style={{ background: '#ffffff', padding: 14, borderRadius: 10, border: '1px solid var(--border)' }}>
                <QRCodeSVG value={qrData} size={196} level="H" />
              </div>
              <div>
                <div style={{ fontWeight: 650, fontSize: 14 }}>{material.name}</div>
                <div className="font-mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>{material.material_id}</div>
              </div>
              <button className="btn btn-primary" onClick={() => window.print()} id="print-qr-btn"><Printer size={14} /> Print</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
