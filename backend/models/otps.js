import crypto from 'crypto';
import bcrypt from 'bcrypt';
import pool from '../config/db.js';

export async function createOtp(userId, purpose) {
  // retire any older unused codes for the same purpose
  await pool.query(
    'UPDATE otps SET used = TRUE WHERE user_id = $1 AND purpose = $2 AND used = FALSE',
    [userId, purpose]
  );

  const code = String(crypto.randomInt(100000, 1000000)); // 6 digits
  const codeHash = await bcrypt.hash(code, 10);

  await pool.query(
    `INSERT INTO otps (user_id, code_hash, purpose, expires_at)
     VALUES ($1, $2, $3, NOW() + INTERVAL '5 minutes')`,
    [userId, codeHash, purpose]
  );

  return code;
}

export async function verifyOtp(userId, purpose, code) {
  // newest code for this user and purpose that is unused and not expired
  const result = await pool.query(
    `SELECT id, code_hash FROM otps
     WHERE user_id = $1 AND purpose = $2 AND used = FALSE AND expires_at > NOW()
     ORDER BY id DESC
     LIMIT 1`,
    [userId, purpose]
  );

  const otp = result.rows[0];
  if (!otp) return false;

  const match = await bcrypt.compare(code, otp.code_hash);
  if (!match) return false;

  // mark it used; the "used = FALSE" check means only one request can win
  const marked = await pool.query(
    'UPDATE otps SET used = TRUE WHERE id = $1 AND used = FALSE',
    [otp.id]
  );
  return marked.rowCount === 1;
}