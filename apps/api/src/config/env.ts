import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load .env from the API folder or the repository root (local development only; hosts inject env vars).
const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: [path.resolve(process.cwd(), '.env'), path.resolve(here, '../../../../.env')], quiet: true } as dotenv.DotenvConfigOptions);
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  MONGODB_DB_NAME: z.string().min(1).default('jnpg_dev'),
});

export type Env = z.infer<typeof EnvSchema> & { passenger: boolean };

/** Phusion Passenger (Plesk) defines a global PhusionPassenger object and sets PASSENGER_APP_ENV. */
export function isPassenger(source: NodeJS.ProcessEnv = process.env): boolean {
  return typeof (globalThis as { PhusionPassenger?: unknown }).PhusionPassenger !== 'undefined' || Boolean(source.PASSENGER_APP_ENV);
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // Under Passenger the web server owns the socket and PORT may be a non-numeric value, so it is ignored there.
  // Everywhere else (Render, local) PORT keeps its strict 1-65535 validation.
  const passenger = isPassenger(source);
  const parsed = EnvSchema.safeParse(passenger ? { ...source, PORT: undefined } : source);
  if (!parsed.success) {
    // Never print values: they may contain credentials.
    const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration: ${names}`);
  }
  return { ...parsed.data, passenger };
}
