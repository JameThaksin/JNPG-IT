import { Schema, model, type InferSchemaType } from 'mongoose';

// Back-office accounts. Passwords are stored only as scrypt hashes (see services/auth.ts).
const AdminUserSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9._-]{3,40}$/ },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin'], required: true, default: 'admin' },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true, strict: 'throw' },
);

export type AdminUserDoc = InferSchemaType<typeof AdminUserSchema>;
export const AdminUser = model('AdminUser', AdminUserSchema, 'admin_users');
