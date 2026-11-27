// R07-BETA: keep the internal beta private. When BETA_GATE_USER and BETA_GATE_PASSWORD are set (host secrets),
// every request except the health check needs HTTP Basic auth. Search engines are told not to index.
// Unset = disabled (local development, tests).
import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

const same = (a: string, b: string) => {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
};

export function betaGate(env: NodeJS.ProcessEnv) {
  const user = env.BETA_GATE_USER; const pass = env.BETA_GATE_PASSWORD;
  if (!user || !pass) return null;
  if (pass.length < 12) throw new Error('BETA_GATE_PASSWORD must be at least 12 characters');
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (req.path === '/api/health') return next();
    const h = req.headers.authorization ?? '';
    if (h.startsWith('Basic ')) {
      const raw = Buffer.from(h.slice(6), 'base64').toString('utf8');
      const i = raw.indexOf(':');
      if (i > 0 && same(raw.slice(0, i), user) && same(raw.slice(i + 1), pass)) return next();
    }
    res.setHeader('WWW-Authenticate', 'Basic realm="JNPG IT Beta", charset="UTF-8"');
    return res.status(401).send('JNPG IT internal beta: sign-in required');
  };
}
