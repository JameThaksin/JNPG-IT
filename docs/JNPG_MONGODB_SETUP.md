# JNPG IT — MongoDB Setup Guide

Status: **Atlas is NOT connected yet.** No Atlas URI was provided, so nothing in this project has been tested against Atlas. Never commit a real URI.

## Databases (keep them separate)

| Name | Use |
|---|---|
| `jnpg_dev` | Local development |
| `jnpg_test_smoke` | Automated tests (`npm test` **drops this database** at start and end) |
| `jnpg_prod` | Production only (later, after approval) |

The app needs a **replica set**, because the seed uses transactions. Atlas clusters, including the free M0 tier, are replica sets.

## Option A — MongoDB Atlas (recommended by the course, M0 free)

1. In Atlas, create a project and an **M0** cluster.
2. **Database Access:** create a user for the app with the *readWrite* role on `jnpg_dev` (and `jnpg_test_smoke` if you run tests there). Use a generated password.
3. **Network Access:** add your current IP. Avoid `0.0.0.0/0`.
4. **Connect → Drivers:** copy the `mongodb+srv://…` string.
5. Put it in `.env` (not in `.env.example`):
   ```
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster-host>/?retryWrites=true&w=majority
   MONGODB_DB_NAME=jnpg_dev
   ```
6. Run:
   ```
   npm run seed
   npm run images:import
   npm start
   ```
   Then open http://localhost:4000/api/health. It should show `"db":"up"`.

## Option B — Local replica set (Docker)

```
docker run -d --name jnpg-mongo -p 127.0.0.1:27017:27017 mongo:8 --replSet rs0 --bind_ip_all
docker exec jnpg-mongo mongosh --quiet --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'localhost:27017'}]})"
```

Keep the default `MONGODB_URI` from `.env.example`.

## What the scripts do

- **`npm run seed`** upserts 5 categories, 30 products and 1 promotion with `$setOnInsert`.
  - Rerunning creates no duplicates and never changes or deletes existing documents.
  - Each product insert and its category counter update run in one transaction.
- **`npm run images:import [folder]`** reads `assets/seed-images/` and stores each image once in GridFS bucket `images` (keyed by `metadata.sourceKey`).
  - It links the image to the product or promotion only while `imageFileId` is still `null`.
  - It never deletes anything.
  - It accepts JPEG, PNG and WebP only (checked by magic bytes), maximum 5 MB.

## Check in Compass or mongosh

- **Collections:** `categories`, `products`, `promotions`, `images.files`, `images.chunks`.
- **Expected counts after both scripts:**
  - `products`: 30
  - `categories`: 5
  - `promotions`: 1
  - `images.files`: 26 (25 product images plus 1 promotion)
