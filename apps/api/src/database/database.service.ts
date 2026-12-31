import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { PGlite } from '@electric-sql/pglite';
import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcryptjs';
import { SEED_BRANDS, SEED_PRODUCTS } from './seed-catalog';
import { seedTaxonomyAndBackfill } from './seed-taxonomy';

export interface DbClient {
  query: <T = any>(sql: string, params?: any[]) => Promise<{ rows: T[]; rowCount: number }>;
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy, DbClient {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: Pool | null = null;
  private pglite: PGlite | null = null;

  async onModuleInit() {
    const dbUrl = process.env.DATABASE_URL;
    if (dbUrl && !process.env.USE_PGLITE) {
      this.logger.log('Connecting to external PostgreSQL / Supabase...');
      this.pool = new Pool({
        connectionString: dbUrl,
        ssl: dbUrl.includes('supabase.co') ? { rejectUnauthorized: false } : undefined,
      });
      await this.pool.query('SELECT 1');
    } else {
      const defaultDir = process.env.VERCEL ? '/tmp/pgdata' : path.resolve(process.cwd(), 'data/pgdata');
      const dataDir = process.env.PGLITE_DATA_DIR || defaultDir;
      fs.mkdirSync(dataDir, { recursive: true });
      this.logger.log(`Booting embedded PostgreSQL (PGlite) at ${dataDir}...`);
      this.pglite = new PGlite(dataDir);
      await this.pglite.waitReady;
    }

    await this.runMigrations();
    await this.seedInitialData();
    await this.ensureTaxonomyAndMasterSeed();
  }

  async onModuleDestroy() {
    if (this.pool) await this.pool.end();
    if (this.pglite) await this.pglite.close();
  }

  async query<T = any>(sql: string, params: any[] = []): Promise<{ rows: T[]; rowCount: number }> {
    if (this.pool) {
      const res = await this.pool.query(sql, params);
      return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
    }
    if (this.pglite) {
      const res = await this.pglite.query<T>(sql, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    }
    throw new Error('Database not initialized');
  }

  async transaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
    if (this.pool) {
      const client: PoolClient = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const wrapped: DbClient = {
          query: async (sql, params = []) => {
            const res = await client.query(sql, params);
            return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
          },
        };
        const result = await fn(wrapped);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
    if (this.pglite) {
      return this.pglite.transaction(async (tx) => {
        const wrapped: DbClient = {
          query: async <R = any>(sql: string, params: any[] = []) => {
            const res = await tx.query<R>(sql, params);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          },
        };
        return fn(wrapped);
      });
    }
    throw new Error('Database not initialized');
  }

  private async execSqlFile(filePath: string) {
    if (!fs.existsSync(filePath)) return;
    const sql = fs.readFileSync(filePath, 'utf-8');
    if (this.pool) {
      await this.pool.query(sql);
    } else if (this.pglite) {
      await this.pglite.exec(sql);
    }
  }

  private async runMigrations() {
    // Check if schema already exists
    const check = await this.query<{ exists: boolean }>(
      `SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'store_settings') AS exists`,
    );
    if (check.rows[0]?.exists) {
      // Ensure Razorpay columns exist on existing local DBs
      await this.query(`
        ALTER TABLE store_settings
          ADD COLUMN IF NOT EXISTS razorpay_enabled BOOLEAN NOT NULL DEFAULT FALSE,
          ADD COLUMN IF NOT EXISTS razorpay_mode TEXT NOT NULL DEFAULT 'test',
          ADD COLUMN IF NOT EXISTS razorpay_key_id TEXT,
          ADD COLUMN IF NOT EXISTS razorpay_key_secret TEXT,
          ADD COLUMN IF NOT EXISTS razorpay_webhook_secret TEXT,
          ADD COLUMN IF NOT EXISTS instagram_handle TEXT DEFAULT '@drvenkyspetstore_',
          ADD COLUMN IF NOT EXISTS facebook_page_url TEXT DEFAULT 'https://facebook.com',
          ADD COLUMN IF NOT EXISTS youtube_url TEXT DEFAULT '',
          ADD COLUMN IF NOT EXISTS google_analytics_id TEXT DEFAULT '',
          ADD COLUMN IF NOT EXISTS gtm_id TEXT DEFAULT '',
          ADD COLUMN IF NOT EXISTS meta_pixel_id TEXT DEFAULT '',
          ADD COLUMN IF NOT EXISTS hospital_portal_url TEXT DEFAULT 'https://drvenkysanimalhospital.com/',
          ADD COLUMN IF NOT EXISTS whatsapp_api_enabled BOOLEAN DEFAULT TRUE,
          ADD COLUMN IF NOT EXISTS pos_pwa_enabled BOOLEAN DEFAULT TRUE
      `);
      // Sync genuine per-product images only (do not pad single-image products with other products' images)
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1794985042107_354062.webp","https://drvenkys.b-cdn.net/uploads/products/1794985042744_121957.webp"]'::jsonb WHERE sku = 'DV-1001'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1794985042107_354062.webp"]'::jsonb WHERE sku = 'DV-1002'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1794985042744_121957.webp"]'::jsonb WHERE sku = 'DV-1003'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1787119446384_176454.webp","https://drvenkys.b-cdn.net/uploads/products/1787119446950_569645.webp"]'::jsonb WHERE sku = 'DV-1004'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1784202797495_167275.webp","https://drvenkys.b-cdn.net/uploads/products/1784202798193_950240.webp"]'::jsonb WHERE sku = 'DV-1005'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1782213595364_668287.webp","https://drvenkys.b-cdn.net/uploads/products/1782213596089_23066.webp"]'::jsonb WHERE sku = 'DV-1006'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1796126484524_669788.webp","https://drvenkys.b-cdn.net/uploads/products/1796126485315_161472.webp"]'::jsonb WHERE sku = 'DV-1007'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1782213189125_551860.webp"]'::jsonb WHERE sku = 'DV-1008'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1772261357353_277131.webp","https://drvenkys.b-cdn.net/uploads/products/1772261358104_868857.webp"]'::jsonb WHERE sku = 'DV-1009'`);
      await this.query(`UPDATE products SET images = '["/images/bird-food.jpg"]'::jsonb WHERE sku = 'DV-1010'`);
      await this.query(`UPDATE categories SET is_active = FALSE WHERE slug = 'bird-food'`);
      await this.query(`UPDATE products SET images = '["/images/pet-bed.jpg"]'::jsonb WHERE sku = 'DV-1011'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1789568440677_357345.webp"]'::jsonb WHERE sku = 'DV-1012'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1793798449892_666315.webp"]'::jsonb WHERE sku = 'DV-1013'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1775737128054_389997.webp","https://drvenkys.b-cdn.net/uploads/products/1775737128441_321331.webp"]'::jsonb WHERE sku = 'DV-1014'`);
      await this.query(`UPDATE products SET images = '["https://drvenkys.b-cdn.net/uploads/products/1771479683253_772298.webp"]'::jsonb WHERE sku = 'DV-1015'`);

      // Ensure 003 catalogue master & ERP migration is applied on existing databases
      const has003 = await this.query<{ exists: boolean }>(
        `SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'menu_collections') AS exists`,
      );
      if (!has003.rows[0]?.exists) {
        const candidates003 = [
          path.resolve(__dirname, 'migrations/003_catalogue_master_and_erp.sql'),
          path.resolve(process.cwd(), 'dist/database/migrations/003_catalogue_master_and_erp.sql'),
          path.resolve(process.cwd(), 'src/database/migrations/003_catalogue_master_and_erp.sql'),
          path.resolve(process.cwd(), '../../supabase/migrations/003_catalogue_master_and_erp.sql'),
          path.resolve(process.cwd(), 'supabase/migrations/003_catalogue_master_and_erp.sql'),
        ];
        const mig003 = candidates003.find((p) => fs.existsSync(p));
        if (mig003) {
          this.logger.log('Applying migration 003_catalogue_master_and_erp.sql...');
          await this.execSqlFile(mig003);
        }
      }

      this.logger.log('Database schema already initialized.');
      return;
    }

    const candidates = [
      path.resolve(__dirname, 'migrations'),
      path.resolve(process.cwd(), 'dist/database/migrations'),
      path.resolve(process.cwd(), 'src/database/migrations'),
      path.resolve(process.cwd(), '../../supabase/migrations'),
      path.resolve(process.cwd(), 'supabase/migrations'),
    ];
    const migDir = candidates.find((d) => fs.existsSync(d));
    if (!migDir) {
      this.logger.warn('Migrations directory not found.');
      return;
    }

    const files = fs.readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
    for (const f of files) {
      this.logger.log(`Applying migration ${f}...`);
      await this.execSqlFile(path.join(migDir, f));
    }
  }

  private async seedInitialData() {
    const { rows } = await this.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM roles');
    if (Number(rows[0]?.count || 0) > 0) return;

    this.logger.log('Seeding roles, store settings, catalog, POS & CMS defaults...');

    // 1. Store settings & invoice sequences & tax rules
    await this.query(`INSERT INTO store_settings (store_code) VALUES ('HYD-MAIN') ON CONFLICT DO NOTHING`);
    await this.query(`
      INSERT INTO invoice_sequences (prefix, current_number, fiscal_year) VALUES
        ('DVPS', 1001, '2026-27'),
        ('POS', 5001, '2026-27'),
        ('PO', 2001, '2026-27'),
        ('GRN', 3001, '2026-27'),
        ('RET', 4001, '2026-27')
      ON CONFLICT DO NOTHING
    `);
    await this.query(`
      INSERT INTO tax_rules (name, code, rate_percent, is_inclusive, is_active, applies_only_when_registered) VALUES
        ('Standard Exempt / Unregistered', 'EXEMPT', 0.00, TRUE, TRUE, FALSE),
        ('Pet Food Standard (Configurable)', 'PET-FOOD-18', 18.00, TRUE, TRUE, TRUE),
        ('Vet Essentials (Configurable)', 'VET-5', 5.00, TRUE, TRUE, TRUE),
        ('Accessories & Grooming (Configurable)', 'ACC-18', 18.00, TRUE, TRUE, TRUE)
      ON CONFLICT DO NOTHING
    `);

    // 2. Delivery zones (Hyderabad local + Nationwide)
    await this.query(`
      INSERT INTO delivery_zones (zone_name, zone_type, pincodes, radius_km, delivery_charge, free_above, same_day_eligible, store_pickup_eligible, estimated_days_min, estimated_days_max) VALUES
        ('Hyderabad South & West (Sun City, Bandlaguda, Attapur, Banjara Hills)', 'local_hyderabad', ARRAY['500091','500086','500048','500008','500034','500089','500081','500032','500075'], 15.0, 49.00, 999.00, TRUE, TRUE, 0, 1),
        ('Greater Hyderabad Metro', 'local_hyderabad', ARRAY['500001','500003','500016','500018','500028','500033','500038','500072','500082','500084'], 30.0, 49.00, 999.00, TRUE, TRUE, 1, 2),
        ('Pan-India Courier Network (25,000+ Pincodes)', 'nationwide', ARRAY[]::text[], NULL, 49.00, 999.00, FALSE, FALSE, 2, 6)
    `);

    // 3. 10 RBAC Roles & Permissions
    const rolesData = [
      ['super_admin', 'Super Admin', 'Full unrestricted system access', true],
      ['business_owner', 'Business Owner', 'Executive analytics, financials, and full store control', true],
      ['store_manager', 'Store Manager', 'Supervises POS, inventory, orders, and staff', true],
      ['cashier', 'Cashier', 'POS billing, shift open/close, permitted returns', true],
      ['inventory_manager', 'Inventory Manager', 'Stock, batches, FEFO expiry, adjustments, transfers', true],
      ['purchase_manager', 'Purchase Manager', 'Suppliers, POs, GRNs, purchase returns', true],
      ['order_manager', 'Order Manager', 'Online orders, packing, dispatch, shipping', true],
      ['marketing_manager', 'Marketing Manager', 'CMS banners, blogs, coupons, campaigns', true],
      ['accountant', 'Accountant', 'Financial reports, tax rules, supplier payments, reconciliation', true],
      ['customer', 'Customer', 'Public storefront shopper with pet profiles', false],
    ] as const;

    for (const [slug, name, desc, isStaff] of rolesData) {
      await this.query(
        `INSERT INTO roles (slug, name, description, is_staff) VALUES ($1,$2,$3,$4) ON CONFLICT (slug) DO NOTHING`,
        [slug, name, desc, isStaff],
      );
    }

    const perms = [
      ['pos:bill', 'pos', 'Create POS bills and receipts'],
      ['pos:discount', 'pos', 'Apply custom POS discounts'],
      ['pos:refund', 'pos', 'Approve POS returns and refunds'],
      ['pos:shift', 'pos', 'Open and close cash register shifts'],
      ['catalog:write', 'catalog', 'Create, edit, import/export products'],
      ['inventory:write', 'inventory', 'Adjust stock, batches, and transfers'],
      ['procurement:write', 'procurement', 'Manage suppliers, POs, and GRNs'],
      ['orders:write', 'orders', 'Manage order fulfilment and shipping'],
      ['crm:read', 'crm', 'View customer profiles and pet records'],
      ['marketing:write', 'marketing', 'Manage coupons, CMS, and campaigns'],
      ['reports:finance', 'reports', 'View margins, valuations, and tax reports'],
      ['admin:rbac', 'admin', 'Manage staff users, roles, and store settings'],
    ];
    for (const [code, mod, desc] of perms) {
      await this.query(
        `INSERT INTO permissions (code, module, description) VALUES ($1,$2,$3) ON CONFLICT (code) DO NOTHING`,
        [code, mod, desc],
      );
    }

    // Default staff & demo customer users (password: Venky@2026)
    const passwordHash = await bcrypt.hash('Venky@2026', 10);
    const seedUsers = [
      { email: 'admin@drvenkyspetstore.com', phone: '+917386090707', name: 'Dr. Venky (Owner)', role: 'super_admin', maxDisc: 50 },
      { email: 'manager@drvenkyspetstore.com', phone: '+917386090708', name: 'Suresh Reddy (Store Manager)', role: 'store_manager', maxDisc: 20 },
      { email: 'cashier@drvenkyspetstore.com', phone: '+917386090709', name: 'Anitha Rao (POS Cashier)', role: 'cashier', maxDisc: 5 },
      { email: 'inventory@drvenkyspetstore.com', phone: '+917386090710', name: 'Kiran Kumar (Inventory)', role: 'inventory_manager', maxDisc: 0 },
      { email: 'customer@drvenkyspetstore.com', phone: '+919876543210', name: 'Priya Sharma', role: 'customer', maxDisc: 0 },
    ];

    for (const u of seedUsers) {
      const uRes = await this.query<{ id: string }>(
        `INSERT INTO users (email, phone, full_name, password_hash, max_discount_percent)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [u.email, u.phone, u.name, passwordHash, u.maxDisc],
      );
      const rRes = await this.query<{ id: string }>(`SELECT id FROM roles WHERE slug = $1`, [u.role]);
      if (uRes.rows[0] && rRes.rows[0]) {
        await this.query(
          `INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
          [uRes.rows[0].id, rRes.rows[0].id],
        );
      }
    }

    // 4. Categories (All required storefront categories)
    const cats = [
      ['Dog Food', 'dog-food', 'dog', 1, true],
      ['Cat Food', 'cat-food', 'cat', 2, true],
      ['Bird Food', 'bird-food', 'bird', 3, false],
      ['Veterinary Diets', 'veterinary-diets', 'all', 4, true],
      ['Treats & Chews', 'treats', 'all', 5, true],
      ['Grooming', 'grooming', 'all', 6, true],
      ['Healthcare & Supplements', 'healthcare', 'all', 7, true],
      ['Toys', 'toys', 'all', 8, true],
      ['Beds & Comfort', 'beds', 'all', 9, false],
      ['Collars & Leashes', 'collars-and-leashes', 'dog', 10, false],
      ['Accessories', 'accessories', 'all', 11, false],
    ] as const;

    const catMap = new Map<string, string>();
    for (const [name, slug, petType, sortOrder, featured] of cats) {
      const cRes = await this.query<{ id: string }>(
        `INSERT INTO categories (name, slug, pet_type, sort_order, is_featured)
         VALUES ($1,$2,$3,$4,$5) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [name, slug, petType, sortOrder, featured],
      );
      catMap.set(slug, cRes.rows[0].id);
    }

    // 5. Load real brands & products from seed JSON if present
    const seedFileCandidates = [
      path.resolve(process.cwd(), '../../data/seed/catalog_seed.json'),
      path.resolve(process.cwd(), 'data/seed/catalog_seed.json'),
    ];
    const seedPath = seedFileCandidates.find((p) => fs.existsSync(p));
    const brandMap = new Map<string, string>();
    const seed = seedPath
      ? JSON.parse(fs.readFileSync(seedPath, 'utf-8'))
      : { brands: SEED_BRANDS, products: SEED_PRODUCTS };

    if (seed) {
      for (const b of seed.brands || []) {
        const slug = b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const bRes = await this.query<{ id: string }>(
          `INSERT INTO brands (external_id, name, slug, logo_url, is_vet_trusted, is_featured)
           VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (slug) DO UPDATE SET logo_url = EXCLUDED.logo_url RETURNING id`,
          [b.id, b.name, slug, b.image, ['Royal Canin', 'VetLife', 'Farmina', 'Vetpro', 'VIRBAC', 'INTAS ANIMAL HEALTH', 'Purina', 'Pedigree Pro'].includes(b.name), true],
        );
        brandMap.set(b.name.toLowerCase(), bRes.rows[0].id);
      }

      for (let i = 0; i < (seed.products || []).length; i++) {
        const p = seed.products[i];
        const catId = catMap.get(p.categorySlug) || catMap.get('dog-food');
        const brandId = brandMap.get((p.brandName || '').toLowerCase()) || null;
        const prodRes = await this.query<{ id: string }>(
          `INSERT INTO products (
            sku, barcode, name, slug, brand_id, category_id, pet_type,
            short_description, description, specifications, ingredients, nutritional_info,
            feeding_guide, weight_grams, pack_size, images, purchase_price, selling_price,
            sale_price, is_expiry_tracked, is_vet_recommended, is_best_seller, is_featured,
            seo_title, seo_description
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25)
          ON CONFLICT (slug) DO NOTHING RETURNING id`,
          [
            p.sku,
            p.barcode,
            p.name,
            p.slug,
            brandId,
            catId,
            p.petType,
            p.shortDescription,
            p.description,
            JSON.stringify(p.specifications || {}),
            p.ingredients || '',
            JSON.stringify(p.nutritionalInfo || {}),
            p.feedingGuide || '',
            p.weightGrams || 1000,
            p.packSize || '1 kg',
            JSON.stringify(p.images || []),
            p.purchasePrice,
            p.sellingPrice,
            p.salePrice,
            p.isExpiryTracked ?? true,
            p.isVetRecommended ?? false,
            p.isBestSeller ?? (i < 12),
            p.isFeatured ?? (i < 16),
            `${p.name} | Buy Online at Dr. Venky's Pet Store India`,
            p.shortDescription,
          ],
        );
        if (!prodRes.rows[0]) continue;
        const productId = prodRes.rows[0].id;

        for (const v of p.variants || []) {
          const vRes = await this.query<{ id: string }>(
            `INSERT INTO product_variants (
              product_id, sku, barcode, variant_name, size_label, flavour_label,
              weight_grams, purchase_price, selling_price, sale_price, stock_on_hand, reorder_level, is_default
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
            [
              productId,
              v.sku,
              v.barcode,
              v.variantName,
              v.sizeLabel,
              v.flavourLabel || null,
              v.weightGrams || 1000,
              v.purchasePrice,
              v.sellingPrice,
              v.salePrice,
              v.stockOnHand ?? 25,
              5,
              v.isDefault ?? false,
            ],
          );
          if (vRes.rows[0]) {
            const expiryDate = new Date(Date.now() + (120 + (i % 8) * 45) * 86400000).toISOString().slice(0, 10);
            await this.query(
              `INSERT INTO inventory_batches (variant_id, batch_number, expiry_date, purchase_price, initial_qty, available_qty)
               VALUES ($1,$2,$3,$4,$5,$5) ON CONFLICT DO NOTHING`,
              [vRes.rows[0].id, `BATCH-${v.sku}-01`, p.isExpiryTracked ? expiryDate : null, v.purchasePrice, v.stockOnHand ?? 25],
            );
          }
        }
      }
    }

    // 6. Suppliers, Coupons, CMS Banners, Pages, Blogs & FAQs
    await this.query(`
      INSERT INTO suppliers (name, company_name, contact_person, phone, email, address, payment_terms) VALUES
        ('Royal Canin India Distributors', 'Mars Petcare / RC Hyd', 'Ramesh Gupta', '+91 98490 11223', 'orders@rc-dist.example', 'Kukatpally Industrial Estate, Hyderabad', 'Net 15'),
        ('Farmina & VetLife Telangana', 'Farmina Pet Foods India', 'Sandeep Kulkarni', '+91 98490 44556', 'hyd@farmina-dist.example', 'Balanagar, Hyderabad', 'Net 30'),
        ('Virbac & Intas Vet Pharma', 'Deccan Veterinary Agencies', 'Dr. Madhavi', '+91 98490 77889', 'sales@deccanvet.example', 'Narayanguda, Hyderabad', 'Net 30')
    `);

    await this.query(`
      INSERT INTO coupons (code, title, discount_type, discount_value, min_order_amount, max_discount_amount) VALUES
        ('VENKY10', '10% Off First Order', 'percent', 10.00, 799.00, 300.00),
        ('HYDPET150', 'Flat ₹150 Off Above ₹1,999', 'flat', 150.00, 1999.00, 150.00),
        ('VETCARE5', '5% Off Veterinary Diets', 'percent', 5.00, 1200.00, 250.00)
      ON CONFLICT DO NOTHING
    `);

    await this.query(`
      INSERT INTO cms_banners (title, subtitle, cta_label, cta_href, image_url, placement, sort_order) VALUES
        ('Veterinary-Curated Nutrition for Every Pet', '1,200+ authentic products backed by Dr. Venky''s Animal Hospital. Same-day Hyderabad dispatch before 2 PM.', 'Shop Vet Diets', '/veterinary-diets', 'https://drvenkys.b-cdn.net/uploads/carousels/1769271857826_750723.webp', 'hero', 1),
        ('Flat ₹150 Off Orders Above ₹1,999', 'Use code HYDPET150 at checkout. Free Pan-India shipping above ₹999.', 'Explore Offers', '/offers', 'https://drvenkys.b-cdn.net/uploads/products/1794985042107_354062.webp', 'promo', 2)
    `);

    await this.query(`
      INSERT INTO faqs (category, question, answer, sort_order) VALUES
        ('Delivery', 'Do you offer same-day delivery in Hyderabad?', 'Yes! Orders placed before 2:00 PM IST in eligible Hyderabad pincodes (including Sun City, Hydershakote, Bandlaguda Jagir, Attapur, and Banjara Hills) qualify for same-day dispatch, or free store pickup at our Hydershakote store.', 1),
        ('Shipping', 'What are your shipping charges across India?', 'Orders of ₹999 and above ship free across 25,000+ Indian pin codes. Orders below ₹999 have a flat ₹49 shipping fee.', 2),
        ('Authenticity', 'Are all veterinary diets and supplements 100% authentic?', 'Every product is sourced directly from authorised brand distributors and stored in temperature-controlled shelves with strict FEFO (First Expiry, First Out) batch tracking.', 3),
        ('Returns', 'What is your return and refund policy?', 'Unopened, sealed products in original packaging can be returned within 7 days of delivery. Refunds are processed to the original payment method or store credit.', 4)
    `);

    await this.query(`
      INSERT INTO blogs (slug, title, excerpt, content_markdown, author_name, is_vet_reviewed, pet_type, seo_title, seo_description) VALUES
        ('dog-food-buying-guide-india', 'Complete Dog Food Buying Guide for Indian Pet Parents', 'Learn how to choose breed-specific, life-stage, and veterinary-recommended dog food in India.', '## Choosing the Right Dog Food\n\nSelecting nutrition depends on life stage (puppy, adult, senior), breed size (mini, medium, maxi, giant), and activity level. Always check the guaranteed protein/fat analysis and transition gradually over 7 days.\n\n*Note: For skin allergies, renal care, or digestive disorders, consult a qualified veterinarian before starting a therapeutic diet.*', 'Dr. Venky''s Veterinary Editorial Team', TRUE, 'dog', 'Dog Food Buying Guide India | Dr. Venky''s Pet Store', 'Veterinary-reviewed guide to choosing dog food in India by breed size and life stage.'),
        ('cat-nutrition-wet-vs-dry-india', 'Cat Nutrition Guide: Wet vs Dry Food for Indoor Cats', 'Why hydration matters for felines and how to balance gravy pouches with complete dry kibble.', '## Balancing Wet and Dry Cat Food\n\nCats naturally have a low thirst drive. Combining complete dry kibble (such as Royal Canin Fit 32 or Farmina N&D) with moisture-rich wet food (Whiskas or Sheba pouches) supports urinary tract health and ideal weight.', 'Dr. Venky''s Veterinary Editorial Team', TRUE, 'cat', 'Cat Food Buying Guide India | Dr. Venky''s Pet Store', 'Learn how to balance wet and dry cat food for optimal feline hydration and nutrition.'),
        ('bird-care-supplies-budgies-cockatiels', 'Essential Bird Care Supplies for Budgies & Cockatiels', 'From balanced seed mixes and cuttlebone calcium to cage hygiene and enrichment toys.', '## Daily Nutrition for Companion Birds\n\nCompanion birds thrive on clean, dust-free seed and pellet blends supplemented with fresh greens, mineral blocks, and clean waterers.', 'Dr. Venky''s Veterinary Editorial Team', TRUE, 'bird', 'Bird Care Supplies Guide India | Dr. Venky''s Pet Store', 'Essential food, mineral supplements, and hygiene supplies for pet birds in India.')
      ON CONFLICT DO NOTHING
    `);

    // Demo customer + pet profile
    const custRes = await this.query<{ id: string }>(
      `INSERT INTO customers (full_name, phone, email, lifetime_value, order_count, segment)
       VALUES ('Priya Sharma', '+919876543210', 'customer@drvenkyspetstore.com', 4250.00, 3, 'repeat')
       ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name RETURNING id`,
    );
    if (custRes.rows[0]) {
      await this.query(
        `INSERT INTO pet_profiles (customer_id, pet_name, species, breed, age_months, gender, weight_kg, food_preferences, dietary_notes)
         VALUES ($1, 'Bruno', 'dog', 'Labrador Retriever', 24, 'male', 28.5, 'Chicken & Rice Kibble', 'Voluntary note: prefers large kibble')
         ON CONFLICT DO NOTHING`,
        [custRes.rows[0].id],
      );
    }

    this.logger.log('Initial seed completed.');
  }

  private async ensureTaxonomyAndMasterSeed() {
    try {
      await seedTaxonomyAndBackfill(this);
      this.logger.log('Taxonomy hierarchy, menu collections & product master verified.');
    } catch (err: any) {
      this.logger.error(`Taxonomy seed error: ${err?.message || err}`);
    }
  }
}
