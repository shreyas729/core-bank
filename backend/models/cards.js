import crypto from 'crypto';
import pool from '../config/db.js';
import { encrypt } from '../utils/cardCrypto.js';

// 16 digits starting with 4, with a valid Luhn check digit
function generateCardNumber() {
  let digits = '4';
  while (digits.length < 15) digits += crypto.randomInt(0, 10);

  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let d = Number(digits[14 - i]);
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return digits + checkDigit;
}

// expiry 3 years from now, as MM/YYYY
function generateExpiry() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${month}/${now.getFullYear() + 3}`;
}

export async function createCard(userId, accountId) {
  // the account must belong to this user
  const account = await pool.query(
    'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
    [accountId, userId]
  );
  if (account.rowCount === 0) throw new Error('ACCOUNT_NOT_FOUND');

  const number = generateCardNumber();
  const { encrypted, iv, authTag } = encrypt(number);
  const last4 = number.slice(-4);
  const expiry = generateExpiry();

  const result = await pool.query(
    `INSERT INTO cards (account_id, encrypted_number, iv, auth_tag, last4, expiry)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, account_id, last4, expiry, created_at`,
    [accountId, encrypted, iv, authTag, last4, expiry]
  );
  return result.rows[0];
}

export async function getCardsByAccount(userId, accountId) {
  const result = await pool.query(
    `SELECT c.id, c.account_id, c.last4, c.expiry, c.created_at
     FROM cards c
     JOIN accounts a ON a.id = c.account_id
     WHERE c.account_id = $1 AND a.user_id = $2
     ORDER BY c.id`,
    [accountId, userId]
  );
  return result.rows;
}

export async function getCardById(userId, cardId) {
  const result = await pool.query(
    `SELECT c.id, c.account_id, c.last4, c.expiry, c.created_at
     FROM cards c
     JOIN accounts a ON a.id = c.account_id
     WHERE c.id = $1 AND a.user_id = $2`,
    [cardId, userId]
  );
  return result.rows[0];
}

export async function getCardSecret(userId, cardId) {
  const result = await pool.query(
    `SELECT c.encrypted_number, c.iv, c.auth_tag, c.expiry
     FROM cards c
     JOIN accounts a ON a.id = c.account_id
     WHERE c.id = $1 AND a.user_id = $2`,
    [cardId, userId]
  );
  return result.rows[0];
}