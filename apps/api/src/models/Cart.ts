import { Schema, model } from 'mongoose';

// Anonymous shopping cart keyed by an httpOnly cookie. Holds product ids + quantities only:
// prices are always read from products on the server, never stored from the client.
const CartItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    qty: { type: Number, required: true, min: 1, max: 99, validate: Number.isInteger },
  },
  { _id: false },
);

const CartSchema = new Schema(
  {
    cartId: { type: String, required: true, unique: true, match: /^[a-f0-9]{48}$/ },
    items: { type: [CartItemSchema], default: [] },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, strict: 'throw' },
);
CartSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Cart = model('Cart', CartSchema, 'carts');
