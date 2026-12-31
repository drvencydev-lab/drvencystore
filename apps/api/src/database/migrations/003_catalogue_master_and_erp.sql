-- Dr. Venky's Pet Store — Integrated Catalogue & Product Master (13-Sheet Excel Spec)
-- Idempotent migration compatible with PostgreSQL 16/17, Supabase & PGlite

-- ============================================================================
-- 1. TAXONOMY HIERARCHY, COMBINED MENU COLLECTIONS & SKU CATEGORY LINKS
-- ============================================================================
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS level SMALLINT NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS species_scope TEXT[] NOT NULL DEFAULT ARRAY['Dogs','Cats']::TEXT[];

CREATE INDEX IF NOT EXISTS idx_categories_code ON categories(code);
CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parent_id);

CREATE TABLE IF NOT EXISTS menu_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_type TEXT NOT NULL CHECK (menu_type IN ('veterinary_diets', 'pharmacy')),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  dog_leaf_code TEXT,
  cat_leaf_code TEXT,
  species_available TEXT[] NOT NULL DEFAULT ARRAY['Dogs','Cats']::TEXT[],
  condition_tag TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_menu_collections_type ON menu_collections(menu_type, sort_order);

-- ============================================================================
-- 2. 45-FIELD PRODUCT & VARIANT MASTER EXTENSIONS
-- ============================================================================
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS parent_product_id TEXT,
  ADD COLUMN IF NOT EXISTS primary_category_code TEXT,
  ADD COLUMN IF NOT EXISTS subcategory_code TEXT,
  ADD COLUMN IF NOT EXISTS sub_subcategory_code TEXT,
  ADD COLUMN IF NOT EXISTS primary_leaf_id TEXT,
  ADD COLUMN IF NOT EXISTS applicable_species_tags TEXT[] NOT NULL DEFAULT ARRAY['Dogs']::TEXT[],
  ADD COLUMN IF NOT EXISTS life_stage TEXT,
  ADD COLUMN IF NOT EXISTS breed_size TEXT,
  ADD COLUMN IF NOT EXISTS breed_formula_tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS food_format TEXT,
  ADD COLUMN IF NOT EXISTS health_condition_tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS pack_size_value NUMERIC(12,3),
  ADD COLUMN IF NOT EXISTS pack_unit TEXT,
  ADD COLUMN IF NOT EXISTS mrp NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS pos_price NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS website_price NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS hsn_code TEXT,
  ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS prescription_check TEXT NOT NULL DEFAULT 'Not Required',
  ADD COLUMN IF NOT EXISTS product_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS website_visible BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS pos_visible BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS active_status BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS manufacturer_importer TEXT,
  ADD COLUMN IF NOT EXISTS country_of_origin TEXT,
  ADD COLUMN IF NOT EXISTS manufacturer_item_code TEXT,
  ADD COLUMN IF NOT EXISTS multipack_count INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS pack_item_form TEXT,
  ADD COLUMN IF NOT EXISTS warnings_storage TEXT,
  ADD COLUMN IF NOT EXISTS additional_image_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS shipping_weight_kg NUMERIC(8,3),
  ADD COLUMN IF NOT EXISTS shipping_dimensions_cm TEXT,
  ADD COLUMN IF NOT EXISTS shelf_storage_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_products_primary_leaf ON products(primary_leaf_id);
CREATE INDEX IF NOT EXISTS idx_products_parent_code ON products(parent_product_id);
CREATE INDEX IF NOT EXISTS idx_products_visibility ON products(active_status, website_visible, pos_visible);

ALTER TABLE product_variants
  ADD COLUMN IF NOT EXISTS parent_product_id TEXT,
  ADD COLUMN IF NOT EXISTS pack_size_value NUMERIC(12,3),
  ADD COLUMN IF NOT EXISTS pack_unit TEXT,
  ADD COLUMN IF NOT EXISTS mrp NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS pos_price NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS website_price NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS hsn_code TEXT,
  ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS prescription_check TEXT NOT NULL DEFAULT 'Not Required',
  ADD COLUMN IF NOT EXISTS product_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS website_visible BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS pos_visible BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS manufacturer_item_code TEXT,
  ADD COLUMN IF NOT EXISTS multipack_count INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS pack_item_form TEXT,
  ADD COLUMN IF NOT EXISTS shipping_weight_kg NUMERIC(8,3),
  ADD COLUMN IF NOT EXISTS shipping_dimensions_cm TEXT,
  ADD COLUMN IF NOT EXISTS shelf_storage_notes TEXT;

