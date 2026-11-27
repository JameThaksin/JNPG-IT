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
