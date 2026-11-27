# Handoff: R07-BETA (internal beta deployment & team handover)

- **Status:** PARTIAL. Code, the `jnpg_beta` database and the docs are ready. The GitHub repo and the Render deploy are waiting on the Owner (see Known issues).
- **Branch:** `feature/R05-ecommerce`. Commits: `22bcb2d` (R05-FIX/FIX-02/FIX-03), `321a7ee` (R07-BETA).
- **Files changed (R07-BETA):** `apps/api/src/betaGate.ts`, `apps/api/src/app.ts`, `apps/api/src/seed/cloneBeta.ts`, `apps/api/test/betagate.unit.test.ts`, `apps/api/package.json`, `package.json`, `render.yaml`, `docs/BETA_HANDOVER.md`.

## Commands run (real results)
| Command | Result |
|---|---|
| `npm.cmd run typecheck` | exit 0 |
| `npm.cmd run build` | exit 0 |
| `npm.cmd test` | 61 tests, 61 pass, 0 fail |
| `npm.cmd audit --omit=dev` | 3 vulnerabilities (1 high zod, 2 moderate react-router) |
| `npm.cmd run db:clone-beta` (dry run) | target empty |
| `npm.cmd run db:clone-beta -- --apply` | categories 5, products 30, promotions 3, images.files 54, images.chunks 59. "copy matches source: true; source unchanged: true" |
| Local smoke test (built server on jnpg_beta, beta gate on) | 7/7 pass |

## Known issues
- No git remote or GitHub repo yet: `gh` is not installed and the browser is not signed in. The Owner must create the private repo `JNPG-IT` and push.
- Render Free deploy not done: the secrets (`MONGODB_URI`, `BETA_GATE_*`) must be entered by the Owner in the dashboard.
- npm audit findings need major-version upgrades. Deferred because of the feature freeze.

## Links
- Drive report: https://drive.google.com/file/d/1lCqjiGci6yP-qaGycKrAzuPgX08C7Hk6/view
- PR: none (no remote yet).
