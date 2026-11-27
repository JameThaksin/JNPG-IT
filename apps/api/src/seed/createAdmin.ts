/**
 * Create (or reset the password of) a back-office admin account. Never hardcode passwords:
 *   npm run admin:create -- <username>                 → prompts for the password (hidden), twice
 *   ADMIN_PASSWORD=... npm run admin:create -- <user>  → non-interactive (CI); the value is never printed
 *   add --reset-password to change an existing account's password.
 */
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { loadEnv } from '../config/env.js';
import { connectDb, disconnectDb } from '../config/db.js';
import { AdminUser } from '../models/AdminUser.js';
import { Session } from '../models/Session.js';
import { hashPassword, validatePasswordStrength } from '../services/auth.js';

async function promptHidden(question: string): Promise<string> {
  let muted = false;
  const out = new Writable({ write(chunk, _enc, cb) { if (!muted) process.stdout.write(chunk); cb(); } });
  const rl = readline.createInterface({ input: process.stdin, output: out, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer); });
    muted = true;
  });
}

export async function createAdmin(username: string, password: string, reset = false) {
  const weak = validatePasswordStrength(password);
  if (weak) throw new Error(weak);
  const u = username.toLowerCase().trim();
  if (!/^[a-z0-9._-]{3,40}$/.test(u)) throw new Error('Username: 3–40 chars a-z 0-9 . _ -');
  const existing = await AdminUser.findOne({ username: u });
  if (existing && !reset) throw new Error(`User "${u}" already exists (use --reset-password)`);
  const passwordHash = await hashPassword(password);
  if (existing) {
    await AdminUser.updateOne({ _id: existing._id }, { $set: { passwordHash, isActive: true } });
    await Session.deleteMany({ userId: existing._id }); // sign out everywhere
    return { username: u, created: false };
  }
  await AdminUser.create({ username: u, passwordHash, role: 'admin' });
  return { username: u, created: true };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const username = args.find((a) => !a.startsWith('--'));
  if (!username) { console.error('Usage: npm run admin:create -- <username> [--reset-password]'); process.exit(1); }
  let password = process.env.ADMIN_PASSWORD ?? '';
  if (!password) {
    password = await promptHidden('New admin password (min 12, upper+lower+digit): ');
    const again = await promptHidden('Repeat password: ');
    if (password !== again) { console.error('Passwords do not match'); process.exit(1); }
  }
  const env = loadEnv();
  await connectDb(env.MONGODB_URI, env.MONGODB_DB_NAME);
  try {
    const r = await createAdmin(username, password, args.includes('--reset-password'));
    console.log(`[admin] ${r.created ? 'created' : 'password reset for'} "${r.username}" in database ${env.MONGODB_DB_NAME}`);
  } catch (e) {
    console.error(`[admin] ${(e as Error).message}`); process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
}