CREATE TABLE IF NOT EXISTS sku_category_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES product_variants(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  leaf_id TEXT NOT NULL,
  species TEXT NOT NULL,
  link_purpose TEXT NOT NULL DEFAULT 'Additional placement',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(sku, leaf_id)
);
CREATE INDEX IF NOT EXISTS idx_sku_cat_links_leaf ON sku_category_links(leaf_id);

-- ============================================================================
-- 3. SUPPLIERS & MULTI-SUPPLIER SKU LINKS
-- ============================================================================
ALTER TABLE suppliers
  ADD COLUMN IF NOT EXISTS supplier_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS lead_time_days INT DEFAULT 3,
  ADD COLUMN IF NOT EXISTS returns_near_expiry_policy TEXT;

ALTER TABLE supplier_products
  ADD COLUMN IF NOT EXISTS quoted_unit_cost NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS minimum_order_qty INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS is_preferred BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS quote_valid_until DATE,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_supplier_products_one_preferred
  ON supplier_products(variant_id)
  WHERE is_preferred = TRUE AND is_active = TRUE;

-- ============================================================================
-- 4. LOCATIONS, STOCK RECEIPTS (GRN) LIFECYCLE & ONE-TIME OPENING STOCK
-- ============================================================================
CREATE TABLE IF NOT EXISTS locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  address TEXT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO locations (code, name, address, is_default, is_active)
VALUES ('STORE-01', 'Dr. Venky''s Main Store — Hydershakote', 'Above Dwaraka Honda Showroom, Sun City, Hydershakote, Hyderabad 500091', TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE inventory_batches
  ADD COLUMN IF NOT EXISTS location_code TEXT NOT NULL DEFAULT 'STORE-01',
  ADD COLUMN IF NOT EXISTS shelf_bin TEXT,
  ADD COLUMN IF NOT EXISTS batch_mrp NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS landed_unit_cost NUMERIC(12,2);

ALTER TABLE stock_movements
  ADD COLUMN IF NOT EXISTS location_code TEXT NOT NULL DEFAULT 'STORE-01',
  ADD COLUMN IF NOT EXISTS shelf_bin TEXT;

-- Expand stock_movements movement_type check to support opening_stock, quarantine, reversal
DO $$
DECLARE
  c_name TEXT;
BEGIN
  SELECT conname INTO c_name
  FROM pg_constraint
  WHERE conrelid = 'stock_movements'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%movement_type%';
  IF c_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE stock_movements DROP CONSTRAINT %I', c_name);
  END IF;
  ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_movement_type_check CHECK (
    movement_type IN (
      'purchase_grn','opening_stock','sale_online','sale_pos','return_restock',
      'adjustment_in','adjustment_out','damage_writeoff','expiry_writeoff',
      'transfer_in','transfer_out','reservation','release','quarantine','reversal'
    )
  );
EXCEPTION WHEN others THEN NULL;
END $$;

ALTER TABLE goods_received_notes
  ADD COLUMN IF NOT EXISTS receipt_date DATE NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS invoice_date DATE,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'posted' CHECK (status IN ('draft','posted','cancelled')),
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS posted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_grn_supplier_invoice_active
  ON goods_received_notes(supplier_id, supplier_invoice_no)
  WHERE supplier_invoice_no IS NOT NULL AND supplier_invoice_no <> '' AND status <> 'cancelled';

ALTER TABLE grn_items
  ADD COLUMN IF NOT EXISTS line_no INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS location_code TEXT NOT NULL DEFAULT 'STORE-01',
  ADD COLUMN IF NOT EXISTS shelf_bin TEXT,
  ADD COLUMN IF NOT EXISTS billed_qty INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS free_qty_accepted INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rejected_qty INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS accepted_stock_qty INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS invoice_unit_cost NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS landed_unit_cost NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS batch_mrp NUMERIC(12,2);

CREATE TABLE IF NOT EXISTS opening_stock_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  sku TEXT NOT NULL,
  location_code TEXT NOT NULL DEFAULT 'STORE-01',
  batch_number TEXT NOT NULL,
  expiry_date DATE,
  opening_qty INT NOT NULL CHECK (opening_qty >= 0),
  reserved_qty INT NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  as_of_date DATE NOT NULL DEFAULT CURRENT_DATE,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(sku, location_code, batch_number)
);

-- Public read policy for menu_collections
ALTER TABLE menu_collections ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "Public read active menu_collections" ON menu_collections FOR SELECT USING (is_active = TRUE);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
