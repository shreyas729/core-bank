import 'dotenv/config';
import express from 'express';
import pool from './config/db.js';
import authRoutes from './routes/auth.js';
import accountRoutes from './routes/accounts.js';
import transactionRoutes from './routes/transactions.js';
import cardRoutes from './routes/cards.js';
import otpRoutes from './routes/otps.js';
import errorHandler, { notFound } from './middleware/errorHandler.js';
import helmet from 'helmet';
import cors from 'cors';
import { authLimiter, otpLimiter } from './middleware/rateLimit.js';




const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
app.use(express.json());
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/otps', otpLimiter);
app.use('/api/cards/:id/reveal', otpLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/cards', cardRoutes);
app.use('/api/otps', otpRoutes);
app.use('/api/transactions', transactionRoutes);
app.use(notFound);
app.use(errorHandler);


app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ status: 'database down' });
  }
});

app.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`);
});