# Deployment, Supabase Migration & Backup Guide

## 1. Brand Assets Setup
Copy the original unmodified logo and favicon into `apps/web/public/brand/`:
```bash
mkdir -p apps/web/public/brand
cp assets/brand/favicon-mark.png apps/web/public/brand/favicon-mark.png
cp assets/brand/logo-full.jpg apps/web/public/brand/logo-full.jpg
```

## 2. Database & Supabase Setup
1. Create a dedicated Supabase project for **Dr. Venky's Pet Store** (separate from Dr. Venky's Animal Hospital).
2. Apply migrations in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_functions.sql`
3. Set `DATABASE_URL` in `apps/api/.env` (and remove `USE_PGLITE=true`).

## 3. Running Locally
```bash
npm install
npm run dev:api   # NestJS API + Swagger on http://localhost:4000/api/docs
npm run dev:web   # Next.js Storefront, PWA, POS (/pos) & Admin (/admin) on http://localhost:3000
```

## 4. Backup & Recovery
- **Daily Automated Backups**: Enable Supabase Point-in-Time Recovery (PITR) or schedule `pg_dump --format=custom --no-owner "$DATABASE_URL" > backup_$(date +%F).dump`.
- **Verification**: Restore weekly into a staging database and verify `orders`, `inventory_batches`, and `stock_movements` row counts.
- **Hospital Boundary**: Never merge or replicate clinical/hospital tables into the retail database.
