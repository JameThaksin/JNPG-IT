import type { Request, Response, NextFunction } from 'express';
import type { ZodTypeAny, z } from 'zod';
import { ShopError } from '../services/shop.js';

type Handler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;
export const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => { fn(req, res, next).catch(next); };

export function parse<S extends ZodTypeAny>(schema: S, value: unknown): z.infer<S> {
  const r = schema.safeParse(value);
  if (!r.success) throw new ShopError(400, 'VALIDATION_ERROR', 'Invalid input', r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  return r.data;
}

/** Maps ShopError / Mongoose validation errors to JSON; everything else falls through to the 500 handler. */
export function apiErrors(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (err instanceof ShopError) return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  const e = err as { name?: string; status?: number; message?: string; type?: string };
  if (e?.name === 'ValidationError') return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: e.message } });
  if (e?.type === 'entity.too.large') return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'File too large (max 5 MB)' } });
  if (e?.status && e.status >= 400 && e.status < 500) return res.status(e.status).json({ error: { code: 'BAD_REQUEST', message: e.message } });
  return next(err);
}
