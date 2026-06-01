import { Router } from 'express';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/dashboard', authenticate, async (req, res) => {
  const userId = req.user.id;
  const isAdmin = req.user.role === 'admin';

  const whereClause = isAdmin ? 'WHERE 1=1' : 'WHERE user_id = ?';
  const params = isAdmin ? [] : [userId];

  const [stats] = await query(
    `SELECT
      COUNT(*) AS totalScans,
      SUM(CASE WHEN status = 'safe' THEN 1 ELSE 0 END) AS safeCount,
      SUM(CASE WHEN status = 'suspicious' THEN 1 ELSE 0 END) AS suspiciousCount,
      SUM(CASE WHEN status = 'fraudulent' THEN 1 ELSE 0 END) AS fraudulentCount,
      ROUND(AVG(fraud_score), 2) AS avgFraudScore
     FROM scan_results ${whereClause}`,
    params
  );

  const recentScans = await query(
    `SELECT sr.status, sr.fraud_score AS fraudScore, su.domain, sr.created_at AS date
     FROM scan_results sr JOIN submitted_urls su ON sr.url_id = su.id
     ${isAdmin ? 'WHERE 1=1' : 'WHERE sr.user_id = ?'}
     ORDER BY sr.created_at DESC LIMIT 10`,
    isAdmin ? [] : [userId]
  );

  const dailyTrend = await query(
    `SELECT DATE(created_at) AS date,
            COUNT(*) AS scans,
            SUM(CASE WHEN status = 'fraudulent' THEN 1 ELSE 0 END) AS threats
     FROM scan_results ${whereClause}
     AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
     GROUP BY DATE(created_at) ORDER BY date`,
    params
  );

  const unreadAlerts = await query(
    'SELECT COUNT(*) AS count FROM alerts WHERE user_id = ? AND is_read = FALSE',
    [userId]
  );

  res.json({
    stats: stats || { totalScans: 0, safeCount: 0, suspiciousCount: 0, fraudulentCount: 0, avgFraudScore: 0 },
    recentScans,
    dailyTrend,
    unreadAlerts: unreadAlerts[0]?.count || 0,
  });
});

export default router;
