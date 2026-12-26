import { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, Plus, CheckCircle2, XCircle, Clock, AlertTriangle, RefreshCw, X } from 'lucide-react';
import { qualityService, materialsService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const RESULTS = ['pending', 'pass', 'fail', 'conditional'];

const RESULT_CONFIG = {
  pass:        { label: 'Pass',        color: 'var(--accent)',    bg: 'var(--accent-glow)',   icon: CheckCircle2 },
  fail:        { label: 'Fail',        color: 'var(--danger)',    bg: 'var(--danger-glow)',   icon: XCircle },
  pending:     { label: 'Pending',     color: 'var(--warning)',   bg: 'var(--warning-glow)',  icon: Clock },
  conditional: { label: 'Conditional', color: 'var(--secondary)', bg: 'rgba(139,92,246,.14)', icon: AlertTriangle },
};

function InspectionModal({ materials, onClose, onSaved }) {
  const [form, setForm] = useState({ material_id: '', notes: '', quantity_inspected: '', quantity_passed: '', quantity_failed: '' });
  const [loading, setLoading] = useState(false);
  const f = (k) => ({ value: form[k] || '', onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.material_id) { toast.error('Select a material'); return; }
    setLoading(true);
    try {
      await qualityService.createInspection(form);
      toast.success('Inspection created');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header"><h2 className="modal-title"><ShieldCheck size={18} /> New Inspection</h2><button className="modal-close" onClick={onClose}><X size={16} /></button></div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label className="form-label required">Material</label>
              <select className="form-select" value={form.material_id} onChange={(e) => setForm({ ...form, material_id: e.target.value })} id="insp-material">
                <option value="">— Select Material —</option>
                {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.material_id})</option>)}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Qty Inspected</label><input className="form-input" type="number" {...f('quantity_inspected')} /></div>
              <div className="form-group"><label className="form-label">Qty Passed</label><input className="form-input" type="number" {...f('quantity_passed')} /></div>
              <div className="form-group"><label className="form-label">Qty Failed</label><input className="form-input" type="number" {...f('quantity_failed')} /></div>
            </div>
            <div className="form-group"><label className="form-label">Notes</label><textarea className="form-textarea" placeholder="Inspection findings…" {...f('notes')} /></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Creating…' : 'Create Inspection'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ResultUpdateModal({ inspection, onClose, onSaved }) {
  const [result, setResult] = useState(inspection.result || 'pending');
  const [notes, setNotes] = useState(inspection.notes || '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await qualityService.updateInspection(inspection.id, { result, notes });
      toast.success('Inspection updated');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header"><h2 className="modal-title"><ShieldCheck size={18} /> Update Result — {inspection.inspection_number}</h2><button className="modal-close" onClick={onClose}><X size={16} /></button></div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 10 }}>
              {RESULTS.map((r) => {
                const cfg = RESULT_CONFIG[r];
                const Icon = cfg.icon;
                const active = result === r;
                return (
                  <button
                    key={r}
                    type="button"
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                      padding: 12, borderRadius: 10,
                      border: `1.5px solid ${active ? cfg.color : 'var(--border)'}`,
                      background: active ? cfg.bg : 'var(--surface-2)',
                      cursor: 'pointer', color: active ? cfg.color : 'var(--text)',
                      fontWeight: 600, fontSize: 13.5,
                    }}
                    onClick={() => setResult(r)}
                    id={`result-${r}`}
                  >
                    <Icon size={16} /> {cfg.label}
                  </button>
                );
              })}
            </div>
            <div className="form-group"><label className="form-label">Notes / Findings</label><textarea className="form-textarea" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Updating…' : 'Update Result'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function QualityPage() {
  const { canManage } = useAuth();
  const [inspections, setInspections] = useState([]);
  const [allCounts, setAllCounts] = useState({ pass: 0, fail: 0, pending: 0, conditional: 0 });
  const [total, setTotal] = useState(0);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [updateModal, setUpdateModal] = useState(null);
  const [resultFilter, setResultFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data }, { data: full }] = await Promise.all([
        qualityService.getInspections({ result: resultFilter, limit: 50 }),
        qualityService.getInspections({ limit: 200 }),
      ]);
      setInspections(data.data || []);
      setTotal(data.total || 0);
      const counts = { pass: 0, fail: 0, pending: 0, conditional: 0 };
      (full.data || []).forEach((item) => { if (counts[item.result] !== undefined) counts[item.result]++; });
      setAllCounts(counts);
    } catch {} finally { setLoading(false); }
  }, [resultFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { materialsService.getAll({ limit: 200 }).then(({ data }) => setMaterials(data.data || [])).catch(() => {}); }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><ShieldCheck size={22} /> Quality Control</h1>
          <p className="page-subtitle">{total} inspection record{total !== 1 ? 's' : ''}</p>
        </div>
        <div className="page-actions">
          {canManage() && <button className="btn btn-primary" onClick={() => setModal(true)} id="new-inspection-btn"><Plus size={16} /> New Inspection</button>}
        </div>
      </div>

      <div className="kpi-grid">
        {['pass', 'fail', 'pending', 'conditional'].map((r) => {
          const cfg = RESULT_CONFIG[r];
          const Icon = cfg.icon;
          const active = resultFilter === r;
          return (
            <div
              key={r}
              className="kpi-card clickable"
              style={{ '--kpi-color': cfg.color, '--kpi-color-bg': cfg.bg, borderColor: active ? cfg.color : undefined }}
              onClick={() => setResultFilter(active ? '' : r)}
            >
              <div className="kpi-header">
                <span className="kpi-label">{cfg.label}</span>
                <div className="kpi-icon"><Icon size={17} /></div>
              </div>
              <div className="kpi-value" style={{ color: cfg.color }}>{allCounts[r]}</div>
              <div className="kpi-meta">{active ? 'Active filter' : 'Click to filter'}</div>
            </div>
          );
        })}
      </div>

      <div className="table-wrapper">
        <div className="table-toolbar">
          <span className="card-title">Inspection Records</span>
          <div className="table-toolbar-right">
            <select className="form-select" style={{ maxWidth: 160 }} value={resultFilter} onChange={(e) => setResultFilter(e.target.value)} id="quality-filter">
              <option value="">All Results</option>
              {RESULTS.map((r) => <option key={r} value={r}>{RESULT_CONFIG[r].label}</option>)}
            </select>
            <button className="btn btn-secondary btn-sm btn-icon" onClick={load} title="Refresh"><RefreshCw size={14} /></button>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Inspection #</th><th>Material</th><th>Inspector</th><th>Result</th><th>Inspected</th><th>Pass / Fail</th><th>Date</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>
              {loading ? [...Array(5)].map((_, i) => <tr key={i}><td colSpan={8}><div className="skeleton" style={{ height: 18 }} /></td></tr>) :
                inspections.map((i) => {
                  const cfg = RESULT_CONFIG[i.result] || RESULT_CONFIG.pending;
                  return (
                    <tr key={i.id}>
                      <td><code className="font-mono" style={{ fontSize: 12, color: 'var(--primary-light)' }}>{i.inspection_number}</code></td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text)' }}>{i.material_name}</div>
                        <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{i.mat_id}</div>
                      </td>
                      <td>{i.inspector_name || '—'}</td>
                      <td><span className="badge badge-dot" style={{ background: cfg.bg, color: cfg.color }}>{cfg.label}</span></td>
                      <td className="font-mono tabular-nums">{i.quantity_inspected || '—'}</td>
                      <td className="font-mono tabular-nums" style={{ fontSize: 12 }}>
                        <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{i.quantity_passed || 0}</span> / <span style={{ color: 'var(--danger)', fontWeight: 600 }}>{i.quantity_failed || 0}</span>
                      </td>
                      <td className="font-mono" style={{ fontSize: 12 }}>{i.inspected_at ? format(new Date(i.inspected_at), 'dd MMM yyyy') : <span className="text-muted">Pending</span>}</td>
                      <td style={{ textAlign: 'right' }}>
                        {canManage() && i.result === 'pending' && (
                          <button className="btn btn-primary btn-sm" onClick={() => setUpdateModal(i)} id={`update-insp-${i.id}`}>Record Result</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              {!loading && inspections.length === 0 && <tr><td colSpan={8} className="table-empty"><div className="table-empty-icon"><ShieldCheck size={32} /></div><div className="table-empty-text">No inspections found</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {modal && <InspectionModal materials={materials} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
      {updateModal && <ResultUpdateModal inspection={updateModal} onClose={() => setUpdateModal(null)} onSaved={() => { setUpdateModal(null); load(); }} />}
    </div>
  );
}
