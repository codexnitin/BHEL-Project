import { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  Package,
  CheckCircle2,
  Truck,
  CheckCheck,
} from 'lucide-react';
import { notificationsService } from '../../services/api';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const TYPE_CONFIG = {
  low_stock:          { icon: AlertTriangle, color: 'var(--warning)' },
  inspection_failed:  { icon: XCircle,       color: 'var(--danger)' },
  inspection_pending: { icon: ShieldCheck,   color: 'var(--info)' },
  po_received:        { icon: Package,       color: 'var(--accent)' },
  approval_done:      { icon: CheckCircle2,  color: 'var(--accent)' },
  material_received:  { icon: Truck,         color: 'var(--info)' },
  siv_approved:       { icon: CheckCircle2,  color: 'var(--accent)' },
  siv_rejected:       { icon: XCircle,       color: 'var(--danger)' },
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await notificationsService.getAll();
      setNotifications(data.data || []);
      setUnread(data.unread || 0);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const markRead = async (id) => {
    await notificationsService.markRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
  };

  const markAllRead = async () => {
    await notificationsService.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    toast.success('All marked as read');
  };

  const unreadList = notifications.filter((n) => !n.is_read);
  const readList = notifications.filter((n) => n.is_read);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Bell size={20} /> Notifications</h1>
          <p className="page-subtitle">{unread} unread · {notifications.length} total</p>
        </div>
        <div className="page-actions">
          {unread > 0 && <button className="btn btn-secondary" onClick={markAllRead} id="mark-all-read-btn"><CheckCheck size={14} /> Mark All Read</button>}
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[...Array(5)].map((_, i) => <div key={i} className="skeleton" style={{ height: 68 }} />)}
        </div>
      ) : notifications.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 56 }}>
          <Bell size={34} style={{ color: 'var(--text-muted)', opacity: 0.5, marginBottom: 10 }} />
          <div style={{ fontWeight: 600, fontSize: 14 }}>All caught up</div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>No notifications to show.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {unreadList.length > 0 && (
            <div>
              <div style={{ fontWeight: 600, fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Unread ({unreadList.length})</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {unreadList.map((n) => {
                  const cfg = TYPE_CONFIG[n.type] || { icon: Bell, color: 'var(--text)' };
                  const Icon = cfg.icon;
                  return (
                    <div key={n.id} className="action-row" style={{ cursor: 'pointer', borderColor: 'var(--border-light)' }} onClick={() => markRead(n.id)}>
                      <div style={{ width: 32, height: 32, borderRadius: 7, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: cfg.color, flexShrink: 0 }}>
                        <Icon size={15} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                          <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text)' }}>{n.title}</div>
                          <div className="font-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)', flexShrink: 0 }}>
                            {n.created_at ? formatDistanceToNow(new Date(n.created_at), { addSuffix: true }) : ''}
                          </div>
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{n.body}</div>
                      </div>
                      <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {readList.length > 0 && (
            <div>
              <div style={{ fontWeight: 600, fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Earlier ({readList.length})</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {readList.map((n) => {
                  const cfg = TYPE_CONFIG[n.type] || { icon: Bell, color: 'var(--text-muted)' };
                  const Icon = cfg.icon;
                  return (
                    <div key={n.id} className="action-row" style={{ opacity: 0.72 }}>
                      <div style={{ width: 30, height: 30, borderRadius: 7, background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', flexShrink: 0 }}>
                        <Icon size={14} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ fontWeight: 600, fontSize: 12.5, color: 'var(--text)' }}>{n.title}</div>
                          <div className="font-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                            {n.created_at ? formatDistanceToNow(new Date(n.created_at), { addSuffix: true }) : ''}
                          </div>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{n.body}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
