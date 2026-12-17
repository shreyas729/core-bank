import pool from '../config/db.js';

async function runInTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Looks for an earlier transaction made with the same key
async function findPrevious(client, userId, key) {
  const result = await client.query(
    'SELECT result_balance FROM transactions WHERE user_id = $1 AND idempotency_key = $2',
    [userId, key]
  );
  return result.rows[0];
}

export async function deposit(userId, accountId, amount, key) {
  return runInTransaction(async (client) => {
    const locked = await client.query(
      'SELECT id FROM accounts WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [accountId, userId]
    );
    if (locked.rowCount === 0) throw new Error('ACCOUNT_NOT_FOUND');

    const previous = await findPrevious(client, userId, key);
    if (previous) return previous.result_balance;

    const updated = await client.query(
      'UPDATE accounts SET balance = balance + $1 WHERE id = $2 RETURNING balance',
      [amount, accountId]
    );
    const newBalance = updated.rows[0].balance;

    await client.query(
      'INSERT INTO transactions (user_id, to_account_id, amount, type, idempotency_key, result_balance) VALUES ($1, $2, $3, $4, $5, $6)',
      [userId, accountId, amount, 'deposit', key, newBalance]
    );

    return newBalance;
  });
}

export async function withdraw(userId, accountId, amount, key) {
  return runInTransaction(async (client) => {
    const locked = await client.query(
      'SELECT id FROM accounts WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [accountId, userId]
    );
    if (locked.rowCount === 0) throw new Error('ACCOUNT_NOT_FOUND');

    const previous = await findPrevious(client, userId, key);
    if (previous) return previous.result_balance;

    const updated = await client.query(
      'UPDATE accounts SET balance = balance - $1 WHERE id = $2 AND balance >= $1 RETURNING balance',
      [amount, accountId]
    );
    if (updated.rowCount === 0) throw new Error('INSUFFICIENT_FUNDS');
    const newBalance = updated.rows[0].balance;

    await client.query(
      'INSERT INTO transactions (user_id, from_account_id, amount, type, idempotency_key, result_balance) VALUES ($1, $2, $3, $4, $5, $6)',
      [userId, accountId, amount, 'withdraw', key, newBalance]
    );

    return newBalance;
  });
}

export async function transfer(userId, fromId, toId, amount, key) {
  return runInTransaction(async (client) => {
    const locked = await client.query(
      'SELECT id, user_id FROM accounts WHERE id IN ($1, $2) ORDER BY id FOR UPDATE',
      [fromId, toId]
    );
    if (locked.rowCount !== 2) throw new Error('ACCOUNT_NOT_FOUND');

    const fromAccount = locked.rows.find((row) => row.id === fromId);
    if (fromAccount.user_id !== userId) throw new Error('ACCOUNT_NOT_FOUND');

    const previous = await findPrevious(client, userId, key);
    if (previous) return previous.result_balance;

    const debited = await client.query(
      'UPDATE accounts SET balance = balance - $1 WHERE id = $2 AND balance >= $1 RETURNING balance',
      [amount, fromId]
    );
    if (debited.rowCount === 0) throw new Error('INSUFFICIENT_FUNDS');
    const newBalance = debited.rows[0].balance;

    await client.query(
      'UPDATE accounts SET balance = balance + $1 WHERE id = $2',
      [amount, toId]
    );

    await client.query(
      'INSERT INTO transactions (user_id, from_account_id, to_account_id, amount, type, idempotency_key, result_balance) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [userId, fromId, toId, amount, 'transfer', key, newBalance]
    );

    return newBalance;
  });
}

export async function getTransactionHistory(userId, accountId, limit, offset) {
  // the account must belong to this user
  const account = await pool.query(
    'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
    [accountId, userId]
  );
  if (account.rowCount === 0) throw new Error('ACCOUNT_NOT_FOUND');

  const result = await pool.query(
    `SELECT id, type, amount, from_account_id, to_account_id, created_at
     FROM transactions
     WHERE from_account_id = $1 OR to_account_id = $1
     ORDER BY created_at DESC, id DESC
     LIMIT $2 OFFSET $3`,
    [accountId, limit, offset]
  );
  return result.rows;
}