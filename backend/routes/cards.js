import express from 'express';
import authenticate from '../middleware/auth.js';
import { createCard, getCardsByAccount, getCardById, getCardSecret } from '../models/cards.js';
import { verifyOtp } from '../models/otps.js';
import { decrypt } from '../utils/cardCrypto.js';

const router = express.Router();

router.use(authenticate);

router.post('/', async (req, res) => {
  try {
    const accountId = Number(req.body.accountId);
    if (!Number.isInteger(accountId)) {
      return res.status(400).json({ error: 'accountId is required' });
    }

    const card = await createCard(req.userId, accountId);
    res.status(201).json(card);
  } catch (err) {
    if (err.message === 'ACCOUNT_NOT_FOUND') {
      return res.status(404).json({ error: 'Account not found' });
    }
    console.error(err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// GET /api/cards?accountId=1
router.get('/', async (req, res) => {
  try {
    const accountId = Number(req.query.accountId);
    if (!Number.isInteger(accountId)) {
      return res.status(400).json({ error: 'accountId query parameter is required' });
    }

    const cards = await getCardsByAccount(req.userId, accountId);
    res.json(cards);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const cardId = Number(req.params.id);
    if (!Number.isInteger(cardId)) {
      return res.status(400).json({ error: 'Invalid card id' });
    }

    const card = await getCardById(req.userId, cardId);
    if (!card) return res.status(404).json({ error: 'Card not found' });

    res.json(card);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// POST /api/cards/:id/reveal   body: { "otp": "123456" }
router.post('/:id/reveal', async (req, res) => {
  try {
    const cardId = Number(req.params.id);
    const otp = String(req.body.otp || '');

    if (!Number.isInteger(cardId) || !otp) {
      return res.status(400).json({ error: 'Card id and otp are required' });
    }

    // 1. does this card exist and belong to the user?
    const card = await getCardSecret(req.userId, cardId);
    if (!card) return res.status(404).json({ error: 'Card not found' });

    // 2. is the OTP valid? (this also marks it as used)
    const valid = await verifyOtp(req.userId, 'reveal_card', otp);
    if (!valid) return res.status(403).json({ error: 'Invalid or expired OTP' });

    // 3. only now decrypt
    const number = decrypt(card.encrypted_number, card.iv, card.auth_tag);

    res.set('Cache-Control', 'no-store');
    res.json({ number, expiry: card.expiry });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
});
export default router;