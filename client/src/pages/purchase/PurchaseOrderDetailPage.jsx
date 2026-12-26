import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ReceiptText, ArrowLeft, ChevronRight } from 'lucide-react';
import { purchaseOrderService } from '../../services/api';
import { format } from 'date-fns';

const STATUS_BADGE = {
  draft: 'badge-neutral',
  sent: 'badge-info',
  received: 'badge-success',
  closed: 'badge-neutral',
  cancelled: 'badge-danger',
};

export default function PurchaseOrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [po, setPO] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    purchaseOrderService.getOne(id).then(({ data }) => setPO(data)).catch(() => navigate('/purchase-orders')).finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading) return <div className="skeleton" style={{ height: 420 }} />;
  if (!po) return null;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14, fontSize: 12.5, color: 'var(--text-muted)' }}>
        <span style={{ cursor: 'pointer', color: 'var(--text-secondary)' }} onClick={() => navigate('/purchase-orders')}>Purchase Orders</span>
        <ChevronRight size={13} />
        <span className="font-mono" style={{ color: 'var(--text)' }}>{po.po_number}</span>
      </div>

      <div className="page-header">
        <div>
          <h1 className="page-title"><ReceiptText size={20} /> {po.po_number}</h1>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
            <span className={`badge badge-dot ${STATUS_BADGE[po.status] || 'badge-neutral'}`}>{po.status}</span>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{po.vendor_name || 'Unassigned vendor'}</span>
          </div>
        </div>
        <button className="btn btn-secondary" onClick={() => navigate('/purchase-orders')}><ArrowLeft size={14} /> Back</button>
      </div>

      <div className="charts-grid-equal">
        <div className="card">
          <div className="card-header"><span className="card-title">Order Details</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              ['Vendor', po.vendor_name],
              ['Contact', po.vendor_email],
              ['Phone', po.vendor_phone],
              ['Order Date', po.order_date ? format(new Date(po.order_date), 'dd MMM yyyy') : '—'],
              ['Expected Delivery', po.expected_delivery ? format(new Date(po.expected_delivery), 'dd MMM yyyy') : '—'],
            ].map(([l, v]) => (
              <div key={l} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
                <span className="text-muted">{l}</span>
                <span style={{ fontWeight: 600, color: 'var(--text)' }}>{v || '—'}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span className="card-title">Financial Summary</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              ['Subtotal', `₹${Number(po.subtotal || 0).toLocaleString('en-IN')}`],
              ['Tax', `₹${Number(po.tax || 0).toLocaleString('en-IN')}`],
              ['Discount', `-₹${Number(po.discount || 0).toLocaleString('en-IN')}`],
            ].map(([l, v]) => (
              <div key={l} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
                <span className="text-muted">{l}</span>
                <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--text)' }}>{v}</span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 700, paddingTop: 4 }}>
              <span>Total</span>
              <span className="font-mono tabular-nums" style={{ color: 'var(--accent)' }}>₹{Number(po.total || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="table-wrapper">
        <div className="table-toolbar"><span className="card-title">Line Items</span></div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>#</th><th>Description</th><th>Material</th><th>Qty</th><th>Unit</th><th>Unit Price</th><th>Total</th><th>Received</th></tr></thead>
            <tbody>
              {(po.items || []).map((item, i) => (
                <tr key={item.id}>
                  <td className="font-mono" style={{ color: 'var(--text-muted)', fontSize: 12 }}>{i + 1}</td>
                  <td style={{ fontWeight: 600, color: 'var(--text)' }}>{item.description}</td>
                  <td style={{ fontSize: 12 }}>{item.material_name || '—'}</td>
                  <td className="font-mono">{item.quantity}</td>
                  <td>{item.unit}</td>
                  <td className="font-mono">₹{Number(item.unit_price || 0).toLocaleString('en-IN')}</td>
                  <td className="font-mono" style={{ fontWeight: 600, color: 'var(--text)' }}>₹{Number(item.total || 0).toLocaleString('en-IN')}</td>
                  <td className="font-mono">
                    <span style={{ color: item.received_qty >= item.quantity ? 'var(--accent)' : 'var(--warning)' }}>
                      {item.received_qty || 0} / {item.quantity}
                    </span>
                  </td>
                </tr>
              ))}
              {!po.items?.length && <tr><td colSpan={8} className="table-empty"><div className="table-empty-text">No line items</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {po.notes && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-header"><span className="card-title">Notes</span></div>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>{po.notes}</p>
        </div>
      )}
    </div>
  );
}
