import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Request, Response, NextFunction } from 'express';
import { APP_CONFIG } from '@distribuidora/shared';
import { config } from '../config';
import { UserModel } from '../models';

export interface AuthRequest extends Request {
  user?: { id: string; email: string; name: string };
}

export async function ensureDefaultUser(): Promise<void> {
  const existing = await UserModel.findOne({ email: APP_CONFIG.DEFAULT_ADMIN_EMAIL });
  if (existing) return;
  const hash = await bcrypt.hash(APP_CONFIG.DEFAULT_ADMIN_PASSWORD, 10);
  await UserModel.create({
    email: APP_CONFIG.DEFAULT_ADMIN_EMAIL,
    passwordHash: hash,
    name: 'Administrador',
  });
}

export async function login(email: string, password: string): Promise<{ token: string; user: { id: string; email: string; name: string } } | null> {
  const user = await UserModel.findOne({ email: email.trim() });
  if (!user) return null;
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return null;

  const payload = { id: String(user._id), email: user.email, name: user.name };
  const token = jwt.sign(payload, config.jwtSecret, { expiresIn: '7d' });
  return { token, user: payload };
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = req.cookies?.[config.sessionCookieName] || req.headers.authorization?.replace('Bearer ', '');
  if (!token) {
    req.user = undefined;
    next();
    return;
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as { id: string; email: string; name: string };
    req.user = decoded;
  } catch {
    req.user = undefined;
  }
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'No autorizado' });
    return;
  }
  next();
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(config.sessionCookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(config.sessionCookieName);
}
