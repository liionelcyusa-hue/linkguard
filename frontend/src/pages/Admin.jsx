import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppLayout from '../components/AppLayout';

const NAV = [
  { id: 'overview', label: 'Overview', icon: '◈' },
  { id: 'users', label: 'Users', icon: '◎' },
  { id: 'reports', label: 'Reports', icon: '◷' },
  { id: 'api-logs', label: 'API Logs', icon: '◉' },
  { id: 'activity', label: 'Activity', icon: '⬡' },
];

export default function Admin() {
  const { user, logout } = useAuth();
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [apiLogs, setApiLogs] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [reportTitle, setReportTitle] = useState('');
  const [tab, setTab] = useState('overview');

  const load = async () => {
    const [ov, u, r, apiRes, act] = await Promise.all([
      api.get('/admin/overview'),
      api.get('/admin/users'),
      api.get('/admin/reports'),
      api.get('/admin/logs/api'),
      api.get('/admin/logs/activity'),
    ]);
    setOverview(ov.data);
    setUsers(u.data.users);
    setReports(r.data.reports);
    setApiLogs(apiRes.data.logs);
    setActivityLogs(act.data.logs);
  };

  useEffect(() => { load(); }, []);

  const createReport = async (e) => {
    e.preventDefault();
    await api.post('/admin/reports', { title: reportTitle || `Report ${new Date().toLocaleDateString()}` });
    setReportTitle('');
    load();
  };

  return (
    <AppLayout
      title="Admin Panel"
      subtitle="System overview, users, and audit logs"
      activeTab={tab}
      onTabChange={setTab}
      navItems={NAV}
      user={user}
      onLogout={logout}
      extraNav={
        <Link to="/dashboard" className="sidebar-icon-btn" title="Dashboard">
          <span className="sidebar-icon-inner">⌂</span>
        </Link>
      }
    >
      {tab === 'overview' && overview && (
        <section className="metric-row">
          <article className="metric-card metric-purple"><span className="metric-label">Users</span><span className="metric-value">{overview.userStats?.totalUsers}</span></article>
          <article className="metric-card metric-pink"><span className="metric-label">Total Scans</span><span className="metric-value">{overview.scanStats?.totalScans}</span></article>
          <article className="metric-card metric-sand"><span className="metric-label">Fraudulent</span><span className="metric-value">{overview.scanStats?.fraudulent}</span></article>
          <article className="metric-card metric-purple"><span className="metric-label">Alerts</span><span className="metric-value">{overview.alertStats?.totalAlerts}</span></article>
        </section>
      )}

      {tab === 'users' && (
        <section className="glass-card">
          <header className="card-head"><h2>Users</h2></header>
          <section className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last Login</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td data-label="Name">{u.fullName}</td>
                    <td data-label="Email">{u.email}</td>
                    <td data-label="Role"><span className="role-pill">{u.role}</span></td>
                    <td data-label="Last Login">{u.lastLogin ? new Date(u.lastLogin).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </section>
      )}

      {tab === 'reports' && (
        <section className="glass-card">
          <header className="card-head"><h2>Admin Reports</h2></header>
          <form onSubmit={createReport} className="inline-form">
            <input value={reportTitle} onChange={(e) => setReportTitle(e.target.value)} placeholder="Report title" />
            <button type="submit" className="btn btn-primary">Generate Report</button>
          </form>
          <ul className="reports-list">
            {reports.map((r) => (
              <li key={r.id}><strong>{r.title}</strong> — {r.reportType} · {new Date(r.createdAt).toLocaleString()}</li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'api-logs' && (
        <section className="glass-card">
          <header className="card-head"><h2>API Logs</h2></header>
          <section className="table-wrap">
            <table>
              <thead><tr><th>Method</th><th>Endpoint</th><th>Status</th><th>Time</th><th>User</th></tr></thead>
              <tbody>
                {apiLogs.map((l) => (
                  <tr key={l.id}>
                    <td data-label="Method"><code>{l.method}</code></td>
                    <td data-label="Endpoint">{l.endpoint}</td>
                    <td data-label="Status">{l.statusCode}</td>
                    <td data-label="Time">{l.responseTime}ms</td>
                    <td data-label="User">{l.email || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </section>
      )}

      {tab === 'activity' && (
        <section className="glass-card">
          <header className="card-head"><h2>Activity Logs</h2></header>
          <ul className="activity-list">
            {activityLogs.map((l) => (
              <li key={l.id}>
                <strong>{l.activityType}</strong> — {l.description}
                <time>{new Date(l.createdAt).toLocaleString()}</time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AppLayout>
  );
}
