# JNPG IT — Internal Beta & Team Handover (R07-BETA)

Private internal beta for the project team. No credentials are stored in this file or in the repository.

## 1. Where things are
| What | Where |
|---|---|
| Code | Private GitHub repo `JNPG-IT` (`main` = beta release, work on `feature/*` branches) |
| Beta site | Render Free web service `jnpg-it-beta`, at `https://<service>.onrender.com`. It is behind a site password. |
| Admin | `<beta URL>/admin/login` |
| Database | MongoDB Atlas, database `jnpg_beta` (separate from `jnpg_dev`). Tests use `jnpg_test_*` only. |
| Docs and reports | Google Drive `JNPG IT` → `PROJECT_INDEX.md` |

## 2. Access for team members
1. **GitHub:** the Owner invites you as a collaborator on the private repo (Settings → Collaborators).
2. **Beta site:** the Owner sends you the beta site username and password through a private channel, never in Git or chat logs. The browser asks for them once.
3. **Admin:** each admin gets their own account, which the Owner creates (see §4). Don't share accounts.
4. **Database:** team members don't need Atlas access to work on the site. For local work, use your own local MongoDB replica set (see `docs/JNPG_MONGODB_SETUP.md`) or a personal `jnpg_dev_<name>` database that the Owner grants.

## 3. Local development
```
git clone https://github.com/<owner>/JNPG-IT.git
cd JNPG-IT
npm ci
copy .env.example .env      # fill in MONGODB_URI yourself; never commit .env
npm run seed                # into YOUR database only
npm run dev:api  &  npm run dev:web
npm test                    # uses jnpg_test_* databases only
```
On Windows PowerShell, use `npm.cmd` in place of `npm`.

## 4. Owner operations (beta)
| Task | Command (run locally with `MONGODB_DB_NAME=jnpg_beta`) |
|---|---|
| Rebuild the beta catalogue from `jnpg_dev` (reads `jnpg_dev` only) | `npm run db:clone-beta -- --apply --replace` |
| Create or reset a beta admin | `npm run admin:create -- <username>` / `... --reset-password` |
| Search synonyms | Admin → Categories (synonyms) and Admin → Products ("คำค้นหาเพิ่มเติม", extra search words) |

## 5. Render environment variables (set in the dashboard, never in Git)
`MONGODB_URI` (secret), `MONGODB_DB_NAME=jnpg_beta`, `NODE_ENV=production`, `BETA_GATE_USER` and `BETA_GATE_PASSWORD` (secret, 12 or more characters).
Auto-deploy is off. To deploy, click **Manual Deploy** after a reviewed merge to `main`.

## 6. Rules
- Follow `AGENTS.md`: use `feature/*` branches and pull requests with review, and never force-push to `main`.
- Never commit `.env`, URIs or passwords. Never modify the old Full Stack course repository or its Pages site.
- `jnpg_dev` and `jnpg_beta` are never reset by tests.

## 7. Known limits of the free tier
- Render Free sleeps after about 15 minutes idle. The first request then takes 30–60 s.
- Atlas must allow Render's dynamic IPs (Network Access `0.0.0.0/0`). Protect the database with a strong, least-privilege DB user that can access `jnpg_beta` only.
- All orders are simulated and there is no real payment.
