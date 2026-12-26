import { useState, useEffect } from 'react';
import {
  BarChart3,
  Package,
  Boxes,
  FileText,
  ClipboardCheck,
  ShieldCheck,
  History,
  FileDown,
  FileSpreadsheet,
  FileCode2,
  Check,
} from 'lucide-react';
import { reportsService, downloadBlob, vendorsService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

const REPORT_TYPES = [
  { id: 'materials', title: 'Materials Inventory', desc: 'Complete stock catalog with holding valuations and thresholds', icon: Package, color: '#5b6cfa', bg: 'var(--primary-glow)', filters: ['status', 'category'] },
  { id: 'inventory', title: 'Inventory Transactions', desc: 'All stock-in, stock-out, transfer, and adjustment ledger entries', icon: Boxes, color: '#10b981', bg: 'var(--accent-glow)', filters: ['type'] },
  { id: 'cnotes', title: 'Consignment Notes (C-Notes)', desc: 'Inbound vendor shipments, transporters, and gate arrivals', icon: FileText, color: '#0ea5e9', bg: 'var(--info-glow)', filters: ['cnoteStatus', 'vendor', 'dateRange'] },
  { id: 'sivs', title: 'Store Issue Vouchers (SIV)', desc: 'Departmental requisitions, approvals, and issue history', icon: ClipboardCheck, color: '#84cc16', bg: 'rgba(132,204,22,.12)', filters: ['sivStatus', 'department', 'dateRange'] },
  { id: 'quality', title: 'Quality Inspections', desc: 'Inspection logs with pass/fail ratios and defect metrics', icon: ShieldCheck, color: '#8b5cf6', bg: 'rgba(139,92,246,.14)', filters: [] },
  { id: 'audit', title: 'Security Audit Trail', desc: 'Immutable log of logins, edits, and deletions', icon: History, color: '#f59e0b', bg: 'var(--warning-glow)', filters: [], adminOnly: true },
];

const FORMATS = [
  { id: 'pdf', label: 'PDF Document', ext: '.pdf', mime: 'application/pdf', icon: FileDown },
  { id: 'excel', label: 'Excel Workbook', ext: '.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', icon: FileSpreadsheet },
  { id: 'csv', label: 'CSV Spreadsheet', ext: '.csv', mime: 'text/csv', icon: FileCode2 },
];

const DEPARTMENTS = ['Assembly Line 1', 'Assembly Line 2', 'Assembly Line 3', 'Fabrication Shop', 'Maintenance', 'Safety Department', 'Quality Control', 'DTG', 'Stores', 'IT'];

export default function ReportsPage() {
  const { isAdmin } = useAuth();
  const [selected, setSelected] = useState('materials');
  const [format, setFormat] = useState('pdf');
  const [filters, setFilters] = useState({});
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(false);

  const report = REPORT_TYPES.find((r) => r.id === selected);
  const visibleReports = REPORT_TYPES.filter((r) => !r.adminOnly || isAdmin());
  const ReportIcon = report?.icon || BarChart3;

  useEffect(() => {
    setFilters({});
    if (selected === 'cnotes') {
      vendorsService.getAll({ limit: 100 }).then(({ data }) => setVendors(data.data || [])).catch(() => {});
    }
  }, [selected]);

  const generateReport = async () => {
    setLoading(true);
    const params = { format, ...filters };
    const fmtConfig = FORMATS.find((f) => f.id === format);
    try {
      let response;
      if (selected === 'materials') response = await reportsService.materials(params);
      else if (selected === 'inventory') response = await reportsService.inventory(params);
      else if (selected === 'quality') response = await reportsService.quality(params);
      else if (selected === 'audit') response = await reportsService.audit(params);
      else if (selected === 'cnotes') response = await reportsService.cnotes(params);
      else if (selected === 'sivs') response = await reportsService.sivs(params);

      const filename = `smimp_${selected}_${new Date().toISOString().split('T')[0]}${fmtConfig.ext}`;
      downloadBlob(response.data, filename, fmtConfig.mime);
      toast.success(`Downloaded ${fmtConfig.label}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Report generation failed');
    } finally { setLoading(false); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><BarChart3 size={22} /> Reports &amp; Export</h1>
          <p className="page-subtitle">Generate formatted PDF, Excel, and CSV exports across every module</p>
        </div>
      </div>

      <div className="charts-grid" style={{ gridTemplateColumns: '1.85fr 1fr', alignItems: 'start' }}>
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14, marginBottom: 16 }}>
            {visibleReports.map((r) => {
              const Icon = r.icon;
              const active = selected === r.id;
              return (
                <div
                  key={r.id}
                  className="card"
                  style={{ cursor: 'pointer', borderColor: active ? r.color : undefined, background: active ? r.bg : undefined }}
                  onClick={() => setSelected(r.id)}
                  id={`report-type-${r.id}`}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                    <div style={{ width: 40, height: 40, borderRadius: 10, background: `${r.color}22`, color: r.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Icon size={20} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>{r.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>{r.desc}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="card" style={{ padding: 36, textAlign: 'center' }}>
            <div style={{ width: 54, height: 54, borderRadius: 14, background: report?.bg, color: report?.color, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
              <ReportIcon size={26} />
            </div>
            <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text)' }}>{report?.title}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 420, margin: '6px auto 0' }}>{report?.desc}</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <div className="card-header"><span className="card-title">Export Format</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {FORMATS.map((f) => {
                const Icon = f.icon;
                const active = format === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    className="action-row"
                    style={{ width: '100%', cursor: 'pointer', borderColor: active ? 'var(--primary)' : undefined, background: active ? 'var(--primary-glow)' : undefined, color: 'var(--text)', textAlign: 'left' }}
                    onClick={() => setFormat(f.id)}
                    id={`format-${f.id}`}
                  >
                    <Icon size={17} style={{ color: active ? 'var(--primary-light)' : 'var(--text-muted)' }} />
                    <span style={{ flex: 1, fontWeight: 600, fontSize: 13.5 }}>{f.label}</span>
                    {active && <Check size={15} style={{ color: 'var(--primary-light)' }} />}
                  </button>
                );
              })}
            </div>
          </div>

          {report?.filters?.length > 0 && (
            <div className="card">
              <div className="card-header"><span className="card-title">Filters</span></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {report.filters.includes('status') && (
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="form-select" value={filters.status || ''} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                      <option value="">All Statuses</option>
                      {['received', 'under_review', 'quality_check', 'approved', 'stored', 'issued', 'rejected'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                  </div>
                )}
                {report.filters.includes('cnoteStatus') && (
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="form-select" value={filters.status || ''} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                      <option value="">All Statuses</option>
                      {['draft', 'in_transit', 'received', 'verified', 'rejected'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                  </div>
                )}
                {report.filters.includes('sivStatus') && (
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="form-select" value={filters.status || ''} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                      <option value="">All Statuses</option>
                      {['pending', 'approved', 'issued', 'rejected', 'returned'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                )}
                {report.filters.includes('category') && (
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <input className="form-input" placeholder="Filter by category" value={filters.category || ''} onChange={(e) => setFilters({ ...filters, category: e.target.value })} />
                  </div>
                )}
                {report.filters.includes('type') && (
                  <div className="form-group">
                    <label className="form-label">Transaction Type</label>
                    <select className="form-select" value={filters.type || ''} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
                      <option value="">All Types</option>
                      {['stock_in', 'stock_out', 'transfer', 'adjustment', 'return', 'disposal'].map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
                    </select>
                  </div>
                )}
                {report.filters.includes('vendor') && (
                  <div className="form-group">
                    <label className="form-label">Vendor</label>
                    <select className="form-select" value={filters.vendor_id || ''} onChange={(e) => setFilters({ ...filters, vendor_id: e.target.value })}>
                      <option value="">All Vendors</option>
                      {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </select>
                  </div>
                )}
                {report.filters.includes('department') && (
                  <div className="form-group">
                    <label className="form-label">Department</label>
                    <select className="form-select" value={filters.department || ''} onChange={(e) => setFilters({ ...filters, department: e.target.value })}>
                      <option value="">All Departments</option>
                      {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                )}
                {report.filters.includes('dateRange') && (
                  <div className="form-row" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div className="form-group"><label className="form-label">From</label><input className="form-input" type="date" value={filters.from_date || ''} onChange={(e) => setFilters({ ...filters, from_date: e.target.value })} /></div>
                    <div className="form-group"><label className="form-label">To</label><input className="form-input" type="date" value={filters.to_date || ''} onChange={(e) => setFilters({ ...filters, to_date: e.target.value })} /></div>
                  </div>
                )}
              </div>
            </div>
          )}

          <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={generateReport} disabled={loading} id="generate-report-btn">
            {loading ? <><div className="spinner" /> Generating…</> : <><FileDown size={17} /> Download {format.toUpperCase()} Report</>}
          </button>
        </div>
      </div>
    </div>
  );
}
