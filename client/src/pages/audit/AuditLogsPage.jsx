import { useState, useEffect, useCallback } from 'react';
import { History, RefreshCw } from 'lucide-react';
import { auditService } from '../../services/api';
import { format } from 'date-fns';

const ACTION_COLORS = {
  CREATE: 'var(--accent)',
  UPDATE: 'var(--warning)',
  DELETE: 'var(--danger)',
  LOGIN: 'var(--info)',
  LOGOUT: 'var(--text-muted)',
  REGISTER: 'var(--accent)',
  GOOGLE_LOGIN: 'var(--info)',
  GOOGLE_SIGNUP: 'var(--accent)',
};

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const LIMIT = 50;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await auditService.getLogs({ page, limit: LIMIT, action: actionFilter, entity_type: entityFilter });
      setLogs(data.data || []);
      setTotal(data.total || 0);
    } catch {} finally { setLoading(false); }
  }, [page, actionFilter, entityFilter]);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><History size={20} /> Audit Logs</h1>
          <p className="page-subtitle">{total.toLocaleString('en-IN')} recorded events</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={load}><RefreshCw size={14} /> Refresh</button>
        </div>
      </div>

      <div className="table-wrapper">
        <div className="table-toolbar">
          <input className="form-input" style={{ maxWidth: 220 }} placeholder="Filter by entity…" value={entityFilter} onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }} id="audit-entity-filter" />
          <div className="table-toolbar-right">
            <select className="form-select" style={{ maxWidth: 170 }} value={actionFilter} onChange={(e) => { setActionFilter(e.target.value); setPage(1); }} id="audit-action-filter">
              <option value="">All Actions</option>
              {['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'REGISTER', 'GOOGLE_LOGIN', 'GOOGLE_SIGNUP', 'LOGOUT'].map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Timestamp</th><th>User</th><th>Action</th><th>Entity</th><th>IP</th><th style={{ textAlign: 'right' }}>Details</th></tr></thead>
            <tbody>
              {loading ? [...Array(8)].map((_, i) => <tr key={i}><td colSpan={6}><div className="skeleton" style={{ height: 16 }} /></td></tr>) :
                logs.map((log) => (
                  <tr key={log.id}>
                    <td className="font-mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {log.timestamp ? format(new Date(log.timestamp), 'dd MMM yy, HH:mm:ss') : '—'}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text)', fontSize: 13 }}>{log.user_name || 'System'}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{log.user_email}</div>
                    </td>
                    <td>
                      <span className="badge badge-neutral badge-dot" style={{ color: ACTION_COLORS[log.action] || 'var(--text-muted)' }}>
                        {log.action}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontSize: 12.5, fontWeight: 600, textTransform: 'capitalize', color: 'var(--text)' }}>{log.entity_type?.replace('_', ' ')}</div>
                      {log.entity_id && <div className="font-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{log.entity_id.slice(0, 8)}…</div>}
                    </td>
                    <td className="font-mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{log.ip_address || '—'}</td>
                    <td style={{ textAlign: 'right' }}>
                      {log.prev_value || log.new_value ? (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => window.alert(JSON.stringify({ prev: log.prev_value, new: log.new_value }, null, 2))}
                        >
                          Inspect
                        </button>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              {!loading && logs.length === 0 && (
                <tr><td colSpan={6} className="table-empty"><div className="table-empty-icon"><History size={28} /></div><div className="table-empty-text">No audit logs</div></td></tr>
              )}
            </tbody>
          </table>
        </div>
        {Math.ceil(total / LIMIT) > 1 && (
          <div className="pagination">
            <span className="pagination-info">Page {page} of {Math.ceil(total / LIMIT)} · {total.toLocaleString('en-IN')} records</span>
            <div className="pagination-controls">
              <button className="page-btn" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>‹</button>
              <button className="page-btn" disabled={page >= Math.ceil(total / LIMIT)} onClick={() => setPage((p) => p + 1)}>›</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
