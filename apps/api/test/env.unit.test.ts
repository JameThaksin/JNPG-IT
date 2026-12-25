import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEnv } from '../src/config/env.js';

const base = { MONGODB_URI: 'mongodb://example.invalid/x' };

test('env: PORT strict outside Passenger (Render/local)', () => {
  assert.equal(loadEnv({ ...base }).PORT, 4000);
  assert.equal(loadEnv({ ...base, PORT: '10000' }).PORT, 10000);
  assert.equal(loadEnv({ ...base, PORT: '10000' }).passenger, false);
  for (const PORT of ['/tmp/passenger.sock', 'abc', '0', '70000']) assert.throws(() => loadEnv({ ...base, PORT }), /PORT/);
});

test('env: PORT ignored under Passenger (Plesk), other validation kept', () => {
  const e = loadEnv({ ...base, PASSENGER_APP_ENV: 'production', PORT: '/tmp/passenger.sock' });
  assert.equal(e.passenger, true);
  assert.equal(e.PORT, 4000);
  assert.throws(() => loadEnv({ PASSENGER_APP_ENV: 'production' }), /MONGODB_URI/);
  assert.throws(() => loadEnv({ ...base, PASSENGER_APP_ENV: 'production', NODE_ENV: 'staging' }), /NODE_ENV/);
});
