import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Package,
  Factory,
  ReceiptText,
  FileText,
  ClipboardCheck,
  LayoutDashboard,
  ArrowRight,
} from 'lucide-react';
import { searchService } from '../../services/api';

const TYPE_META = {
  material: { badge: 'badge-primary', label: 'Material', route: (id) => `/materials/${id}`, icon: Package },
  vendor: { badge: 'badge-success', label: 'Vendor', route: (id) => `/vendors/${id}`, icon: Factory },
  purchase_order: { badge: 'badge-warning', label: 'PO', route: (id) => `/purchase-orders/${id}`, icon: ReceiptText },
  cnote: { badge: 'badge-info', label: 'C-Note', route: () => '/cnotes', icon: FileText },
  siv: { badge: 'badge-purple', label: 'SIV', route: () => '/sivs', icon: ClipboardCheck },
};

const QUICK_LINKS = [
  { icon: LayoutDashboard, label: 'Dashboard Overview', path: '/' },
  { icon: Package, label: 'Materials Catalog', path: '/materials' },
  { icon: FileText, label: 'Consignment Notes (C-Notes)', path: '/cnotes' },
  { icon: ClipboardCheck, label: 'Store Issue Vouchers (SIV)', path: '/sivs' },
  { icon: ReceiptText, label: 'Purchase Orders', path: '/purchase-orders' },
];

export default function SearchModal({ onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!query || query.length < 2) {
      setResults([]);
      setActiveIdx(0);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await searchService.search(query);
        setResults(data.results || []);
        setActiveIdx(0);
      } catch {}
      setLoading(false);
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const list = query.length >= 2 ? results : QUICK_LINKS;

  const handleSelect = (item) => {
    if (query.length >= 2) {
      const meta = TYPE_META[item.type];
      if (meta) navigate(meta.route(item.id));
    } else {
      navigate(item.path);
    }
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, Math.max(0, list.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && list[activeIdx]) {
      e.preventDefault();
      handleSelect(list[activeIdx]);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div className="search-modal">
      <div className="search-backdrop" onClick={onClose} />
      <div className="search-box" role="dialog" aria-label="Global search">
        <div className="search-input-wrapper">
          <Search size={18} style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            className="search-input"
            placeholder="Search materials, SKUs, vendors, POs, C-Notes, SIVs…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            id="global-search-input"
          />
          {loading && <div className="spinner" style={{ color: 'var(--primary)' }} />}
          <kbd style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--text-muted)', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 5, padding: '2px 6px' }}>
            ESC
          </kbd>
        </div>

        <div className="search-results">
          {query.length >= 2 && results.length === 0 && !loading && (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              No results matching &ldquo;<strong>{query}</strong>&rdquo;
            </div>
          )}

          {query.length < 2 && (
            <>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: '6px 12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Quick Navigation
              </div>
              {QUICK_LINKS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.path}
                    className={`search-result-item${activeIdx === idx ? ' selected' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => handleSelect(item)}
                  >
                    <Icon size={16} style={{ color: 'var(--primary-light)' }} />
                    <span className="search-result-info search-result-title">{item.label}</span>
                    <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} />
                  </div>
                );
              })}
            </>
          )}

          {query.length >= 2 &&
            results.map((r, idx) => {
              const meta = TYPE_META[r.type] || TYPE_META.material;
              const Icon = meta.icon;
              return (
                <div
                  key={`${r.type}-${r.id}`}
                  className={`search-result-item${activeIdx === idx ? ' selected' : ''}`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => handleSelect(r)}
                >
                  <Icon size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <div className="search-result-info">
                    <div className="search-result-title">{r.title}</div>
                    <div className="search-result-sub">{r.subtitle}</div>
                  </div>
                  <span className={`badge ${meta.badge}`}>{meta.label}</span>
                  {r.status && <span className="badge badge-neutral">{r.status.replace('_', ' ')}</span>}
                </div>
              );
            })}
        </div>

        <div style={{ padding: '9px 16px', borderTop: '1px solid var(--border)', display: 'flex', gap: 16, fontSize: 11, color: 'var(--text-muted)' }}>
          <span>↑↓ Navigate</span>
          <span>↵ Open</span>
          <span>ESC Close</span>
        </div>
      </div>
    </div>
  );
}
