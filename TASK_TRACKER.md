# Dr. Venky's Pet Store — Internal Task Tracker

Last updated: 2026-12-08

## Status Legend
- `[x]` Completed

## Phases
- [x] **Phase 0: Discovery, Assets, Brand & Competitor Analysis** (`BRAND_GUIDELINES.md`, `SEO_COMPETITOR_GAP_ANALYSIS.md`, `MEMORY.md`, scraped 50 brands & product data from `drvenkyspetstore.com`)
- [x] **Phase 1: Architecture & Database Design** (`supabase/migrations/001_initial_schema.sql`, `002_rls_and_functions.sql`)
- [x] **Phase 2: Authentication, Roles & Permissions (10 Roles)** (`apps/api/src/modules/auth/auth.controller.ts`, `apps/api/src/common/auth.guard.ts`)
- [x] **Phase 3: Product Catalogue & Inventory Engine** (FEFO batches, expiry alerts, CSV import/export, barcode lookup)
- [x] **Phase 4: Retail POS** (`apps/api/src/modules/pos/pos.controller.ts`, `apps/web/src/app/pos/page.tsx`)
- [x] **Phase 5: Supplier & Procurement Management** (`apps/api/src/modules/procurement/procurement.controller.ts`)
- [x] **Phase 6: E-Commerce Storefront & 100% Admin CMS** (`apps/web/src/app/page.tsx`, `apps/web/src/app/admin/page.tsx`)
- [x] **Phase 7: Checkout, Razorpay Payments & Delivery** (`apps/api/src/modules/orders/orders.controller.ts`, `apps/web/src/app/checkout/page.tsx`)
- [x] **Phase 8: POS & E-Commerce Synchronisation** (Atomic `reserve_variant_stock`, `release_order_reservations`, `commit_stock_fefo`)
- [x] **Phase 9: CRM, Pet Profiles & Marketing Automation** (`apps/api/src/modules/crm/crm.controller.ts`)
- [x] **Phase 10: AI Shopping Assistant** (`apps/api/src/modules/ai/ai.controller.ts`, `apps/web/src/components/AiAssistantWidget.tsx`)
- [x] **Phase 11: PWA & Mobile-Native Experience** (`manifest.webmanifest`, `sw.js`, `offline.html`, `MobileBottomNav.tsx`)
- [x] **Phase 12: SEO/GEO/AEO, Security & End-to-End Testing** (`sitemap.ts`, `robots.ts`, JSON-LD, `apps/api/test/retail-e2e.test.mjs` 5/5 passing)
- [x] **Phase 13: Client UAT — POS Reliability, Printer Auto-Detect, Catalog Cleanup & Storefront UX** (`2027-01-02`)
  - [x] Fixed POS 500 errors on cold start by reconciling stale JWT `sub`, `customerId`, and `shiftId` (`auth.guard.ts`, `pos.controller.ts`)
  - [x] Client-side **Detect My Printer** modal supporting WebUSB ESC/POS thermal printers, Bluetooth/Serial printers, System/Browser printing, `80mm`/`58mm`/`A4` paper sizes, Test Print & Auto-Print (`pos-printer.ts`, `GET /api/v1/pos/printers`)
  - [x] POS upgrades: UPI/Card **UTR & Auth Reference** capture + receipt printing, **ESC/POS Cash Drawer Auto-Open** (`ESC p 0 25 250`) + manual Open Drawer button, and **Camera Barcode Scanner** (`BarcodeDetector`)
  - [x] Admin Product Master: **Opening Stock (Units)** on product creation (immediately billable in POS), per-row **Delete / Smart Archive**, one-click **Clear Dummy (15)** sample cleanup, and realtime SSE POS catalog sync
  - [x] Storefront UX & Interactive Customer Portal: Navbar search auto-close, Shop Category filter + Sort reset, PDP savings badge / Wishlist / Add-to-Cart toast / `Esc` lightbox close, Checkout address preservation + live Pincode ETA + rich confirmation, compact floating widgets, and `/account` Invoice modal, 1-Click Reorder & self-serve Add Pet
- [x] **Phase 14: POS Bill History, Edit Existing Bill, Safe Held Bills, POS Customers Tab & CA-Ready GST Filing** (`2027-01-02`)
  - [x] **Searchable POS Bill History** (`GET /api/v1/pos/bills`) with Today / Yesterday / Last 7 Days / All filters, item previews, payment breakdown, Reprint, Edit Bill & Return actions
  - [x] **Edit / Exchange Existing Bill** (`POST /api/v1/pos/bills/:id/edit`) with atomic FEFO stock restock/deduction, live Collect Balance / Refund Difference / Even Exchange settlement, audit logging & `EDITED` badge
  - [x] **Upgraded Held Bills Flow**: Amber `Held (N)` header badge, customer + phone + item preview + ₹ total cards, detailed Held Bills modal, and **Safe Auto-Hold Switch** (automatically holds active bill before resuming another)
  - [x] **POS Customers Directory Tab**: Searchable customer list with pets, spend, bills, store credit, 1-click **Select for Bill**, **Bills** history filter, and instant phone/name auto-suggestion
  - [x] **Live Store Sales & Payment Mode Reports** (`GET /api/v1/analytics/sales-report`) in both **Admin Dashboard** and **POS** showing completed sales, held/suspended bills, UPI/Cash/Card transaction counts & totals, and CSV export
  - [x] **CA-Ready GST Filing Report (GSTR-1 / GSTR-3B / HSN Table-12)** (`GET /api/v1/analytics/gst-report`) with monthly selector, Taxable Value, CGST/SGST/IGST breakup, HSN Summary table, and one-click CSV exports (Sales Register, HSN Summary, Credit Notes)
- [ ] **Phase 15: Pre-Production Go-Live Checklist (Client Action / Future Roadmap)**
  - [ ] Switch Vercel `USE_PGLITE` to persistent Supabase PostgreSQL `DATABASE_URL`
  - [ ] Update default UAT passwords & configure live Razorpay keys in Admin → Settings
  - [ ] Optional future enhancements: Customer Loyalty Points engine, Custom thermal receipt footer editor, Automated SMS/Email digital receipts, Customer-facing pole/tablet display
