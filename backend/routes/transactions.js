import express from 'express';
import authenticate from '../middleware/auth.js';
import { deposit, withdraw, transfer, getTransactionHistory } from '../models/transaction.js';

const router = express.Router();

// every route below this line requires a valid token
router.use(authenticate);

// turns the model's error messages into HTTP responses
function handleError(err, res) {
  if (err.message === 'ACCOUNT_NOT_FOUND') {
    return res.status(404).json({ error: 'Account not found' });
  }
  if (err.message === 'INSUFFICIENT_FUNDS') {
    return res.status(400).json({ error: 'Insufficient funds' });
  }
  if (err.message === 'DUPLICATE_TRANSACTION') {
    return res.status(409).json({
      error: 'You made the same payment a few minutes ago. Send it again?',
      code: 'DUPLICATE_TRANSACTION',
    });
  }
  console.error(err.message);
  res.status(500).json({ error: 'Something went wrong' });
}

router.post('/deposit', async (req, res) => {
  try {
    const accountId = Number(req.body.accountId);
    const amount = Number(req.body.amount);
    const key = req.body.key;

    if (!Number.isInteger(accountId) || !(amount > 0) || !key) {
      return res.status(400).json({ error: 'accountId, a positive amount and key are required' });
    }

    const balance = await deposit(req.userId, accountId, amount, key);
    res.json({ balance });
  } catch (err) {
    handleError(err, res);
  }
});

router.post('/withdraw', async (req, res) => {
  try {
    const accountId = Number(req.body.accountId);
    const amount = Number(req.body.amount);
    const key = req.body.key;
    const confirmDuplicate = req.body.confirmDuplicate === true;

    if (!Number.isInteger(accountId) || !(amount > 0) || !key) {
      return res.status(400).json({ error: 'accountId, a positive amount and key are required' });
    }

    const balance = await withdraw(req.userId, accountId, amount, key, confirmDuplicate);
    res.json({ balance });
  } catch (err) {
    handleError(err, res);
  }
});

router.post('/transfer', async (req, res) => {
  try {
    const fromId = Number(req.body.fromId);
    const toId = Number(req.body.toId);
    const amount = Number(req.body.amount);
    const key = req.body.key;
    const confirmDuplicate = req.body.confirmDuplicate === true;

    if (!Number.isInteger(fromId) || !Number.isInteger(toId) || !(amount > 0) || !key) {
      return res.status(400).json({ error: 'fromId, toId, a positive amount and key are required' });
    }
    if (fromId === toId) {
      return res.status(400).json({ error: 'Cannot transfer to the same account' });
    }

    const balance = await transfer(req.userId, fromId, toId, amount, key, confirmDuplicate);
    res.json({ balance });
  } catch (err) {
    handleError(err, res);
  }
});

// GET /api/transactions?accountId=1&page=1&limit=10
router.get('/', async (req, res) => {
  try {
    const accountId = Number(req.query.accountId);
    if (!Number.isInteger(accountId)) {
      return res.status(400).json({ error: 'accountId query parameter is required' });
    }

    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
    const offset = (page - 1) * limit;

    const transactions = await getTransactionHistory(req.userId, accountId, limit, offset);
    res.json({ page, limit, transactions });
  } catch (err) {
    handleError(err, res);
  }
});

export default router;