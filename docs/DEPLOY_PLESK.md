# Deploy to Hostatom Plesk (jnpg.codeleafhub.com)

See ADR-002. **Never put source code, `.env` or build output in `public/`. The document root must stay empty.**

## Plesk settings (Websites & Domains → jnpg.codeleafhub.com)
| Setting | Value |
|---|---|
| Hosting Settings → Document root | `jnpg.codeleafhub.com/public` (empty folder) |
| Node.js version | 22.23.5 |
| Package manager | npm |
| Document root (Node.js page) | `/jnpg.codeleafhub.com/public` |
| Application mode | production |
| Application root | `/jnpg.codeleafhub.com` |
| Application startup file | `app.js` |
| Custom environment variables | `MONGODB_URI` (secret), `MONGODB_DB_NAME=jnpg_beta`, `BETA_GATE_USER`, `BETA_GATE_PASSWORD` (secret, 12+ characters). **Do not set `PORT`.** |

## A. Git deploy (preferred)
- Git → Remote repository `git@github.com:JameThaksin/JNPG-IT.git`.
- Add Plesk's SSH key as a **read-only Deploy key** on that repo only.
- Branch `main`, deploy path `/jnpg.codeleafhub.com`, manual deployment.
- Additional deployment actions:
  ```
  mkdir -p public tmp && npm ci --include=dev && npm run build && touch tmp/restart.txt
  ```

## B. Artifact upload (fallback if the server-side build fails)
1. On a dev PC at the release commit, run `npm.cmd ci` and then `npm.cmd run package:plesk`. This creates `release/jnpg-plesk-<sha>.zip`, which holds only `app.js`, the package files and `apps/*/dist`. The script refuses to package anything that looks like a secret.
2. In Plesk File Manager, upload the zip to `/jnpg.codeleafhub.com` (**not** `public/`) and extract it there.
3. On the Node.js page, click **NPM install**. Production mode installs runtime dependencies only. Then click **Restart App**.

## Checks after each deploy
- Run them over HTTPS only.
- `/api/health` returns 200 with `"db":"up"`.
- `/` returns 401 without the gate password.
- `/.env`, `/package.json`, `/app.js` and `/apps/api/src/index.ts` do not return file contents (you get 401, or the SPA HTML after login).
- Search for `คีย์บอด` returns 6 results.
- `/admin/login` works.
