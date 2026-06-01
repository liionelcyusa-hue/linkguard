import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Logo from './Logo';

export default function AppLayout({
  title,
  subtitle,
  brandSuffix,
  navItems,
  activeTab,
  onTabChange,
  extraNav,
  user,
  onLogout,
  headerExtra,
  children,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const selectTab = (id) => {
    onTabChange(id);
    setMenuOpen(false);
  };

  return (
    <section className="dashboard dash-shell">
      <button
        type="button"
        className="mobile-menu-btn"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label="Toggle menu"
      >
        <span /><span /><span />
      </button>

      <AnimatePresence>
        {menuOpen && (
          <motion.button
            type="button"
            className="sidebar-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          />
        )}
      </AnimatePresence>

      <aside className={`sidebar sidebar-icons ${menuOpen ? 'open' : ''}`}>
        <Logo to="/" size="sm" className="sidebar-logo-icon" showText={false} />
        <nav className="sidebar-icon-nav">
          {navItems.map(({ id, label, icon }) => (
            <button
              key={id}
              type="button"
              className={`sidebar-icon-btn ${activeTab === id ? 'active' : ''}`}
              onClick={() => selectTab(id)}
              title={label}
              aria-label={label}
            >
              <span className="sidebar-icon-inner">{icon}</span>
            </button>
          ))}
          {extraNav}
        </nav>
        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-icon-btn"
            onClick={onLogout}
            title="Logout"
            aria-label="Logout"
          >
            <span className="sidebar-icon-inner">⎋</span>
          </button>
          <div className="user-avatar" title={user?.fullName || user?.email}>
            {(user?.fullName || user?.email || '?')[0].toUpperCase()}
          </div>
        </div>
      </aside>

      <main className="dashboard-main dash-main">
        <header className="dash-header dash-header-v2">
          <div className="dash-header-left">
            <h1>{title}</h1>
            {subtitle && <p className="dash-subtitle">{subtitle}</p>}
          </div>
          <div className="dash-header-right">{headerExtra}</div>
        </header>
        {children}
      </main>
    </section>
  );
}
