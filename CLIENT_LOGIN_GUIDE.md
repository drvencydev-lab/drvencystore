# Dr. Venky's Pet Store — Client UAT & Login Guide

**Live Storefront URL:** https://drvencystore.vercel.app

---

## 1. Test Accounts (UAT)

All test accounts below have been verified against the live deployment (`HTTP 201` login, `HTTP 200` `/api/v1/auth/me`, and role-based access enforcement).

**Shared Password for all UAT accounts:** `Venky@2026`

| Role | Name | Email | Phone | Max Discount | Primary Portals |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Owner / Super Admin** | Dr. Venky (Owner) | `admin@drvenkyspetstore.com` | `+917386090707` | 50% | `/admin`, `/pos`, `/inventory`, `/account` |
| **Store Manager** | Suresh Reddy | `manager@drvenkyspetstore.com` | `+917386090708` | 20% | `/admin`, `/pos`, `/inventory`, `/account` |
| **POS Cashier** | Anitha Rao | `cashier@drvenkyspetstore.com` | `+917386090709` | 5% | `/pos`, `/account` |
| **Inventory Manager** | Kiran Kumar | `inventory@drvenkyspetstore.com` | `+917386090710` | 0% | `/inventory`, `/account` |
| **Customer** | Priya Sharma | `customer@drvenkyspetstore.com` | `+919876543210` | 0% | `/account`, `/shop`, `/cart`, `/checkout` |

---

## 2. Portal URLs & How to Sign In

- **Customer Account & General Login:** https://drvencystore.vercel.app/account
  - Pre-filled with the Customer demo account (`customer@drvenkyspetstore.com`), or enter any email/password above (including **Store Manager** `manager@drvenkyspetstore.com`) and then navigate to `/admin`, `/pos`, or `/inventory`.
  - Also supports new customer sign-up via the **Register** tab.
- **Admin Console:** https://drvencystore.vercel.app/admin
  - Includes a one-click **Owner / Super Admin** sign-in button for UAT.
- **Retail POS:** https://drvencystore.vercel.app/pos
  - Includes one-click sign-in buttons for **Cashier** and **Admin**.
- **Inventory & FEFO Management:** https://drvencystore.vercel.app/inventory
  - Includes one-click sign-in buttons for **Inventory Manager** and **Admin**.

---

## 3. Important Notes for Testing

- **UAT Database Mode:** The preview/UAT deployment currently runs on an embedded in-memory/ephemeral database (`USE_PGLITE`). New orders, stock updates, or newly registered accounts may reset when the serverless instance restarts.
- **Before Production Go-Live:**
  1. Replace `USE_PGLITE` with your Supabase `DATABASE_URL` in Vercel environment variables for persistent storage.
  2. Change all default `Venky@2026` passwords to strong, unique passwords per staff member.
  3. Remove the one-click demo login buttons from `/admin`, `/pos`, `/inventory`, and the pre-filled demo credentials on `/account`.
