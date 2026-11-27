import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { betaGate } from '../src/betaGate.js';

const make = (env: NodeJS.ProcessEnv) => { const a = express(); const g = betaGate(env); if (g) a.use(g); a.get('*', (_q, r) => r.send('ok')); return a; };
const auth = (u: string, p: string) => `Basic ${Buffer.from(`${u}:${p}`).toString('base64')}`;

test('beta gate: disabled without env', async () => { await request(make({})).get('/').expect(200); });
test('beta gate: requires credentials, health check open, noindex', async () => {
  const app = make({ BETA_GATE_USER: 'team', BETA_GATE_PASSWORD: 'Example-Gate-123' });
  const r = await request(app).get('/').expect(401);
  assert.match(String(r.headers['www-authenticate']), /Basic/); assert.match(String(r.headers['x-robots-tag']), /noindex/);
  await request(app).get('/').set('Authorization', auth('team', 'wrong-password-1')).expect(401);
  await request(app).get('/products').set('Authorization', auth('team', 'Example-Gate-123')).expect(200);
  await request(app).get('/api/health').expect(200);
});
test('beta gate: rejects short password config', () => { assert.throws(() => betaGate({ BETA_GATE_USER: 'a', BETA_GATE_PASSWORD: 'short' })); });
