import { Router } from 'express';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, async (req, res) => {
  const alerts = await query(
    `SELECT id, alert_type AS alertType, title, message, severity, is_read AS isRead, created_at AS createdAt
     FROM alerts WHERE user_id = ? OR user_id IS NULL
     ORDER BY created_at DESC LIMIT 50`,
    [req.user.id]
  );
  res.json({ alerts });
});

router.patch('/:id/read', authenticate, async (req, res) => {
  await query('UPDATE alerts SET is_read = TRUE WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ message: 'Alert marked as read' });
});

router.patch('/read-all', authenticate, async (req, res) => {
  await query('UPDATE alerts SET is_read = TRUE WHERE user_id = ?', [req.user.id]);
  res.json({ message: 'All alerts marked as read' });
});

export default router;
