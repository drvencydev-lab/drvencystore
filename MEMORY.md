# Dr. Venky's Pet Store — Internal Engineering Memory

## Business & Identity
- **Legal/Brand Name**: Dr. Venky's Pet Store (affiliated with Dr. Venky's Animal Hospital)
- **Existing Site**: https://drvenkyspetstore.com/ (Next.js storefront, `api.drvenkyspetstore.com`, `drvenkys.b-cdn.net` CDN)
- **Physical Address**: Above Dwaraka Honda Showroom, Sun City, Hydershakote, Bandlaguda Jagir, Hyderabad, Telangana 500091, India
- **Hours**: Daily 9:00 AM – 9:00 PM IST
- **Phone / WhatsApp**: +91 73860 90707
- **Email**: info@drvenkyspetstore.com
- **Instagram**: @drvenkyspetstore_
- **Shipping Policy (Observed)**: Pan-India 25,000+ pin codes; Free shipping >= ₹999, ₹49 flat below ₹999; Same-day dispatch before 2:00 PM IST.

## Brand Assets & Palette (Extracted from Uploaded Logo & Favicon)
- **Original Assets**: `assets/brand/favicon-mark.png`, `assets/brand/logo-full.jpg` (DO NOT MODIFY)
- **Vet Green**: `#079501`
- **Pet Blue**: `#0173C0`
- **Warm Orange**: `#FD7101`
- **Deep Ink**: `#0F172A`

## Architecture Decisions
- **Monorepo**: `apps/web` (Next.js 15 App Router + Tailwind CSS + shadcn/ui + PWA) & `apps/api` (NestJS Modular Monolith + Swagger) & `supabase/migrations/` (PostgreSQL + RLS + atomic stored functions).
- **Database**: PostgreSQL / Supabase. In local dev without Docker/system Postgres, `apps/api` supports `@electric-sql/pglite` running the exact same PostgreSQL migrations in `./data/pgdata`, and seamlessly switches to `DATABASE_URL` (Supabase PostgreSQL) in production.
- **Shared Inventory Model**: Single `products`, `product_variants`, `inventory_batches`, `stock_reservations`, and `stock_movements` tables shared across Storefront, POS, WhatsApp/Admin orders. Atomic `FOR UPDATE` locking + idempotency keys prevent overselling.
- **Hospital Boundary**: Separate retail database; hospital integration gateway (`/api/v1/hospital-gateway/*`) only exposes referral links, appointment links, approved store product links, and aggregate org-level metrics — NEVER clinical records or prescriptions.
- **Tax & Compliance**: Configurable tax rules per store/product (never hardcode GST rates or assume registration).
