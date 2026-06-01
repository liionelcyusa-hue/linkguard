import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { query } from '../config/db.js';
import { authenticate, logActivity } from '../middleware/auth.js';
import { analyzeUrl } from '../services/urlAnalyzer.js';

const router = Router();

router.post(
  '/analyze',
  authenticate,
  [body('url').trim().notEmpty().custom((v) => {
    try {
      const u = v.startsWith('http') ? v : `https://${v}`;
      new URL(u);
      return true;
    } catch {
      throw new Error('Valid URL required');
    }
  })],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { url } = req.body;
    const userId = req.user.id;

    try {
      const analysis = await analyzeUrl(url);

      const urlResult = await query(
        'INSERT INTO submitted_urls (user_id, url, normalized_url, domain) VALUES (?, ?, ?, ?)',
        [userId, url, analysis.normalized, analysis.domain]
      );
      const urlId = urlResult.insertId;

      const scanResult = await query(
        `INSERT INTO scan_results (url_id, user_id, status, fraud_score, report_json, scan_duration_ms)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [urlId, userId, analysis.status, analysis.fraudScore, JSON.stringify(analysis.report), analysis.durationMs]
      );
      const scanId = scanResult.insertId;

      await query(
        `INSERT INTO fraud_scores (scan_id, heuristic_score, ml_score, reputation_score, ssl_score, keyword_score, pattern_score, blacklist_score, combined_score)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          scanId,
          analysis.scoreBreakdown.heuristic,
          analysis.scoreBreakdown.ml,
          analysis.scoreBreakdown.reputation,
          analysis.scoreBreakdown.ssl,
          analysis.scoreBreakdown.keywords,
          analysis.scoreBreakdown.pattern,
          analysis.scoreBreakdown.blacklist,
          analysis.fraudScore,
        ]
      );

      await query(
        'INSERT INTO url_status_history (url_id, previous_status, new_status, fraud_score, changed_by, reason) VALUES (?, NULL, ?, ?, ?, ?)',
        [urlId, analysis.status, analysis.fraudScore, userId, 'Initial scan']
      );

      if (analysis.status !== 'safe') {
        const severity = analysis.status === 'fraudulent' ? 'critical' : 'high';
        const alertType = analysis.status === 'fraudulent' ? 'fraud_detected' : 'suspicious_url';
        await query(
          'INSERT INTO alerts (user_id, scan_id, alert_type, title, message, severity) VALUES (?, ?, ?, ?, ?, ?)',
          [
            userId,
            scanId,
            alertType,
            `${analysis.status.toUpperCase()} URL Detected`,
            `Scan of ${analysis.domain} returned fraud score ${analysis.fraudScore}`,
            severity,
          ]
        );
      }

      await logActivity(userId, 'url_scan', `Scanned URL: ${analysis.domain}`, { status: analysis.status, score: analysis.fraudScore }, req.ip);

      res.json({
        scanId,
        urlId,
        url: analysis.normalized,
        domain: analysis.domain,
        status: analysis.status,
        fraudScore: analysis.fraudScore,
        report: analysis.report,
        durationMs: analysis.durationMs,
      });
    } catch (err) {
      console.error('Scan error:', err);
      res.status(500).json({ error: 'Failed to analyze URL', details: err.message });
    }
  }
);

router.get('/history', authenticate, async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
  const offset = parseInt(req.query.offset, 10) || 0;

  const scans = await query(
    `SELECT sr.id AS scanId, su.url, su.domain, sr.status, sr.fraud_score AS fraudScore,
            sr.scan_duration_ms AS durationMs, sr.created_at AS scannedAt
     FROM scan_results sr
     JOIN submitted_urls su ON sr.url_id = su.id
     WHERE sr.user_id = ?
     ORDER BY sr.created_at DESC
     LIMIT ? OFFSET ?`,
    [req.user.id, limit, offset]
  );

  const [{ total }] = await query(
    'SELECT COUNT(*) AS total FROM scan_results WHERE user_id = ?',
    [req.user.id]
  );

  res.json({ scans, total, limit, offset });
});

router.get('/:scanId', authenticate, async (req, res) => {
  const scans = await query(
    `SELECT sr.id AS scanId, su.url, su.domain, sr.status, sr.fraud_score AS fraudScore,
            sr.report_json AS report, sr.scan_duration_ms AS durationMs, sr.created_at AS scannedAt,
            fs.heuristic_score, fs.ml_score, fs.reputation_score, fs.ssl_score,
            fs.keyword_score, fs.pattern_score, fs.blacklist_score
     FROM scan_results sr
     JOIN submitted_urls su ON sr.url_id = su.id
     LEFT JOIN fraud_scores fs ON fs.scan_id = sr.id
     WHERE sr.id = ? AND sr.user_id = ?`,
    [req.params.scanId, req.user.id]
  );

  if (!scans.length) return res.status(404).json({ error: 'Scan not found' });

  const scan = scans[0];
  if (typeof scan.report === 'string') scan.report = JSON.parse(scan.report);
  res.json({ scan });
});

export default router;
