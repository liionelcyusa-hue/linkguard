import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { query } from '../config/db.js';
import { authenticate, requireAdmin, logActivity } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireAdmin);

router.get('/users', async (req, res) => {
  const users = await query(
    `SELECT u.id, u.email, u.full_name AS fullName, u.role, u.is_active AS isActive, u.created_at AS createdAt,
            lc.last_login AS lastLogin
     FROM users u LEFT JOIN login_credentials lc ON u.id = lc.user_id ORDER BY u.created_at DESC`
  );
  res.json({ users });
});

router.get('/reports', async (req, res) => {
  const reports = await query(
    `SELECT ar.id, ar.title, ar.report_type AS reportType, ar.content, ar.created_at AS createdAt,
            u.full_name AS adminName
     FROM admin_reports ar JOIN users u ON ar.admin_id = u.id
     ORDER BY ar.created_at DESC LIMIT 20`
  );
  reports.forEach((r) => {
    if (typeof r.content === 'string') r.content = JSON.parse(r.content);
  });
  res.json({ reports });
});

router.post(
  '/reports',
  [body('title').trim().notEmpty(), body('reportType').optional().isIn(['daily', 'weekly', 'incident', 'summary'])],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { title, reportType = 'summary', content } = req.body;

    const [stats] = await query(
      `SELECT COUNT(*) AS totalScans,
              SUM(CASE WHEN status = 'fraudulent' THEN 1 ELSE 0 END) AS fraudulent,
              SUM(CASE WHEN status = 'suspicious' THEN 1 ELSE 0 END) AS suspicious
       FROM scan_results`
    );
    const [users] = await query('SELECT COUNT(*) AS total FROM users');
    const reportContent = content || { stats, users: users.total, generatedAt: new Date().toISOString() };

    const result = await query(
      'INSERT INTO admin_reports (admin_id, title, report_type, content) VALUES (?, ?, ?, ?)',
      [req.user.id, title, reportType, JSON.stringify(reportContent)]
    );

    await logActivity(req.user.id, 'admin_report', `Created report: ${title}`, {}, req.ip);
    res.status(201).json({ id: result.insertId, message: 'Report created' });
  }
);

router.get('/logs/api', async (req, res) => {
  const logs = await query(
    `SELECT al.id, al.method, al.endpoint, al.status_code AS statusCode, al.ip_address AS ip,
            al.response_time_ms AS responseTime, al.created_at AS createdAt, u.email
     FROM api_logs al LEFT JOIN users u ON al.user_id = u.id
     ORDER BY al.created_at DESC LIMIT 100`
  );
  res.json({ logs });
});

router.get('/logs/activity', async (req, res) => {
  const logs = await query(
    `SELECT ual.id, ual.activity_type AS activityType, ual.description, ual.ip_address AS ip,
            ual.created_at AS createdAt, u.email
     FROM user_activity_logs ual LEFT JOIN users u ON ual.user_id = u.id
     ORDER BY ual.created_at DESC LIMIT 100`
  );
  res.json({ logs });
});

router.get('/overview', async (req, res) => {
  const [scanStats] = await query(
    `SELECT COUNT(*) AS totalScans,
            SUM(CASE WHEN status = 'safe' THEN 1 ELSE 0 END) AS safe,
            SUM(CASE WHEN status = 'suspicious' THEN 1 ELSE 0 END) AS suspicious,
            SUM(CASE WHEN status = 'fraudulent' THEN 1 ELSE 0 END) AS fraudulent
     FROM scan_results`
  );
  const [userStats] = await query('SELECT COUNT(*) AS totalUsers FROM users');
  const [alertStats] = await query('SELECT COUNT(*) AS totalAlerts FROM alerts');
  res.json({ scanStats, userStats, alertStats });
});

export default router;
