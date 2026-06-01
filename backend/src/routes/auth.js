import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import { query } from '../config/db.js';
import { authenticate, logActivity } from '../middleware/auth.js';

const router = Router();

router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }),
    body('fullName').trim().isLength({ min: 2 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { email, password, fullName } = req.body;
    const existing = await query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) return res.status(409).json({ error: 'Email already registered' });

    const userResult = await query(
      'INSERT INTO users (email, full_name, role) VALUES (?, ?, ?)',
      [email, fullName, 'user']
    );
    const userId = userResult.insertId;
    const hash = await bcrypt.hash(password, 12);
    await query('INSERT INTO login_credentials (user_id, password_hash) VALUES (?, ?)', [userId, hash]);

    logActivity(userId, 'register', 'User registered', { email }, req.ip).catch(() => {});

    const token = jwt.sign(
      { id: userId, email, role: 'user', name: fullName },
      process.env.JWT_SECRET || 'dev_secret',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: { id: userId, email, fullName, role: 'user' },
    });
  }
);

router.post(
  '/login',
  [body('email').isEmail().normalizeEmail(), body('password').notEmpty()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { email, password } = req.body;
    const users = await query(
      `SELECT u.id, u.email, u.full_name, u.role, u.is_active, lc.password_hash, lc.failed_attempts, lc.locked_until
       FROM users u JOIN login_credentials lc ON u.id = lc.user_id WHERE u.email = ?`,
      [email]
    );

    if (!users.length) return res.status(401).json({ error: 'Invalid email or password' });

    const user = users[0];
    if (!user.is_active) return res.status(403).json({ error: 'Account deactivated' });

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return res.status(423).json({ error: 'Account temporarily locked. Try again later.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      const attempts = (user.failed_attempts || 0) + 1;
      const lock = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
      await query(
        'UPDATE login_credentials SET failed_attempts = ?, locked_until = ? WHERE user_id = ?',
        [attempts, lock, user.id]
      );
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    await query(
      'UPDATE login_credentials SET failed_attempts = 0, locked_until = NULL, last_login = NOW() WHERE user_id = ?',
      [user.id]
    );

    logActivity(user.id, 'login', 'User logged in', {}, req.ip).catch(() => {});

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.full_name },
      process.env.JWT_SECRET || 'dev_secret',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role },
    });
  }
);

router.get('/me', authenticate, async (req, res) => {
  const users = await query(
    'SELECT id, email, full_name AS fullName, role, created_at AS createdAt FROM users WHERE id = ?',
    [req.user.id]
  );
  if (!users.length) return res.status(404).json({ error: 'User not found' });
  res.json({ user: users[0] });
});

export default router;
