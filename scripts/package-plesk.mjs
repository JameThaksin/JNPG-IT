// Fallback when the Plesk Git build fails: build locally, then package ONLY what the server needs.
// Usage (repo root):  npm.cmd run package:plesk   ->  release/jnpg-plesk-<sha>.zip
// Never includes .env, *credentials*, source, tests, node_modules or the root public/ document root
// (the website itself ships as apps/api/public, served by Express with express.static).
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const sha = execSync('git rev-parse --short HEAD').toString().trim();
const out = path.join(root, 'release', 'jnpg-plesk');
const zip = path.join(root, 'release', `jnpg-plesk-${sha}.zip`);
const include = ['app.js', 'package.json', 'package-lock.json', 'apps/api/package.json', 'apps/web/package.json', 'apps/api/dist', 'apps/api/public'];

for (const p of ['apps/api/dist/index.js', 'apps/api/public/index.html']) {
  if (!fs.existsSync(path.join(root, p))) throw new Error(`missing ${p}: run "npm run build" first`);
}
fs.rmSync(out, { recursive: true, force: true });
for (const p of include) fs.cpSync(path.join(root, p), path.join(out, p), { recursive: true });

const bad = [];
const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const full = path.join(d, f.name); if (f.isDirectory()) walk(full); else if (/^\.env|credentials|\.pem$|\.key$/i.test(f.name) || /mongodb(\+srv)?:\/\/[^<\s'"`]+:[^@\s]+@/.test(fs.readFileSync(full, 'latin1'))) bad.push(path.relative(out, full)); } };
walk(out);
if (bad.length) throw new Error(`refusing to package possible secrets: ${bad.join(', ')}`);

fs.rmSync(zip, { force: true });
execSync(`tar -a -c -f "${zip}" -C "${out}" .`, { stdio: 'inherit' });
console.log(`[package-plesk] ${path.relative(root, zip)} (${(fs.statSync(zip).size / 1024).toFixed(0)} KiB) from ${sha}`);
