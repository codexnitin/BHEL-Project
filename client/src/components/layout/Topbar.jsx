import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Menu,
  Search,
  Sun,
  Moon,
  Bell,
  ChevronDown,
  ChevronRight,
  Settings,
  BarChart3,
  LogOut,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { notificationsService } from '../../services/api';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const ROUTE_LABELS = {
  '/': 'Dashboard',
  '/materials': 'Materials',
  '/vendors': 'Vendors',
  '/purchase-orders': 'Purchase Orders',
  '/cnotes': 'Consignment Notes',
  '/inventory': 'Inventory',
  '/warehouse': 'Warehouses',
  '/quality': 'Quality Control',
  '/movements': 'Movements',
  '/sivs': 'Issue Vouchers',
  '/qr': 'QR Scanner',
  '/workflows': 'Workflows',
  '/reports': 'Reports',
  '/audit-logs': 'Audit Logs',
  '/notifications': 'Notifications',
  '/settings': 'Settings',
  '/settings/users': 'Users',
};

function getPageLabel(pathname) {
  if (ROUTE_LABELS[pathname]) return ROUTE_LABELS[pathname];
  const base = '/' + pathname.split('/')[1];
  return ROUTE_LABELS[base] ? `${ROUTE_LABELS[base]} / Detail` : 'Workspace';
}

export default function Topbar({ collapsed, onMenuToggle, onSearchOpen }) {
  const { user, logout, theme, toggleTheme } = useAuth();
  const { connected, lastEventAt } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const [notifs, setNotifs] = useState([]);
  const [unread, setUnread] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showUser, setShowUser] = useState(false);
  const notifRef = useRef(null);
  const userRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await notificationsService.getAll();
      setNotifs(data.data || []);
      setUnread(data.unread || 0);
    } catch {}
  }, []);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, [loadNotifications, lastEventAt]);

  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifs(false);
      if (userRef.current && !userRef.current.contains(e.target)) setShowUser(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleMarkAllRead = async () => {
    await notificationsService.markAllRead();
    setUnread(0);
    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out');
    navigate('/login');
  };

  const initials =
    user?.name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U';

  return (
    <header className={`topbar${collapsed ? ' sidebar-collapsed' : ''}`}>
      <button className="topbar-btn mobile-menu-btn" onClick={onMenuToggle} aria-label="Open menu" id="mobile-menu-btn">
        <Menu size={17} />
      </button>

      <div className="topbar-breadcrumb">
        <span>SMIMP</span>
        <ChevronRight size={13} />
        <strong>{getPageLabel(location.pathname)}</strong>
      </div>

      <div className="topbar-spacer" />

      <div
        className="topbar-search"
        onClick={onSearchOpen}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onSearchOpen()}
        id="global-search-trigger"
      >
        <Search size={14} />
        <span>Search anything…</span>
        <kbd>Ctrl K</kbd>
      </div>

      <div className={`live-indicator${connected ? '' : ' offline'}`} title={connected ? 'Live sync active' : 'Reconnecting'}>
        <span className="live-dot" />
        <span>{connected ? 'Live' : 'Sync'}</span>
      </div>

      <div className="topbar-actions">
        <button className="topbar-btn" onClick={toggleTheme} title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} id="theme-toggle">
          {theme === 'dark' ? <Sun size={15.5} /> : <Moon size={15.5} />}
        </button>

        <div ref={notifRef} style={{ position: 'relative' }}>
          <button
            className="topbar-btn"
            onClick={() => {
              setShowNotifs(!showNotifs);
              setShowUser(false);
            }}
            aria-label="Notifications"
            id="notifications-btn"
          >
            <Bell size={15.5} />
            {unread > 0 && <span className="topbar-badge">{unread > 9 ? '9+' : unread}</span>}
          </button>

          {showNotifs && (
            <div className="notif-dropdown">
              <div className="notif-header">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  Notifications
                  {unread > 0 && <span className="badge badge-danger">{unread}</span>}
                </span>
                {unread > 0 && (
                  <button className="btn btn-ghost btn-sm" onClick={handleMarkAllRead}>
                    <CheckCheck size={13} /> Clear
                  </button>
                )}
              </div>
              <div style={{ maxHeight: 340, overflowY: 'auto' }}>
                {notifs.length === 0 ? (
                  <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
                    No notifications
                  </div>
                ) : (
                  notifs.map((n) => (
                    <div
                      key={n.id}
                      className={`notif-item${!n.is_read ? ' unread' : ''}`}
                      onClick={async () => {
                        if (!n.is_read) {
                          await notificationsService.markRead(n.id);
                          setNotifs((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
                          setUnread((u) => Math.max(0, u - 1));
                        }
                      }}
                    >
                      {!n.is_read && <div className="notif-dot" />}
                      <div style={{ flex: 1 }}>
                        <div className="notif-title">{n.title}</div>
                        <div className="notif-body">{n.body}</div>
                        <div className="notif-time">
                          {n.created_at ? formatDistanceToNow(new Date(n.created_at), { addSuffix: true }) : ''}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div ref={userRef} style={{ position: 'relative' }}>
          <button
            className="topbar-user"
            onClick={() => {
              setShowUser(!showUser);
              setShowNotifs(false);
            }}
            id="user-menu-btn"
          >
            <div className="user-avatar">
              {user?.avatar_url ? (
                <img src={user.avatar_url} alt={user.name} referrerPolicy="no-referrer" />
              ) : (
                initials
              )}
            </div>
            <div className="user-info">
              <span className="user-name">{user?.name}</span>
              <span className="user-role">{user?.role?.replace('_', ' ')}</span>
            </div>
            <ChevronDown size={13} style={{ color: 'var(--text-muted)' }} />
          </button>

          {showUser && (
            <div className="dropdown-menu">
              <div className="dropdown-header">
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}>{user?.name}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{user?.email}</div>
                {user?.google_linked && (
                  <span className="badge badge-info" style={{ marginTop: 6, fontSize: 10 }}>Google OAuth</span>
                )}
              </div>
              <button className="dropdown-item" onClick={() => { navigate('/settings'); setShowUser(false); }}>
                <Settings size={14} /> Settings
              </button>
              <button className="dropdown-item" onClick={() => { navigate('/notifications'); setShowUser(false); }}>
                <Bell size={14} /> Notifications
              </button>
              <button className="dropdown-item" onClick={() => { navigate('/reports'); setShowUser(false); }}>
                <BarChart3 size={14} /> Reports
              </button>
              <div style={{ borderTop: '1px solid var(--border)' }}>
                <button className="dropdown-item danger" onClick={handleLogout}>
                  <LogOut size={14} /> Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
