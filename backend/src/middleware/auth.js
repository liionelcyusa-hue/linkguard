import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';

export function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret');
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

export async function logActivity(userId, type, description, metadata = {}, ip = null) {
  await query(
    'INSERT INTO user_activity_logs (user_id, activity_type, description, metadata, ip_address) VALUES (?, ?, ?, ?, ?)',
    [userId, type, description, JSON.stringify(metadata), ip]
  );
}

export async function logApi(userId, method, endpoint, statusCode, ip, userAgent, responseTime) {
  await query(
    'INSERT INTO api_logs (user_id, method, endpoint, status_code, ip_address, user_agent, response_time_ms) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [userId, method, endpoint, statusCode, ip, userAgent?.slice(0, 500), responseTime]
  );
}
