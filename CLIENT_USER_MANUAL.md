# Dr. Venky's Pet Store — Client User Manual & Credentials Guide

**Live Application:** https://drvencystore.vercel.app

---

## 1. Test Credentials & Portal Access (UAT)

All accounts below are verified against the live deployment.

**Shared UAT Password:** `Venky@2026`

| Role | Name | Email | Phone | Max Discount | Primary Portals |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Owner / Super Admin** | Dr. Venky (Owner) | `admin@drvenkyspetstore.com` | `+917386090707` | 50% | `/admin`, `/pos`, `/inventory`, `/account` |
| **Store Manager** | Suresh Reddy | `manager@drvenkyspetstore.com` | `+917386090708` | 20% | `/admin`, `/pos`, `/inventory`, `/account` |
| **POS Cashier** | Anitha Rao | `cashier@drvenkyspetstore.com` | `+917386090709` | 5% | `/pos`, `/account` |
| **Inventory Manager** | Kiran Kumar | `inventory@drvenkyspetstore.com` | `+917386090710` | 0% | `/inventory`, `/account` |
| **Customer** | Priya Sharma | `customer@drvenkyspetstore.com` | `+919876543210` | 0% | `/account`, `/shop`, `/cart`, `/checkout` |

### How to Sign In
- **Customer & General Login (`/account`):** https://drvencystore.vercel.app/account
  - Sign in with any customer or staff email & password above (including **Store Manager** `manager@drvenkyspetstore.com`), or create a new customer account using the **Register** tab.
- **Admin Console (`/admin`):** https://drvencystore.vercel.app/admin — sign in with an **Owner / Super Admin** or **Store Manager** email and password.
- **Retail POS (`/pos`):** https://drvencystore.vercel.app/pos — sign in with a **Cashier**, **Store Manager**, or **Admin** email and password.
- **Inventory Management (`/inventory`):** https://drvencystore.vercel.app/inventory — sign in with an **Inventory Manager**, **Store Manager**, or **Admin** email and password.

---

## 2. Storefront Guide (Customer Experience)

1. **Browse & Discover:**
   - **Home (`/`):** Featured products, vet-recommended picks, pet-type quick filters (Dog, Cat, Bird), and brand highlights.
   - **Shop (`/shop`):** Filter catalog by pet type, category, brand, and sort order.
   - **Brands (`/brands`):** Browse all stocked brands.
   - **Product Details (`/product/[slug]`):** Select pack size/variant, view ingredients & feeding guide, add to Cart, Wishlist (`/wishlist`), or Compare (`/compare`).
2. **Cart & Checkout:**
   - **Cart (`/cart`):** Adjust item quantities or remove items.
   - **Checkout (`/checkout`):** Enter delivery address/pincode (or choose store pickup), apply coupon codes, and place an order.
3. **Customer Account (`/account`):**
   - View order history, manage pet profiles, and track order statuses.
4. **Content & Support Pages:**
   - **Vet Care Blogs (`/blogs`)**, **FAQs (`/faqs`)**, **About Us (`/about-us`)**, **Contact Us (`/contact-us`)**, plus **Shipping Policy**, **Returns & Refunds**, **Privacy Policy**, and **Terms & Conditions**.

---

## 3. Retail POS Guide (`/pos`)

Designed for in-store billing by Cashiers, Store Managers, and Admins:
1. **Open Shift:** Click **Open Shift** in the top bar and enter the opening cash drawer balance.
2. **Add Items:** Search products (shortcut `F2`) or scan/enter barcodes to add variants to the active bill.
3. **Hold & Recall Bills:** Use **Hold Bill** to park a customer's cart mid-transaction and recall it later.
4. **Checkout & Split Payments:** Complete payment via Cash, UPI, Card, or **Split Payment** (e.g., partial Cash + partial UPI). Stock is deducted automatically using **FEFO** (First-Expired, First-Out).
5. **Cash Movements & Close Shift:** Record cash drawer expenses/withdrawals during the shift, then click **Close Shift** at end-of-day to reconcile expected vs. actual cash.

---

## 4. Inventory Management Guide (`/inventory`)

Designed for Inventory Managers, Store Managers, and Admins:
1. **FEFO Batches & Expiry (`FEFO Batches & Expiry` tab):**
   - Monitor batch-level stock quantities and filter by expiry window (e.g., expiring soon vs. expired).
2. **Stock Adjustments:**
   - Record manual stock-in/stock-out adjustments with batch and expiry date tracking.
3. **Goods Received Notes (`Receive Stock (GRN)` tab):**
   - Receive supplier deliveries against purchase orders or direct GRNs, capturing batch numbers, expiry dates, and unit costs.

---

## 5. Admin Console Guide (`/admin`)

Accessible to **Owner / Super Admin** and **Store Manager** roles:
- **Overview:** Store revenue, order counts, low-stock/expiry alerts, and analytics charts.
- **Products & CSV:** Create/edit products and variants, or bulk import/export catalog CSVs.
- **FEFO Inventory:** Quick view of batch stock and expiry alerts.
- **Suppliers & PO:** Manage vendors, create Purchase Orders (PO), and track supplier payments.
- **Orders:** View online/POS/WhatsApp orders, update fulfillment statuses, and process returns.
- **CRM & Marketing:** View customer profiles, lifetime value, segments, and promotional coupons.
- **100% Website CMS:** Manage homepage banners, CMS pages, blogs, FAQs, and Razorpay payment gateway settings.
- **RBAC & Audit:** View staff roles, permissions, and system audit logs.

---

## 6. Important UAT & Go-Live Notes

- **Current UAT Database (`USE_PGLITE`):** The live preview currently uses an ephemeral embedded database. Newly created orders, stock edits, or registered accounts may reset when the serverless instance restarts.
- **Before Production Go-Live:**
  1. Replace `USE_PGLITE` with your Supabase `DATABASE_URL` in Vercel **Settings → Environment Variables**.
  2. Change all `Venky@2026` passwords to unique, strong passwords.
  3. Remove the one-click demo login buttons from `/admin`, `/pos`, `/inventory`, and pre-filled credentials on `/account`.
