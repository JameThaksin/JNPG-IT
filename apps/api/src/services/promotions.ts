import { Promotion } from '../models/Promotion.js';

export interface PromotionDto { id: string; title: string; alt: string; imageUrl: string; linkUrl: string; sortOrder: number }

/** Enabled promotions with an image, inside their optional date window, in display order. */
export async function listActivePromotions(now = new Date()): Promise<PromotionDto[]> {
  const docs = await Promotion.find({
    isEnabled: true,
    imageFileId: { $ne: null },
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
    ],
  }).sort({ sortOrder: 1, _id: 1 }).limit(20).lean();
  return docs.map((d) => ({
    id: String(d._id), title: d.title, alt: d.alt, imageUrl: `/api/images/${String(d.imageFileId)}`,
    linkUrl: d.linkUrl ?? '', sortOrder: d.sortOrder ?? 0,
  }));
}
