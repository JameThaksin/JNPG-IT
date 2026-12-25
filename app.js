// Plesk / Phusion Passenger startup file (CommonJS). Set "Application Startup File" = app.js.
// The API is an ES module with top-level await, so it is loaded with a dynamic import.
// Requires a prior build (apps/api/dist and the website in apps/api/public). Secrets come from Plesk environment variables only.
'use strict';
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const entry = path.join(__dirname, 'apps', 'api', 'dist', 'index.js');
import(pathToFileURL(entry).href).catch((err) => {
  console.error('[startup] failed to start JNPG IT API:', err && err.message ? err.message : err);
  process.exit(1);
});
