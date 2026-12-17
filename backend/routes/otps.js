import express from 'express';
import authenticate from '../middleware/auth.js';
import { createOtp } from '../models/otps.js';

const router = express.Router();

router.use(authenticate);

// the only purposes a client is allowed to ask for
const ALLOWED_PURPOSES = ['reveal_card'];

router.post('/request', async (req, res) => {
  try {
    const { purpose } = req.body;

    if (!ALLOWED_PURPOSES.includes(purpose)) {
      return res.status(400).json({ error: 'Invalid purpose' });
    }

    const code = await createOtp(req.userId, purpose);

    // stand-in for email/SMS: the code shows up in your server terminal
    console.log(`OTP for user ${req.userId} (${purpose}): ${code}`);

    res.json({ message: 'OTP sent' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;