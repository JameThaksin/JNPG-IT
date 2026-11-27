import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { pingDb } from '../config/db.js';
import { findImage, bucket } from '../services/images.js';
import { listActivePromotions } from '../services/promotions.js';
import { getProduct, listCategories, listProducts, ProductQuerySchema } from '../services/catalog.js';
import { MAX_QUERY_LEN, suggest } from '../services/search.js';

type Handler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;
const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => { fn(req, res, next).catch(next); };

export const api = Router();

api.get('/health', wrap(async (_req, res) => {
  const db = await pingDb();
  res.status(db ? 200 : 503).json({ status: db ? 'ok' : 'degraded', db: db ? 'up' : 'down', uptimeSeconds: Math.round(process.uptime()) });
}));

api.get('/categories', wrap(async (_req, res) => {
  res.json({ data: await listCategories() });
}));

api.get('/products', wrap(async (req, res) => {
  const parsed = ProductQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid query', details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) } });
  }
  const result = await listProducts(parsed.data);
  return res.json({ data: result.items, meta: { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages } });
}));

// Autocomplete (same engine as /products?q=). Short cache; input validated as a plain string.
const SuggestQuery = z.object({ q: z.string().trim().min(1).max(MAX_QUERY_LEN) }).strict();
api.get('/products/suggest', wrap(async (req, res) => {
  const parsed = SuggestQuery.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid query' } });
  res.set('Cache-Control', 'public, max-age=30');
  return res.json({ data: await suggest(parsed.data.q) });
}));

const IdParam = z.string().min(1).max(40).regex(/^[A-Za-z0-9-]+$/);
api.get('/products/:id', wrap(async (req, res) => {
  const id = IdParam.safeParse(req.params.id);
  if (!id.success) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Product not found' } });
  const product = await getProduct(id.data);
  if (!product) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Product not found' } });
  return res.json({ data: product });
}));

api.get('/promotions', wrap(async (_req, res) => {
  res.json({ data: await listActivePromotions() });
}));

// GridFS image download. Only ids of stored files are served; content type comes from the stored metadata.
api.get('/images/:id', wrap(async (req, res) => {
  const raw = String(req.params.id);
  if (!/^[a-f0-9]{24}$/.test(raw)) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Image not found' } });
  const id = new Types.ObjectId(raw);
  const file = await findImage(id);
  const type = (file?.metadata as { contentType?: string } | undefined)?.contentType;
  if (!file || !type || !/^image\/(jpeg|png|webp)$/.test(type)) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Image not found' } });
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Length', String(file.length));
  res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  await new Promise<void>((resolve, reject) => {
    bucket().openDownloadStream(id).on('error', reject).on('end', () => resolve()).pipe(res);
  });
}));

api.use((_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }));
