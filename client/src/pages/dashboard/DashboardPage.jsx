import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  BarChart3,
  RefreshCw,
  ArrowRight,
  Check,
  X,
  ShoppingCart,
  ArrowDownRight,
  ArrowUpRight,
  AlertTriangle,
  ClipboardCheck,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { format, formatDistanceToNow } from 'date-fns';
import { dashboardService, sivService, purchaseOrderService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import toast from 'react-hot-toast';

const STATUS_META = {
  received:      { label: 'Received',      color: '#52525b' },
  under_review:  { label: 'Under Review',  color: '#b45309' },
  quality_check: { label: 'Quality Check', color: '#0369a1' },
  approved:      { label: 'Approved',      color: '#0d9488' },
  stored:        { label: 'Stored',        color: '#141413' },
  issued:        { label: 'Issued',        color: '#71717a' },
  rejected:      { label: 'Rejected',      color: '#be123c' },
};

const QUALITY_COLORS = {
  pass: '#0d9488',
  fail: '#be123c',
  pending: '#d97706',
  conditional: '#64748b',
};

function formatINRCompact(value) {
  const n = Number(value || 0);
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  return `₹${n.toLocaleString('en-IN')}`;
}

const ChartTooltip = ({ active, payload, label, currency = false }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border-light)', borderRadius: 8, padding: '8px 11px', fontSize: 12, boxShadow: 'var(--shadow-md)' }}>
      {label && <div style={{ color: 'var(--text-muted)', fontWeight: 600, marginBottom: 4, fontSize: 11 }}>{label}</div>}
      {payload.map((p) => (
        <div key={p.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, color: 'var(--text-secondary)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: p.color || p.payload?.fill }} />
            {p.name}
          </span>
          <strong className="font-mono tabular-nums" style={{ color: 'var(--text)' }}>
            {currency ? formatINRCompact(p.value) : Number(p.value || 0).toLocaleString('en-IN')}
          </strong>
        </div>
      ))}
    </div>
  );
};

