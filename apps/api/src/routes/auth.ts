import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { cookieOptions, currentSession, login, logout, SESSION_COOKIE, SESSION_TTL_MS, requireRole } from '../services/auth.js';
import { parse, wrap } from './util.js';

export const auth = Router();

// Brute-force protection: 10 failed attempts per 15 minutes per IP (successful logins are not counted).
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many login attempts. Try again later.' } } });

const LoginBody = z.object({ username: z.string().trim().min(1).max(40), password: z.string().min(1).max(200) }).strict();

auth.post('/login', loginLimiter, wrap(async (req, res) => {
  const body = parse(LoginBody, req.body);
  const r = await login(body.username, body.password);
  if (!r) return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' } });
  res.cookie(SESSION_COOKIE, r.token, cookieOptions(SESSION_TTL_MS));
  return res.json({ data: { user: r.user, csrfToken: r.csrfToken } });
}));

auth.get('/me', wrap(async (req, res) => {
  const cur = await currentSession(req);
  if (!cur) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Login required' } });
  return res.json({ data: { user: cur.user, csrfToken: cur.session.csrfToken } });
}));

auth.post('/logout', requireRole('admin'), wrap(async (req, res) => {
  await logout(req);
  res.clearCookie(SESSION_COOKIE, { ...cookieOptions(0), maxAge: undefined });
  res.status(204).end();
}));
