# Dr. Venky's Pet Store — Brand Guidelines

## 1. Brand Essence
Dr. Venky's Pet Store bridges **clinical veterinary trust** (backed by Dr. Venky's Animal Hospital in Hyderabad) with **warm, joyful everyday pet parenting**. Every touchpoint—from the public e-commerce PWA to the in-store POS counter and printed invoice—must feel authoritative yet approachable, clean, fast, and unmistakably Dr. Venky's.

## 2. Logo & Favicon Usage
- **Primary Mark (`favicon-mark.png`)**: Circular green care-hand cradling a blue dog and orange cat beneath a green veterinary cross. Used for PWA icons, browser favicon, compact mobile headers, and POS badge.
- **Full Lockup (`logo-full.jpg`)**: Wordmark paired with the circular mark. Used in desktop navigation, footer, A4/thermal receipts, and About pages.
- **Strict Rule**: Never alter proportions, recolor, rotate, add drop-shadows over, or crop the original logo assets. Maintain minimum clear space equal to 25% of the mark's width around the logo.

## 3. Color System (Derived Directly from Official Logo)
| Token | Hex | Usage |
|---|---|---|
| `--brand-green` | `#079501` | Primary trust CTA, vet-verified badges, stock-in-store indicators, POS "Complete Sale" |
| `--brand-green-dark` | `#057401` | Hover states for primary green actions |
| `--brand-green-soft` | `#ECFDF0` | Vet-recommended callouts, verified nutrition pills |
| `--brand-blue` | `#0173C0` | Navigation highlights, dog category accents, info banners, links |
| `--brand-blue-soft` | `#EFF7FF` | Clinical/nutritional spec tables, secondary badges |
| `--brand-orange` | `#FD7101` | Offers, discount badges, cart badge, cat category accents, urgency pills |
| `--brand-orange-soft` | `#FFF4EC` | Flash deal strips, coupon highlights |
| `--ink-900` | `#0F172A` | Primary headings and body text |
| `--ink-600` | `#475569` | Secondary descriptions, metadata |
| `--surface-0` | `#FFFFFF` | Cards, modals, product tiles |
| `--surface-50` | `#F8FAFC` | Page canvas, POS workspace background |
| `--border-200` | `#E2E8F0` | Subtle 1px structural borders |

## 4. Typography
- **Display / Headings**: `Plus Jakarta Sans` (600, 700, 800) — friendly, geometric clarity.
- **Body / UI**: `Inter` (400, 500, 600) — high legibility at small mobile sizes and dense POS tables.
- **Numeric / POS / SKU**: `JetBrains Mono` or `tabular-nums` — aligned prices (`₹2,711.50`), barcodes, invoice numbers, and stock counts.

## 5. UI & Component Standards
- **Component Library**: Tailwind CSS + Radix UI / shadcn/ui primitives + Lucide React icons + Recharts (for Admin Analytics).
- **Storefront Vibe**: Clean editorial e-commerce with Amazon-grade speed (instant search autocomplete, 1-tap variant pills, sticky mobile bottom bar, native-feeling PWA transitions).
- **POS Vibe**: High-contrast, zero-clutter counter interface with >= 44px touch targets, keyboard shortcuts (`F2` search, `F4` hold, `F8` checkout), and instant barcode focus.
