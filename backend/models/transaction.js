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
// Has this account recently sent the same amount to the same destination?
async function isRecentDuplicate(client, { fromId, toId = null, merchant = null, type, amount }) {
  const result = await client.query(
    `SELECT 1 FROM transactions
     WHERE from_account_id = $1
       AND type = $2
       AND amount = $3
       AND to_account_id IS NOT DISTINCT FROM $4::int
       AND merchant IS NOT DISTINCT FROM $5::varchar
       AND created_at > NOW() - INTERVAL '5 minutes'
     LIMIT 1`,
    [fromId, type, amount, toId, merchant]
  );
  return result.rowCount > 0;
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

export async function withdraw(userId, accountId, amount, key, confirmDuplicate = false) {
  return runInTransaction(async (client) => {
    const locked = await client.query(
      'SELECT id FROM accounts WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [accountId, userId]
    );
    if (locked.rowCount === 0) throw new Error('ACCOUNT_NOT_FOUND');

    const previous = await findPrevious(client, userId, key);
    if (previous) return previous.result_balance;
    
    if (!confirmDuplicate && await isRecentDuplicate(client, { fromId: accountId, type: 'withdraw', amount })) {
      throw new Error('DUPLICATE_TRANSACTION');
    }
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

export async function transfer(userId, fromId, toId, amount, key, confirmDuplicate = false) {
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

    if (!confirmDuplicate && await isRecentDuplicate(client, { fromId, toId, type: 'transfer', amount })) {
      throw new Error('DUPLICATE_TRANSACTION');
    }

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
    `SELECT id, type, amount, from_account_id, to_account_id, card_id, merchant, created_at
     FROM transactions
     WHERE from_account_id = $1 OR to_account_id = $1
     ORDER BY created_at DESC, id DESC
     LIMIT $2 OFFSET $3`,
    [accountId, limit, offset]
  );
  return result.rows;
}

export async function payWithCard(userId, cardId, amount, merchant, key, confirmDuplicate = false) {
  return runInTransaction(async (client) => {
    // find the card, and make sure its account belongs to this user
    const card = await client.query(
      `SELECT c.account_id
       FROM cards c
       JOIN accounts a ON a.id = c.account_id
       WHERE c.id = $1 AND a.user_id = $2`,
      [cardId, userId]
    );
    if (card.rowCount === 0) throw new Error('CARD_NOT_FOUND');
    const accountId = card.rows[0].account_id;

    // lock that account row
    await client.query('SELECT id FROM accounts WHERE id = $1 FOR UPDATE', [accountId]);

    const previous = await findPrevious(client, userId, key);
    if (previous) return previous.result_balance;

    if (!confirmDuplicate && await isRecentDuplicate(client, { fromId: accountId, merchant, type: 'card_payment', amount })) {
      throw new Error('DUPLICATE_TRANSACTION');
    }

    const updated = await client.query(
      'UPDATE accounts SET balance = balance - $1 WHERE id = $2 AND balance >= $1 RETURNING balance',
      [amount, accountId]
    );
    if (updated.rowCount === 0) throw new Error('INSUFFICIENT_FUNDS');
    const newBalance = updated.rows[0].balance;

    await client.query(
      `INSERT INTO transactions
         (user_id, from_account_id, card_id, merchant, amount, type, idempotency_key, result_balance)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [userId, accountId, cardId, merchant, amount, 'card_payment', key, newBalance]
    );

    return newBalance;
  });
}