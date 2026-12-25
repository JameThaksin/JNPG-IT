import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose, { Types } from 'mongoose';

// Images live in MongoDB GridFS, bucket "images" (collections images.files + images.chunks).
export const IMAGE_BUCKET = 'images';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function bucket(): mongoose.mongo.GridFSBucket {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database not connected');
  return new mongoose.mongo.GridFSBucket(db, { bucketName: IMAGE_BUCKET });
}

/** Detect the real image type from magic bytes (never trust the file extension). */
export function sniffImageType(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/**
 * Store a file once. `sourceKey` makes it idempotent: if a file with the same key
 * already exists, its id is returned and nothing is written.
 */
export async function storeImageOnce(filePath: string, sourceKey: string, extraMeta: Record<string, unknown> = {}): Promise<{ id: Types.ObjectId; created: boolean }> {
  const b = bucket();
  const existing = await b.find({ 'metadata.sourceKey': sourceKey }).limit(1).next();
  if (existing) return { id: existing._id as Types.ObjectId, created: false };

  const data = await fs.readFile(filePath);
  if (data.length === 0 || data.length > MAX_IMAGE_BYTES) throw new Error(`${path.basename(filePath)}: size ${data.length} bytes is outside 1 B–5 MB`);
  const contentType = sniffImageType(data);
  if (!contentType) throw new Error(`${path.basename(filePath)}: not a JPEG, PNG or WebP image`);

  const upload = b.openUploadStream(path.basename(filePath), { metadata: { ...extraMeta, sourceKey, contentType } });
  await new Promise<void>((resolve, reject) => { upload.once('finish', () => resolve()).once('error', reject); upload.end(data); });
  return { id: upload.id as Types.ObjectId, created: true };
}

export async function findImage(id: Types.ObjectId) {
  return bucket().find({ _id: id }).limit(1).next();
}

/** Store an uploaded buffer (admin upload). The type is taken from the bytes, never from the client. */
export async function storeImageBuffer(data: Buffer, filename: string, declaredType: string | undefined, extraMeta: Record<string, unknown> = {}) {
  if (data.length === 0 || data.length > MAX_IMAGE_BYTES) throw Object.assign(new Error('Image must be 1 B – 5 MB'), { status: 413 });
  const contentType = sniffImageType(data);
  if (!contentType) throw Object.assign(new Error('Only JPEG, PNG or WebP images are accepted'), { status: 415 });
  if (declaredType && declaredType.split(';')[0].trim().replace('image/jpg', 'image/jpeg') !== contentType) throw Object.assign(new Error('Declared Content-Type does not match the file'), { status: 415 });
  const safeName = filename.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80) || 'upload';
  const upload = bucket().openUploadStream(safeName, { metadata: { ...extraMeta, contentType, uploadedAt: new Date() } });
  await new Promise<void>((resolve, reject) => { upload.once('finish', () => resolve()).once('error', reject); upload.end(data); });
  return { id: upload.id as Types.ObjectId, contentType, bytes: data.length };
}

/**
 * Called after a product hard delete. Removes the GridFS file only when ALL hold:
 *  - it was uploaded in Admin (metadata.uploadedBy) — seed originals (sourceKey) and cut-outs (variantOf) are kept;
 *  - no product or promotion still references it, and no cut-out variant points at it.
 * Orders store no image ids, so order history never needs it. Failures are logged, never thrown: the product
 * delete has already committed and a leftover file is harmless.
 */
export async function deleteImageIfUnreferenced(id: Types.ObjectId): Promise<boolean> {
  try {
    const f = await findImage(id);
    const meta = (f?.metadata ?? {}) as Record<string, unknown>;
    if (!f || meta.sourceKey || meta.variantOf || !meta.uploadedBy) return false;
    const db = mongoose.connection.db!;
    const [products, promotions, variant] = await Promise.all([
      db.collection('products').countDocuments({ imageFileId: id }, { limit: 1 }),
      db.collection('promotions').countDocuments({ imageFileId: id }, { limit: 1 }),
      bucket().find({ 'metadata.variantOf': id }).limit(1).hasNext(),
    ]);
    if (products || promotions || variant) return false;
    await bucket().delete(id);
    return true;
  } catch (e) {
    console.error('[images] cleanup skipped:', e instanceof Error ? e.message : e);
    return false;
  }
}
