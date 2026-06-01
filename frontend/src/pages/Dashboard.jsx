import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, CartesianGrid, Area, AreaChart,
} from 'recharts';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  formatPercent, formatTrustPercent, fraudToTrust, getScoreQuality,
  GOOD_TRUST_THRESHOLD, isGoodScore,
} from '../utils/formatScore';
import AppLayout from '../components/AppLayout';
import StatusBadge from '../components/StatusBadge';
import ScoreRing from '../components/ScoreRing';

const PIE_COLORS = ['#7C3AED', '#fbbf24', '#EC4899'];
const NAV = [
  { id: 'overview', label: 'Overview', icon: '◉' },
  { id: 'scan', label: 'Scanner', icon: '◎' },
  { id: 'history', label: 'History', icon: '◷' },
  { id: 'alerts', label: 'Alerts', icon: '⚠' },
];

const tooltipStyle = {
  background: 'rgba(17, 24, 39, 0.95)',
  border: '1px solid rgba(124, 58, 237, 0.35)',
  borderRadius: 12,
  color: '#F9FAFB',
};

export default function Dashboard() {
  const { user, logout, isAdmin } = useAuth();
  const [url, setUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [history, setHistory] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');

  const loadData = async () => {
    try {
      const [dashRes, histRes, alertRes] = await Promise.all([
        api.get('/analytics/dashboard'),
        api.get('/scans/history?limit=12'),
        api.get('/alerts'),
      ]);
      setAnalytics(dashRes.data);
      setHistory(histRes.data.scans || []);
      setAlerts(alertRes.data.alerts || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleScan = async (e) => {
    e.preventDefault();
    if (!url.trim()) return;
    setScanning(true);
    setError('');
    setResult(null);
    try {
      const { data } = await api.post('/scans/analyze', { url: url.trim() });
      setResult(data);
      setUrl('');
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.errors?.[0]?.msg || 'Scan failed');
    } finally {
      setScanning(false);
    }
  };

  const stats = analytics?.stats;
  const avgTrust = fraudToTrust(stats?.avgFraudScore ?? 0);
  const pieData = stats ? [
    { name: 'Safe', value: Number(stats.safeCount) || 0 },
    { name: 'Suspicious', value: Number(stats.suspiciousCount) || 0 },
    { name: 'Fraudulent', value: Number(stats.fraudulentCount) || 0 },
  ] : [];
  const trendData = analytics?.dailyTrend?.map((d) => ({
    ...d,
    date: d.date ? new Date(d.date).toLocaleDateString('en', { weekday: 'short' }) : '',
  })) || [];
  const recentScans = analytics?.recentScans || history.slice(0, 6);

  const showOverview = activeTab === 'overview' || activeTab === 'scan';
  const showHistory = activeTab === 'overview' || activeTab === 'history';
  const showAlerts = activeTab === 'overview' || activeTab === 'alerts';

  return (
    <AppLayout
      title="Fraud Analytics"
      subtitle="Real-time URL threat monitoring & trust scoring"
      activeTab={activeTab}
      onTabChange={setActiveTab}
      navItems={NAV}
      user={user}
      onLogout={logout}
      extraNav={
        isAdmin ? (
          <Link to="/admin" className="sidebar-icon-btn" title="Admin">
            <span className="sidebar-icon-inner">⚙</span>
          </Link>
        ) : null
      }
      headerExtra={
        analytics?.unreadAlerts > 0 ? (
          <span className="notif-badge">{analytics.unreadAlerts} alerts</span>
        ) : null
      }
    >
      {/* Metric cards */}
      <section className="metric-row">
        <article className="metric-card metric-pink">
          <button type="button" className="metric-action" aria-label="Scans">↗</button>
          <span className="metric-label">Total Scans</span>
          <span className="metric-value">{stats?.totalScans ?? 0}</span>
          <span className="metric-trend trend-up">↑ Active monitoring</span>
        </article>
        <article className="metric-card metric-purple">
          <button type="button" className="metric-action" aria-label="Threats">↗</button>
          <span className="metric-label">Threats Blocked</span>
          <span className="metric-value">{stats?.fraudulentCount ?? 0}</span>
          <span className="metric-trend">{stats?.suspiciousCount ?? 0} suspicious</span>
        </article>
        <article className="metric-card metric-sand">
          <button type="button" className="metric-action" aria-label="Trust">↗</button>
          <span className="metric-label">Avg Trust Score</span>
          <span className="metric-value">{formatPercent(avgTrust)}</span>
          <span className={`metric-trend ${avgTrust > GOOD_TRUST_THRESHOLD ? 'trend-up' : ''}`}>
            {avgTrust > GOOD_TRUST_THRESHOLD ? '↑ Good standing' : 'Below 50% threshold'}
          </span>
        </article>
      </section>

      {/* Main grid */}
      <section className="dash-grid">
        {showOverview && (
          <>
            <article className="glass-card chart-hero">
              <header className="glass-card-head">
                <h2>Scan Activity</h2>
                <span className="glass-pill">Last 7 days</span>
              </header>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="gScans" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7C3AED" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="#7C3AED" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gThreats" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#EC4899" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#EC4899" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="scans" stroke="#7C3AED" strokeWidth={3} fill="url(#gScans)" />
                  <Area type="monotone" dataKey="threats" stroke="#EC4899" strokeWidth={3} fill="url(#gThreats)" />
                </AreaChart>
              </ResponsiveContainer>
            </article>

            <article className="glass-card recent-panel">
              <header className="glass-card-head">
                <h2>Recent Scans</h2>
              </header>
              <ul className="recent-list">
                {recentScans.map((s, i) => (
                  <li key={s.scanId || i} className="recent-item">
                    <span className={`recent-dot status-${s.status}`} />
                    <div className="recent-info">
                      <strong>{s.domain?.slice(0, 22) || 'Unknown'}</strong>
                      <span>{formatTrustPercent(s.fraudScore)} trust</span>
                    </div>
                    <StatusBadge status={s.status} />
                    <button type="button" className="recent-arrow" aria-label="View">→</button>
                  </li>
                ))}
                {!recentScans.length && <li className="empty">No scans yet</li>}
              </ul>
            </article>

            <article className="glass-card scanner-panel">
              <header className="glass-card-head">
                <h2>URL Scanner</h2>
                <span className="glass-pill">Instant analysis</span>
              </header>
              <form onSubmit={handleScan} className="scan-form">
                <div className="scan-input-wrap">
                  <span className="scan-icon">🔗</span>
                  <input
                    type="text"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="Paste URL to analyze…"
                    disabled={scanning}
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-scan" disabled={scanning || !url.trim()}>
                  {scanning ? <><span className="btn-spinner" /> Analyzing…</> : 'Analyze'}
                </button>
              </form>
              {error && <p className="alert alert-error">{error}</p>}
              <AnimatePresence>
                {result && (
                  <motion.div
                    className={`scan-result result-${result.status}`}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    <div className="result-header">
                      <div className="result-meta">
                        <h3>{result.domain}</h3>
                        <p className="result-url">{result.url}</p>
                      </div>
                      <ScoreRing score={result.fraudScore} size={120} />
                      <StatusBadge status={result.status} />
                    </div>
                    <p className={`score-banner score-banner-${getScoreQuality(result.fraudScore).level}`}>
                      Trust: <strong>{formatTrustPercent(result.fraudScore)}</strong>
                      {' · '}{getScoreQuality(result.fraudScore).label}
                      {isGoodScore(result.fraudScore) && ' ✓'}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </article>
          </>
        )}

        {showHistory && (
          <article className="glass-card history-panel">
            <header className="glass-card-head">
              <h2>Scan History</h2>
            </header>
            <div className="table-wrap table-v2">
              <table>
                <thead>
                  <tr>
                    <th>Domain</th>
                    <th>Index</th>
                    <th>Trust</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.scanId}>
                      <td>
                        <span className="table-domain">
                          <span className="table-dot" />
                          {h.domain}
                        </span>
                      </td>
                      <td className="muted-cell">{formatPercent(h.fraudScore)} risk</td>
                      <td>
                        <span className={`score-pill ${fraudToTrust(h.fraudScore) > GOOD_TRUST_THRESHOLD ? 'score-pill-good' : 'score-pill-poor'}`}>
                          {formatTrustPercent(h.fraudScore)}
                        </span>
                      </td>
                      <td><StatusBadge status={h.status} /></td>
                    </tr>
                  ))}
                  {!history.length && (
                    <tr><td colSpan={4} className="empty">No history yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>
        )}

        {showOverview && (
          <article className="glass-card donut-panel">
            <header className="glass-card-head">
              <h2>Threat Split</h2>
            </header>
            <div className="donut-wrap">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={4}
                  >
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i]} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="donut-legend">
                {pieData.map((p, i) => (
                  <li key={p.name}>
                    <span className="legend-dot" style={{ background: PIE_COLORS[i] }} />
                    {p.name} <strong>{p.value}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        )}

        {showAlerts && activeTab === 'alerts' && (
          <article className="glass-card alerts-panel full-span">
            <header className="glass-card-head"><h2>Alerts</h2></header>
            <ul className="alerts-list alerts-v2">
              {alerts.map((a) => (
                <li key={a.id} className={a.isRead ? '' : 'unread'}>
                  <span className={`severity severity-${a.severity}`}>{a.severity}</span>
                  <strong>{a.title}</strong>
                  <p>{a.message}</p>
                  <time>{new Date(a.createdAt).toLocaleString()}</time>
                </li>
              ))}
              {!alerts.length && <p className="empty">No alerts</p>}
            </ul>
          </article>
        )}
      </section>
    </AppLayout>
  );
}
