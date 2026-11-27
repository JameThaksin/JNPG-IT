/**
 * MongoDB server-side $jsonSchema validators (defence in depth on top of Mongoose/Zod).
 * Non-destructive: uses collMod on existing collections (validationLevel "moderate"), creates missing ones.
 *   npm run db:validators
 */
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { loadEnv } from '../config/env.js';
import { connectDb, disconnectDb } from '../config/db.js';

const oid = { bsonType: 'objectId' };
const int = { bsonType: ['int', 'long'] };
const str = (max: number, min = 0) => ({ bsonType: 'string', minLength: min, maxLength: max });

export const VALIDATORS: Record<string, object> = {
  products: { $jsonSchema: { bsonType: 'object', required: ['sku', 'name', 'brand', 'description', 'priceSatang', 'stock', 'categoryId', 'isActive'], properties: {
    sku: { bsonType: 'string', pattern: '^[A-Z0-9-]{3,40}$' }, name: str(120, 1), brand: str(60, 1), description: str(2000, 1),
    priceSatang: { ...int, minimum: 1, maximum: 10000000 }, stock: { ...int, minimum: 0, maximum: 1000000 },
    categoryId: oid, imageFileId: { bsonType: ['objectId', 'null'] }, isActive: { bsonType: 'bool' },
    dataSource: { enum: ['owner-pdf', 'fictional'] }, specs: { bsonType: 'array', items: { bsonType: 'string' } },
    searchKeywords: { bsonType: 'array', maxItems: 30, items: str(60, 1) } } } },
  categories: { $jsonSchema: { bsonType: 'object', required: ['name', 'slug'], properties: {
    name: str(60, 1), slug: { bsonType: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' }, isActive: { bsonType: 'bool' }, searchAliases: { bsonType: 'array', maxItems: 30, items: str(60, 1) } } } },
  promotions: { $jsonSchema: { bsonType: 'object', required: ['key', 'title', 'alt', 'isEnabled', 'sortOrder'], properties: {
    title: str(120, 1), alt: str(200, 1), imageFileId: { bsonType: ['objectId', 'null'] }, isEnabled: { bsonType: 'bool' },
    sortOrder: { ...int, minimum: 0, maximum: 1000 }, linkUrl: { bsonType: 'string', pattern: '^(/\\S*)?$' } } } },
  orders: { $jsonSchema: { bsonType: 'object', required: ['orderNo', 'idempotencyKey', 'items', 'totalSatang', 'status', 'customer', 'shipping', 'isSimulated'], properties: {
    orderNo: { bsonType: 'string', pattern: '^JNPG-\\d{8}-[A-F0-9]{6}$' },
    status: { enum: ['pending', 'confirmed', 'shipped', 'completed', 'cancelled'] },
    totalSatang: { ...int, minimum: 0 }, isSimulated: { enum: [true] },
    items: { bsonType: 'array', minItems: 1, items: { bsonType: 'object', required: ['productId', 'sku', 'name', 'priceSatang', 'qty', 'lineTotalSatang'], properties: {
      productId: oid, priceSatang: { ...int, minimum: 0 }, qty: { ...int, minimum: 1 }, lineTotalSatang: { ...int, minimum: 0 } } } },
    shipping: { bsonType: 'object', required: ['address', 'district', 'province', 'postalCode'], properties: { postalCode: { bsonType: 'string', pattern: '^\\d{5}$' } } } } } },
  carts: { $jsonSchema: { bsonType: 'object', required: ['cartId', 'items', 'expiresAt'], properties: {
    cartId: { bsonType: 'string', pattern: '^[a-f0-9]{48}$' },
    items: { bsonType: 'array', maxItems: 100, items: { bsonType: 'object', required: ['productId', 'qty'], properties: { productId: oid, qty: { ...int, minimum: 1, maximum: 99 } } } } } } },
  admin_users: { $jsonSchema: { bsonType: 'object', required: ['username', 'passwordHash', 'role'], properties: {
    username: { bsonType: 'string', pattern: '^[a-z0-9._-]{3,40}$' }, passwordHash: { bsonType: 'string', pattern: '^scrypt\\$' }, role: { enum: ['admin'] } } } },
};

export async function applyValidators() {
  const db = mongoose.connection.db!;
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  const applied: string[] = [];
  for (const [name, validator] of Object.entries(VALIDATORS)) {
    if (existing.has(name)) await db.command({ collMod: name, validator, validationLevel: 'moderate', validationAction: 'error' });
    else await db.createCollection(name, { validator, validationLevel: 'moderate', validationAction: 'error' });
    applied.push(name);
  }
  return applied;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = loadEnv();
  await connectDb(env.MONGODB_URI, env.MONGODB_DB_NAME);
  try { console.log(`[validators] applied to: ${(await applyValidators()).join(', ')}`); } finally { await disconnectDb(); }
}
