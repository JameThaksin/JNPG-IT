import { Schema, model, type InferSchemaType } from 'mongoose';

// Hero carousel banners. Admin CRUD comes in a later milestone; the shape already supports it.
const PromotionSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, match: /^[a-z0-9-]{1,60}$/ }, // stable id for seeding
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    alt: { type: String, required: true, trim: true, maxlength: 200 },
    imageFileId: { type: Schema.Types.ObjectId, default: null }, // GridFS bucket 'images'
    linkUrl: { type: String, default: '', maxlength: 300, match: /^(\/[^\s]*)?$/ }, // internal links only
    isEnabled: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0, min: 0, max: 1000, validate: Number.isInteger },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
  },
  { timestamps: true, strict: 'throw' },
);

PromotionSchema.index({ isEnabled: 1, sortOrder: 1 });

export type PromotionDoc = InferSchemaType<typeof PromotionSchema>;
export const Promotion = model('Promotion', PromotionSchema, 'promotions');
