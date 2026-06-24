import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { config } from './config';
import { connectDb } from './db/mongoose';
import { authMiddleware } from './middleware/auth';
import { apiRouter } from './routes/api';
import { isInstalled } from './seeders';

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads/images', express.static(path.resolve(config.uploadDir)));

app.use(authMiddleware);

app.use('/api', async (req, res, next) => {
  const publicPaths = ['/install/status', '/install', '/defaults', '/bootstrap', '/auth/login'];
  if (publicPaths.some((p) => req.path === p || req.path.startsWith(p))) {
    return next();
  }
  if (req.path.startsWith('/products') && req.method === 'GET') return next();
  if (req.path.startsWith('/clients') && req.method === 'GET') return next();
  if (req.path.startsWith('/slides') && req.method === 'GET') return next();
  if (req.path.startsWith('/images') && req.method === 'GET') return next();
  if (req.path.startsWith('/price-lists') && req.method === 'GET') return next();
  if (req.path === '/state' && req.method === 'PUT') return next();
  if (req.path.startsWith('/orders') || req.path.startsWith('/invoices')) {
    if (req.method === 'GET' || req.method === 'POST' || req.method === 'PUT') return next();
  }
  next();
});

app.use('/api', apiRouter);

app.get('/health', async (_req, res) => {
  res.json({ ok: true, installed: await isInstalled() });
});

async function start() {
  await connectDb();
  app.listen(config.apiPort, () => {
    console.log(`API running on http://localhost:${config.apiPort}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