export default function DashboardPage() {
  const { user, isAdmin, canManage, theme } = useAuth();
  const { lastEventAt } = useSocket();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const inkColor = theme === 'dark' ? '#f4f4f5' : '#141413';
  const tealColor = theme === 'dark' ? '#2dd4bf' : '#0d9488';
  const mutedBar = theme === 'dark' ? '#52525b' : '#a1a1aa';

  const loadDashboard = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await dashboardService.getData();
      setData(res.data);
    } catch {
      if (!quiet) toast.error('Failed to load dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadDashboard(false); }, [loadDashboard]);
  useEffect(() => { if (lastEventAt > 0) loadDashboard(true); }, [lastEventAt, loadDashboard]);

  const handleApproveSIV = async (siv) => {
    setBusyId(siv.id);
    try { await sivService.approve(siv.id); toast.success(`${siv.siv_number} approved`); loadDashboard(true); }
    catch (err) { toast.error(err.response?.data?.error || 'Approval failed'); }
    finally { setBusyId(null); }
  };

  const handleRejectSIV = async (siv) => {
    const reason = window.prompt(`Reason for rejecting ${siv.siv_number}:`, 'Hold for review');
    if (reason === null) return;
    setBusyId(siv.id);
    try { await sivService.reject(siv.id, reason); toast.success(`${siv.siv_number} rejected`); loadDashboard(true); }
    catch (err) { toast.error(err.response?.data?.error || 'Rejection failed'); }
    finally { setBusyId(null); }
  };

  const handleDraftPO = async (item) => {
    setBusyId(item.id);
    try {
      const { data: po } = await purchaseOrderService.createFromLowStock(item.id);
      toast.success(`Draft ${po.po_number} created`);
      navigate(`/purchase-orders/${po.id}`);
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to draft PO'); }
    finally { setBusyId(null); }
  };

  if (loading) {
    return (
      <div>
        <div className="page-header"><div><div className="skeleton" style={{ width: 200, height: 26, marginBottom: 6 }} /><div className="skeleton" style={{ width: 280, height: 14 }} /></div></div>
        <div className="skeleton" style={{ height: 96, marginBottom: 20 }} />
        <div className="charts-grid"><div className="skeleton" style={{ height: 280 }} /><div className="skeleton" style={{ height: 280 }} /></div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const monthlyTrend = data?.monthlyTrend || [];
  const categories = (data?.categoryBreakdown || [])
    .filter((c) => c.category)
    .map((c) => ({ ...c, value: Number(c.value || 0), count: Number(c.count || 0) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  const qualityData = (data?.qualityStats || []).map((q) => ({ name: q.result, value: Number(q.count || 0) }));
  const statusMap = new Map((data?.statusBreakdown || []).map((s) => [s.status, Number(s.count || 0)]));
  const totalStatusCount = Math.max(1, Array.from(statusMap.values()).reduce((a, b) => a + b, 0));

  const lowStockItems = data?.lowStockItems || [];
  const pendingSIVList = data?.pendingSIVList || [];
  const pendingInspectionsList = data?.pendingInspectionsList || [];
  const activeCNoteList = data?.activeCNoteList || [];
  const recentTxns = data?.recentTransactions || [];
  const recentMats = data?.recentMaterials || [];

  const totalActionCount = lowStockItems.length + pendingSIVList.length + pendingInspectionsList.length;

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Operations Overview</h1>
          <p className="page-subtitle">
            {format(new Date(), 'EEEE, d MMM yyyy')} · Signed in as {user?.name}
            {totalActionCount > 0 ? ` · ${totalActionCount} requiring action` : ' · All queues clear'}
          </p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={() => loadDashboard(true)} disabled={refreshing}>
            <RefreshCw size={14} style={{ animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }} />
            Refresh
          </button>
          <button className="btn btn-secondary" onClick={() => navigate('/reports')} id="dash-reports-btn">
            <BarChart3 size={14} /> Reports
          </button>
          {canManage() && (
            <button className="btn btn-primary" onClick={() => navigate('/materials')} id="dash-add-material-btn">
              <Plus size={14} /> New Material
            </button>
          )}
        </div>
      </div>

      {/* Unified Hairline Metric Strip */}
      <div className="metric-strip">
        <div className="metric-cell" onClick={() => navigate('/materials')}>
          <div className="metric-label"><span>Materials</span></div>
          <div className="metric-value">{Number(kpis.totalMaterials || 0).toLocaleString('en-IN')}</div>
          <div className="metric-meta">{kpis.totalVendors || 0} vendors · {kpis.totalWarehouses || 0} sites</div>
        </div>
        <div className="metric-cell" onClick={() => navigate('/inventory')}>
          <div className="metric-label"><span>Valuation</span></div>
          <div className="metric-value">{formatINRCompact(kpis.inventoryValue)}</div>
          <div className="metric-meta font-mono">₹{Number(kpis.inventoryValue || 0).toLocaleString('en-IN')}</div>
        </div>
        <div className="metric-cell" onClick={() => navigate('/materials')}>
          <div className="metric-label">
            <span>Low Stock</span>
            {kpis.lowStockCount > 0 && <AlertTriangle size={12} style={{ color: 'var(--warning)' }} />}
          </div>
          <div className="metric-value" style={{ color: kpis.lowStockCount > 0 ? 'var(--warning)' : 'var(--text)' }}>
            {kpis.lowStockCount || 0}
          </div>
          <div className="metric-meta">Below min threshold</div>
        </div>
        <div className="metric-cell" onClick={() => navigate('/quality')}>
          <div className="metric-label"><span>Pending QC</span></div>
          <div className="metric-value">{kpis.pendingInspections || 0}</div>
          <div className="metric-meta">Awaiting sign-off</div>
        </div>
        <div className="metric-cell" onClick={() => navigate('/cnotes')}>
          <div className="metric-label"><span>Active C-Notes</span></div>
          <div className="metric-value">{kpis.pendingCNotes || 0}</div>
          <div className="metric-meta">{kpis.totalCNotes || 0} total · {kpis.activePOs || 0} open POs</div>
        </div>
        <div className="metric-cell" onClick={() => navigate('/sivs')}>
          <div className="metric-label"><span>Pending SIVs</span></div>
          <div className="metric-value" style={{ color: kpis.pendingSIVs > 0 ? 'var(--danger)' : 'var(--text)' }}>
            {kpis.pendingSIVs || 0}
          </div>
          <div className="metric-meta">{kpis.totalSIVs || 0} total vouchers</div>
        </div>
      </div>

      {/* Main Analytics */}
      <div className="charts-grid">
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Inventory Flow</div>
              <div className="chart-sub">6-month stock-in vs stock-out volume from ledger</div>
            </div>
            <div style={{ display: 'flex', gap: 14, fontSize: 11.5, color: 'var(--text-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 2, background: inkColor, display: 'inline-block' }} /> Stock In</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 2, background: tealColor, display: 'inline-block' }} /> Stock Out</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={235}>
            <AreaChart data={monthlyTrend}>
              <defs>
                <linearGradient id="inGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={inkColor} stopOpacity={0.12} />
                  <stop offset="100%" stopColor={inkColor} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="outGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={tealColor} stopOpacity={0.16} />
                  <stop offset="100%" stopColor={tealColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }} axisLine={false} tickLine={false} width={40} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="stockIn" stroke={inkColor} fill="url(#inGrad)" strokeWidth={1.9} name="Stock In" dot={false} activeDot={{ r: 4 }} />
              <Area type="monotone" dataKey="stockOut" stroke={tealColor} fill="url(#outGrad)" strokeWidth={1.9} name="Stock Out" dot={false} activeDot={{ r: 4 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div className="chart-header">
            <div>
              <div className="chart-title">Lifecycle Distribution</div>
              <div className="chart-sub">Items by current workflow stage</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 13, flex: 1, justifyContent: 'center' }}>
            {Object.entries(STATUS_META).map(([key, meta]) => {
              const count = statusMap.get(key) || 0;
              if (count === 0 && !['received', 'quality_check', 'approved', 'stored'].includes(key)) return null;
              const pct = Math.round((count / totalStatusCount) * 100);
              const barColor = key === 'stored' ? inkColor : meta.color;
              return (
                <div key={key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 5 }}>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{meta.label}</span>
                    <span className="font-mono tabular-nums" style={{ color: 'var(--text)', fontSize: 12 }}>
                      {count} <span style={{ color: 'var(--text-muted)' }}>({pct}%)</span>
                    </span>
                  </div>
                  <div style={{ height: 5, borderRadius: 999, background: 'var(--surface-3)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: barColor, borderRadius: 999 }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Action Queues */}
      <div className="charts-grid-equal">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Low-Stock Watchlist</div>
              <div className="card-subtitle">Generate draft purchase orders in one click</div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/materials')}>View all <ArrowRight size={13} /></button>
          </div>
          {lowStockItems.length === 0 ? (
            <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>All stock levels are healthy.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {lowStockItems.map((item) => (
                <div key={item.id} className="action-row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} onClick={() => navigate(`/materials/${item.id}`)}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 1 }}>
                      <span className="font-mono">{item.material_id}</span> ·{' '}
                      <span className="font-mono" style={{ color: 'var(--warning)', fontWeight: 600 }}>
                        {item.quantity}/{item.min_stock_level} {item.unit}
                      </span>
                    </div>
                  </div>
                  {canManage() && (
                    <button className="btn btn-secondary btn-sm" disabled={busyId === item.id} onClick={() => handleDraftPO(item)}>
                      <ShoppingCart size={12.5} /> {busyId === item.id ? 'Creating…' : 'Draft PO'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Pending Queue</div>
              <div className="card-subtitle">SIV approvals, QC inspections &amp; shipments</div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/sivs')}>Open SIVs <ArrowRight size={13} /></button>
          </div>
          {pendingSIVList.length === 0 && pendingInspectionsList.length === 0 && activeCNoteList.length === 0 ? (
            <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No pending actions.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pendingSIVList.map((siv) => (
                <div key={siv.id} className="action-row">
                  <ClipboardCheck size={15} style={{ color: 'var(--warning)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {siv.material_name} <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>{siv.siv_number}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {siv.department} · {Number(siv.quantity_issued).toLocaleString('en-IN')} units
                    </div>
                  </div>
                  {isAdmin() ? (
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button className="btn btn-secondary btn-sm btn-icon" disabled={busyId === siv.id} onClick={() => handleApproveSIV(siv)} title="Approve" style={{ color: 'var(--accent)' }}><Check size={14} /></button>
                      <button className="btn btn-secondary btn-sm btn-icon" disabled={busyId === siv.id} onClick={() => handleRejectSIV(siv)} title="Reject" style={{ color: 'var(--danger)' }}><X size={14} /></button>
                    </div>
                  ) : (
                    <button className="btn btn-ghost btn-sm" onClick={() => navigate('/sivs')}>View</button>
                  )}
                </div>
              ))}
              {pendingInspectionsList.slice(0, 2).map((insp) => (
                <div key={insp.id} className="action-row" onClick={() => navigate('/quality')} style={{ cursor: 'pointer' }}>
                  <ShieldCheck size={15} style={{ color: 'var(--info)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{insp.material_name}</div>
                    <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{insp.inspection_number} · QC required</div>
                  </div>
                  <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} />
                </div>
              ))}
              {activeCNoteList.slice(0, 2).map((cn) => (
                <div key={cn.id} className="action-row" onClick={() => navigate('/cnotes')} style={{ cursor: 'pointer' }}>
                  <Truck size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{cn.material_name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      <span className="font-mono">{cn.cnote_number}</span> · {cn.vendor_name} · {cn.status.replace('_', ' ')}
                    </div>
                  </div>
                  <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Valuation & Quality Donut */}
      <div className="charts-grid">
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Valuation by Category</div>
              <div className="chart-sub">Holding value distribution across top groups</div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={categories} layout="vertical" margin={{ left: 6, right: 16 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" horizontal={false} />
              <XAxis type="number" tickFormatter={formatINRCompact} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="category" width={125} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip currency />} />
              <Bar dataKey="value" name="Value" radius={[0, 4, 4, 0]} barSize={16}>
                {categories.map((_, idx) => <Cell key={idx} fill={idx === 0 ? inkColor : idx === 1 ? tealColor : mutedBar} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Quality Outcomes</div>
              <div className="chart-sub">Pass / fail / pending breakdown</div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <PieChart>
              <Pie data={qualityData.length ? qualityData : [{ name: 'pending', value: 1 }]} cx="50%" cy="46%" innerRadius={52} outerRadius={74} paddingAngle={2} dataKey="value" nameKey="name">
                {(qualityData.length ? qualityData : [{ name: 'pending' }]).map((q, i) => (
                  <Cell key={i} fill={QUALITY_COLORS[q.name] || mutedBar} stroke="none" />
                ))}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap', fontSize: 11.5, marginTop: -10 }}>
            {qualityData.map((q) => (
              <span key={q.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textTransform: 'capitalize', color: 'var(--text-secondary)' }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: QUALITY_COLORS[q.name] || mutedBar }} />
                {q.name}: <strong className="font-mono" style={{ color: 'var(--text)' }}>{q.value}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Tables */}
      <div className="charts-grid">
        <div className="table-wrapper">
          <div className="table-toolbar">
            <span className="card-title">Recent Materials</span>
            <div className="table-toolbar-right">
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/materials')} id="view-all-materials">All <ArrowRight size={13} /></button>
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Material</th><th>Category</th><th>Stock</th><th>Value</th><th>Status</th></tr></thead>
              <tbody>
                {recentMats.map((m) => {
                  const st = STATUS_META[m.status] || { label: m.status, color: '#71717a' };
                  const isLow = Number(m.min_stock_level) > 0 && Number(m.quantity) <= Number(m.min_stock_level);
                  return (
                    <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/materials/${m.id}`)}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text)' }}>{m.name}</div>
                        <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{m.material_id}</div>
                      </td>
                      <td><span className="badge badge-neutral">{m.category || 'General'}</span></td>
                      <td className="font-mono tabular-nums" style={{ color: isLow ? 'var(--warning)' : 'var(--text)' }}>
                        {Number(m.quantity).toLocaleString('en-IN')} {m.unit}
                      </td>
                      <td className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--text)' }}>{formatINRCompact(m.total_value)}</td>
                      <td><span className="badge badge-neutral badge-dot" style={{ color: m.status === 'stored' ? 'var(--accent)' : st.color }}>{st.label}</span></td>
                    </tr>
                  );
                })}
                {recentMats.length === 0 && <tr><td colSpan={5} className="table-empty"><div className="table-empty-text">No materials yet</div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div><div className="card-title">Stock Ledger</div><div className="card-subtitle">Latest inflows &amp; outflows</div></div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/inventory')}>Ledger <ArrowRight size={13} /></button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {recentTxns.slice(0, 6).map((tx) => {
              const isIn = tx.type === 'stock_in' || tx.type === 'return';
              return (
                <div key={tx.id} style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                  <div style={{ width: 28, height: 28, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border)', background: 'var(--surface-2)', color: isIn ? 'var(--accent)' : 'var(--danger)', flexShrink: 0 }}>
                    {isIn ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tx.material_name || 'Material'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {tx.reference_number || tx.type.replace('_', ' ')} · {tx.created_at ? formatDistanceToNow(new Date(tx.created_at), { addSuffix: true }) : ''}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums" style={{ fontSize: 12, fontWeight: 600, color: isIn ? 'var(--accent)' : 'var(--text)' }}>
                    {isIn ? '+' : '-'}{Number(tx.quantity).toLocaleString('en-IN')}
                  </div>
                </div>
              );
            })}
            {recentTxns.length === 0 && <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No transactions yet.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
