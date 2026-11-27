import { Schema, model, type InferSchemaType } from 'mongoose';

export const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'completed', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

// Line items are snapshots (sku/name/price at order time) so history survives later product edits or archiving.
const OrderItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true },
    name: { type: String, required: true },
    priceSatang: { type: Number, required: true, min: 0, validate: Number.isInteger },
    qty: { type: Number, required: true, min: 1, validate: Number.isInteger },
    lineTotalSatang: { type: Number, required: true, min: 0, validate: Number.isInteger },
  },
  { _id: false },
);

const OrderSchema = new Schema(
  {
    orderNo: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true, unique: true, match: /^[A-Za-z0-9-]{16,64}$/ },
    cartId: { type: String, required: true, index: true },
    customer: {
      name: { type: String, required: true, trim: true, maxlength: 100 },
      email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
      phone: { type: String, required: true, trim: true, maxlength: 20 },
    },
    shipping: {
      address: { type: String, required: true, trim: true, maxlength: 300 },
      district: { type: String, required: true, trim: true, maxlength: 80 },
      province: { type: String, required: true, trim: true, maxlength: 80 },
      postalCode: { type: String, required: true, match: /^\d{5}$/ },
    },
    items: { type: [OrderItemSchema], required: true, validate: (v: unknown[]) => v.length > 0 },
    itemCount: { type: Number, required: true, min: 1 },
    totalSatang: { type: Number, required: true, min: 0, validate: Number.isInteger },
    status: { type: String, enum: ORDER_STATUSES, required: true, default: 'pending' },
    statusHistory: { type: [{ status: String, at: Date, _id: false }], default: [] },
    isSimulated: { type: Boolean, required: true, default: true }, // course project: no real payment
  },
  { timestamps: true, strict: 'throw' },
);
OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ createdAt: -1 });

export type OrderDoc = InferSchemaType<typeof OrderSchema>;
export const Order = model('Order', OrderSchema, 'orders');
