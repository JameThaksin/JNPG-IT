import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { createApp } from './app.js';

const env = loadEnv();
const here = path.dirname(fileURLToPath(import.meta.url));
const webDist = path.resolve(here, '../../web/dist');

await connectDb(env.MONGODB_URI, env.MONGODB_DB_NAME);
// Passenger intercepts listen() and supplies its own socket; 'passenger' is its documented placeholder.
const app = createApp({ webDist });
const server = env.passenger ? app.listen('passenger') : app.listen(env.PORT);
server.on('listening', () => {
  console.log(`[api] listening on ${env.passenger ? 'Passenger socket' : `:${env.PORT}`} (${env.NODE_ENV})`);
});

const shutdown = () => server.close(() => { disconnectDb().finally(() => process.exit(0)); });
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
