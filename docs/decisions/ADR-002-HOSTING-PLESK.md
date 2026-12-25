# ADR-002: Beta hosting on Hostatom Plesk (Passenger) alongside Render

- Status: **Accepted by the Owner** (JNPG-R09 fast-track, 2026-11-28); team review pending
- Task: R09 (based on the R08 compatibility audit)

## Context
The internal beta ran on Render Free (cold starts, Singapore region). The team has a Hostatom Web Hosting Boost PL plan (Plesk, Node.js 22 via Phusion Passenger) with the subdomain `jnpg.codeleafhub.com`. R08 found the code compatible apart from three gaps: no Passenger startup file, PORT validation that could crash under Passenger, and a document root equal to the app root (source code and `.env` exposed).

## Decision
- Host the beta at `https://jnpg.codeleafhub.com` on Plesk/Passenger. The architecture stays the same: one Express process serving the API and the built React app, with MongoDB Atlas `jnpg_beta`.
- `app.js` (CommonJS) is the Passenger startup file. It dynamically imports the ESM build `apps/api/dist/index.js`.
- Under Passenger (`PhusionPassenger` global or `PASSENGER_APP_ENV`) `PORT` is ignored and the app listens on `'passenger'`. Everywhere else `PORT` keeps its strict validation.
- The document root is `/jnpg.codeleafhub.com/public`. It is **always empty**, so every request goes through Express (beta gate, helmet, rate limits). Source code and secrets are never placed under it.
- Secrets live only in Plesk environment variables. There is no `.env` on the server.
- Deploy with the Plesk Git extension (read-only deploy key) plus a build on the server. The fallback is the `npm run package:plesk` artifact uploaded through the File Manager.
- **Render stays deployed** (unchanged `render.yaml`, auto-deploy off) as the rollback.

## Consequences
- Both hosts share `jnpg_beta`. Sessions are in MongoDB, so this is safe, and there are no schema changes.
- Rate limits are per Passenger process (in-memory store). This is acceptable for a beta.
- Atlas must allow Hostatom's outbound IP. Open item: confirm with Hostatom that outbound 27017/SRV is allowed and what the resource limits are (R08 §7).
- Password hashing (scrypt instead of Argon2id/bcrypt, NFR-04) is unchanged and remains an open item after the freeze.
