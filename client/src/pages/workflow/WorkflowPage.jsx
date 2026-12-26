import { useState, useEffect, useCallback } from 'react';
import { GitBranch, Plus, Pencil, Trash2, ArrowRight, X } from 'lucide-react';
import { workflowsService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

const DEFAULT_STAGES = [
  { id: 'received', name: 'Received', color: '#52525b', order: 1 },
  { id: 'under_review', name: 'Under Review', color: '#b45309', order: 2 },
  { id: 'quality_check', name: 'Quality Check', color: '#0369a1', order: 3 },
  { id: 'approved', name: 'Approved', color: '#0d9488', order: 4 },
  { id: 'stored', name: 'Stored', color: '#141413', order: 5 },
  { id: 'issued', name: 'Issued', color: '#71717a', order: 6 },
];

function WorkflowModal({ workflow, onClose, onSaved }) {
  const [name, setName] = useState(workflow?.name || '');
  const [stages, setStages] = useState(workflow?.stages || DEFAULT_STAGES);
  const [loading, setLoading] = useState(false);

  const addStage = () => setStages([...stages, { id: `stage_${Date.now()}`, name: 'New Stage', color: '#0d9488', order: stages.length + 1 }]);
  const removeStage = (idx) => setStages(stages.filter((_, i) => i !== idx));
  const updateStage = (idx, key, value) => { const s = [...stages]; s[idx] = { ...s[idx], [key]: value }; setStages(s); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name) { toast.error('Workflow name required'); return; }
    setLoading(true);
    try {
      const data = { name, stages };
      if (workflow?.id) { await workflowsService.update(workflow.id, data); toast.success('Workflow updated'); }
      else { await workflowsService.create(data); toast.success('Workflow created'); }
      onSaved();
    } catch { toast.error('Failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header"><h2 className="modal-title"><GitBranch size={17} /> {workflow?.id ? 'Edit Workflow' : 'New Workflow'}</h2><button className="modal-close" onClick={onClose}><X size={16} /></button></div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group"><label className="form-label required">Workflow Name</label><input className="form-input" placeholder="e.g. Standard Material Workflow" value={name} onChange={(e) => setName(e.target.value)} id="wf-name" /></div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <label className="form-label" style={{ margin: 0 }}>Lifecycle Stages</label>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addStage} id="add-stage-btn"><Plus size={13} /> Add Stage</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {stages.map((stage, idx) => (
                  <div key={idx} className="action-row" style={{ padding: '8px 10px' }}>
                    <span className="font-mono" style={{ color: 'var(--text-muted)', fontSize: 12, width: 20 }}>{idx + 1}</span>
                    <input className="form-input" style={{ flex: 1 }} placeholder="Stage name" value={stage.name} onChange={(e) => updateStage(idx, 'name', e.target.value)} />
                    <input type="color" value={stage.color} onChange={(e) => updateStage(idx, 'color', e.target.value)} style={{ width: 32, height: 32, borderRadius: 6, border: '1px solid var(--border)', cursor: 'pointer', padding: 2, background: 'var(--surface)' }} />
                    <button type="button" className="btn btn-ghost btn-sm btn-icon" style={{ color: 'var(--danger)' }} onClick={() => removeStage(idx)}><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="form-label" style={{ marginBottom: 6 }}>Preview</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {stages.map((stage, idx) => (
                  <div key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span className="badge badge-neutral badge-dot" style={{ color: stage.color }}>{stage.name}</span>
                    {idx < stages.length - 1 && <ArrowRight size={12} style={{ color: 'var(--text-muted)' }} />}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving…' : workflow?.id ? 'Update' : 'Create Workflow'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function WorkflowPage() {
  const { isAdmin } = useAuth();
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { const { data } = await workflowsService.getAll(); setWorkflows(data || []); }
    catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><GitBranch size={20} /> Workflows</h1>
          <p className="page-subtitle">Configure material lifecycle stage pipelines</p>
        </div>
        <div className="page-actions">
          {isAdmin() && <button className="btn btn-primary" onClick={() => setModal('create')} id="create-workflow-btn"><Plus size={14} /> New Workflow</button>}
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 14 }}>
          {[...Array(2)].map((_, i) => <div key={i} className="skeleton" style={{ height: 150 }} />)}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 14 }}>
          {workflows.map((wf) => (
            <div key={wf.id} className="card">
              <div className="card-header">
                <div>
                  <div style={{ fontWeight: 650, fontSize: 14.5, color: 'var(--text)' }}>{wf.name}</div>
                  {wf.is_default && <span className="badge badge-success" style={{ marginTop: 6 }}>Default</span>}
                </div>
                {isAdmin() && <button className="btn btn-secondary btn-sm" onClick={() => setModal(wf)} id={`edit-wf-${wf.id}`}><Pencil size={12.5} /> Edit</button>}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {(wf.stages || []).map((stage, idx) => (
                  <div key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span className="badge badge-neutral badge-dot" style={{ color: stage.color }}>{stage.name}</span>
                    {idx < wf.stages.length - 1 && <ArrowRight size={12} style={{ color: 'var(--text-muted)' }} />}
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 14, fontSize: 11.5, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                {(wf.stages || []).length} stages
              </div>
            </div>
          ))}
          {workflows.length === 0 && (
            <div style={{ gridColumn: '1 / -1' }} className="card">
              <div className="table-empty"><div className="table-empty-icon"><GitBranch size={28} /></div><div className="table-empty-text">No workflows defined</div></div>
            </div>
          )}
        </div>
      )}

      {modal && <WorkflowModal workflow={modal === 'create' ? null : modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </div>
  );
}
