import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function init() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await connection.query(schema);

  await connection.changeUser({ database: 'fms' });

  const [users] = await connection.query('SELECT id FROM users WHERE email = ?', ['admin@fms.local']);
  if (users.length === 0) {
    const [result] = await connection.query(
      'INSERT INTO users (email, full_name, role) VALUES (?, ?, ?)',
      ['admin@fms.local', 'System Admin', 'admin']
    );
    const adminId = result.insertId;
    const hash = await bcrypt.hash('Admin@123', 12);
    await connection.query(
      'INSERT INTO login_credentials (user_id, password_hash) VALUES (?, ?)',
      [adminId, hash]
    );
    console.log('Default admin: admin@fms.local / Admin@123');
  }

  const [demoUsers] = await connection.query('SELECT id FROM users WHERE email = ?', ['demo@fms.local']);
  if (demoUsers.length === 0) {
    const [result] = await connection.query(
      'INSERT INTO users (email, full_name, role) VALUES (?, ?, ?)',
      ['demo@fms.local', 'Demo User', 'user']
    );
    const hash = await bcrypt.hash('Demo@123', 12);
    await connection.query(
      'INSERT INTO login_credentials (user_id, password_hash) VALUES (?, ?)',
      [result.insertId, hash]
    );
    console.log('Default demo user: demo@fms.local / Demo@123');
  }

  await connection.end();
  console.log('Database fms initialized successfully.');
}

init().catch((err) => {
  console.error('Database init failed:', err.message);
  process.exit(1);
});
