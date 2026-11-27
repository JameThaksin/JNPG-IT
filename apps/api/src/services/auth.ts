import crypto from 'node:crypto';
import { promisify } from 'node:util';
import type { Request, Response, NextFunction } from 'express';
import { AdminUser } from '../models/AdminUser.js';
import { Session } from '../models/Session.js';

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number, opts: crypto.ScryptOptions) => Promise<Buffer>;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const SESSION_COOKIE = 'jnpg_admin';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

/** scrypt$N$r$p$salt$hash (base64). Node's built-in scrypt: no extra dependency. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password.normalize('NFKC'), salt, 64, SCRYPT);
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64'), hash.toString('base64')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, saltB64, hashB64] = stored.split('$');
  if (alg !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = await scrypt(password.normalize('NFKC'), Buffer.from(saltB64, 'base64'), expected.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem });
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function validatePasswordStrength(pw: string): string | null {
  if (pw.length < 12) return 'Password must be at least 12 characters';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) return 'Password needs upper case, lower case and a digit';
  return null;
}

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
// Used so a wrong username costs the same time as a wrong password.
let dummyHash: Promise<string> | null = null;

export async function login(username: string, password: string) {
  const user = await AdminUser.findOne({ username: username.toLowerCase().trim(), isActive: true });
  dummyHash ??= hashPassword(crypto.randomBytes(12).toString('hex'));
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !ok) return null;
  const token = crypto.randomBytes(32).toString('base64url');
  const csrfToken = crypto.randomBytes(24).toString('base64url');
  await Session.create({ tokenHash: sha256(token), userId: user._id, role: user.role, csrfToken, expiresAt: new Date(Date.now() + SESSION_TTL_MS) });
  await AdminUser.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
  return { token, csrfToken, user: { username: user.username, role: user.role } };
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

export function cookieOptions(maxAgeMs: number) {
  return { httpOnly: true, sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: maxAgeMs };
}

export async function currentSession(req: Request) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token || token.length > 100) return null;
  const s = await Session.findOne({ tokenHash: sha256(token), expiresAt: { $gt: new Date() } }).lean();
  if (!s) return null;
  const user = await AdminUser.findOne({ _id: s.userId, isActive: true }, { username: 1, role: 1 }).lean();
  return user ? { session: s, user: { username: user.username, role: user.role } } : null;
}

export async function logout(req: Request) {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await Session.deleteOne({ tokenHash: sha256(token) });
}

/** Role-based guard for /api/admin/*. Mutating requests must echo the session's CSRF token (synchronizer token). */
export function requireRole(role: 'admin') {
  return (req: Request, res: Response, next: NextFunction) => {
    currentSession(req).then((cur) => {
      if (!cur) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Login required' } });
      if (cur.session.role !== role) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not allowed' } });
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        const sent = req.get('x-csrf-token') ?? '';
        const a = Buffer.from(sent), b = Buffer.from(cur.session.csrfToken);
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(403).json({ error: { code: 'CSRF', message: 'Invalid CSRF token' } });
      }
      res.locals.admin = cur.user;
      return next();
    }).catch(next);
  };
}
