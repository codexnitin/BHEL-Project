import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Factory,
  ReceiptText,
  FileText,
  Boxes,
  Warehouse,
  ShieldCheck,
  ArrowLeftRight,
  ClipboardCheck,
  QrCode,
  GitBranch,
  BarChart3,
  History,
  Bell,
  Settings,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import BrandMark from '../common/BrandMark';

const NAV_ITEMS = [
  {
    section: 'Workspace',
    items: [{ to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true }],
  },
  {
    section: 'Procurement',
    items: [
      { to: '/materials', icon: Package, label: 'Materials' },
      { to: '/vendors', icon: Factory, label: 'Vendors' },
      { to: '/purchase-orders', icon: ReceiptText, label: 'Purchase Orders' },
      { to: '/cnotes', icon: FileText, label: 'C-Notes' },
    ],
  },
  {
    section: 'Operations',
    items: [
      { to: '/inventory', icon: Boxes, label: 'Inventory' },
      { to: '/warehouse', icon: Warehouse, label: 'Warehouses' },
      { to: '/quality', icon: ShieldCheck, label: 'Quality Control' },
      { to: '/movements', icon: ArrowLeftRight, label: 'Movements' },
      { to: '/sivs', icon: ClipboardCheck, label: 'Issue Vouchers' },
    ],
  },
  {
    section: 'Tools',
    items: [
      { to: '/qr', icon: QrCode, label: 'QR Scanner' },
      { to: '/workflows', icon: GitBranch, label: 'Workflows' },
      { to: '/reports', icon: BarChart3, label: 'Reports' },
    ],
  },
  {
    section: 'Administration',
    items: [
      { to: '/audit-logs', icon: History, label: 'Audit Logs', roles: ['super_admin', 'org_admin'] },
      { to: '/notifications', icon: Bell, label: 'Notifications' },
      { to: '/settings/users', icon: Users, label: 'Users', roles: ['super_admin', 'org_admin'] },
      { to: '/settings', icon: Settings, label: 'Settings' },
    ],
  },
];

export default function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const sidebarClass = ['sidebar', collapsed ? 'collapsed' : '', mobileOpen ? 'mobile-open' : '']
    .filter(Boolean)
    .join(' ');

  const initials =
    user?.name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U';

  return (
    <>
      {mobileOpen && <div className="mobile-backdrop" onClick={onMobileClose} />}
      <nav className={sidebarClass} aria-label="Main navigation">
        <div className="sidebar-logo" onClick={() => { navigate('/'); onMobileClose(); }}>
          <div className="sidebar-logo-icon">
            <BrandMark size={26} />
          </div>
          {!collapsed && (
            <div className="sidebar-logo-text">
              <strong>SMIMP</strong>
              <span>Ops</span>
            </div>
          )}
        </div>

        <div className="sidebar-nav">
          {NAV_ITEMS.map((section) => {
            const visibleItems = section.items.filter((item) => !item.roles || (user && item.roles.includes(user.role)));
            if (!visibleItems.length) return null;
            return (
              <div key={section.section} className="nav-section">
                <div className="nav-section-label">{section.section}</div>
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                      onClick={onMobileClose}
                      title={collapsed ? item.label : undefined}
                    >
                      <span className="nav-icon">
                        <Icon size={15.5} strokeWidth={1.75} />
                      </span>
                      {!collapsed && <span>{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div className="sidebar-bottom">
          {!collapsed && user && (
            <button
              type="button"
              className="sidebar-user-card"
              onClick={() => {
                navigate('/settings');
                onMobileClose();
              }}
              style={{ textAlign: 'left', width: '100%' }}
            >
              <div className="user-avatar" style={{ width: 26, height: 26, fontSize: 10 }}>
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt={user.name} referrerPolicy="no-referrer" />
                ) : (
                  initials
                )}
              </div>
              <div style={{ overflow: 'hidden', flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user.name}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                  {user.role?.replace('_', ' ')}
                </div>
              </div>
            </button>
          )}

          <button className="sidebar-toggle" onClick={onToggle} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen size={14} /> : <><PanelLeftClose size={14} /><span>Collapse</span></>}
          </button>
        </div>
      </nav>
    </>
  );
}
