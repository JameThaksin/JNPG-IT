# ADR-003: Product DELETE is a hard delete

- Status: **Accepted by the Owner** (Full Stack compliance task, 2026-12-22); team review pending
- Supersedes: BR-10 and REQ-E05 (soft delete of ordered products)

## Context
The Full Stack Mini Project requires a REST API with GET, POST, PUT and DELETE whose effect is visible in MongoDB. The old DELETE only set `isActive=false, deletedAt`, so the document stayed in the collection. The Owner asked for a real delete.

## Decision
`DELETE /api/admin/products/:id` removes the product document (`findOneAndDelete`) inside one MongoDB transaction that also pulls the product's lines from every cart.

Invariants kept:
- **Orders** are never touched. Line items are snapshots (`sku, name, priceSatang, qty`), and order pages read only the snapshots. Cancelling such an order still works; there is no stock to return.
- **Checkout race**: checkout writes the same product and cart in its own transaction, so one side gets a write conflict and retries. Either the order commits first (and keeps its snapshot) or the checkout no longer sees the line. A line that is added in the instant before the delete commits is pruned when the cart is viewed, and checkout answers `409 PRODUCT_REMOVED` and removes it.
- **Search** cache is invalidated after commit.
- **GridFS**: the image is deleted only when it was uploaded in Admin and no product, promotion or cut-out variant references it. Seed originals and cut-outs are kept.
- **Category counters**: `activeProductCount` is not maintained by Admin CRUD (counts are computed with `$lookup`), so nothing changes there.
- Products archived by the old soft delete are not purged. `POST /products/:id/restore` still restores them.
- The SKU becomes free again after the delete.

## Consequences
- The delete cannot be undone. The UI asks for an explicit confirmation ("ลบถาวร กู้คืนไม่ได้").
- Dashboard "archived" counts only legacy archived products.
- Tests: `apps/api/test/fullstack.test.ts` (FS4–FS7) and `r05.test.ts` test 6.
