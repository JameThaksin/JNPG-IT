import { Schema, model } from 'mongoose';

// Server-side admin sessions. Only a SHA-256 of the cookie token is stored; MongoDB's TTL index expires them.
const SessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'AdminUser', required: true, index: true },
    role: { type: String, enum: ['admin'], required: true },
    csrfToken: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, strict: 'throw' },
);
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session = model('Session', SessionSchema, 'sessions');
