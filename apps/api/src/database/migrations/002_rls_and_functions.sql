-- Dr. Venky's Pet Store — RLS Policies & Atomic Inventory/POS Functions

-- ============================================================================
-- 1. ATOMIC STOCK RESERVATION & FEFO DEDUCTION FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION reserve_variant_stock(
  p_variant_id UUID,
  p_order_id UUID,
  p_qty INT,
  p_ttl_minutes INT DEFAULT 15
) RETURNS BOOLEAN AS $$
DECLARE
  v_available INT;
BEGIN
  SELECT (stock_on_hand - stock_reserved) INTO v_available
  FROM product_variants
  WHERE id = p_variant_id
  FOR UPDATE;

  IF v_available IS NULL OR v_available < p_qty THEN
    RETURN FALSE;
  END IF;

  UPDATE product_variants
  SET stock_reserved = stock_reserved + p_qty
  WHERE id = p_variant_id;

  INSERT INTO stock_reservations (variant_id, order_id, quantity, status, expires_at)
  VALUES (p_variant_id, p_order_id, p_qty, 'reserved', NOW() + (p_ttl_minutes || ' minutes')::INTERVAL);

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION release_order_reservations(p_order_id UUID) RETURNS VOID AS $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT id, variant_id, quantity
    FROM stock_reservations
    WHERE order_id = p_order_id AND status = 'reserved'
    FOR UPDATE
  LOOP
    UPDATE product_variants
    SET stock_reserved = GREATEST(0, stock_reserved - r.quantity)
    WHERE id = r.variant_id;

    UPDATE stock_reservations
    SET status = 'released'
    WHERE id = r.id;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION commit_stock_fefo(
  p_variant_id UUID,
  p_qty INT,
  p_movement_type TEXT,
  p_reference_type TEXT,
  p_reference_id TEXT,
  p_actor_id UUID DEFAULT NULL,
  p_from_reservation BOOLEAN DEFAULT FALSE
) RETURNS BOOLEAN AS $$
DECLARE
  v_on_hand INT;
  v_reserved INT;
  v_remaining INT := p_qty;
  v_batch RECORD;
  v_take INT;
  v_new_balance INT;
BEGIN
  SELECT stock_on_hand, stock_reserved INTO v_on_hand, v_reserved
  FROM product_variants
  WHERE id = p_variant_id
  FOR UPDATE;

  IF v_on_hand IS NULL OR v_on_hand < p_qty THEN
    RETURN FALSE;
  END IF;

  IF NOT p_from_reservation AND (v_on_hand - COALESCE(v_reserved, 0)) < p_qty THEN
    RETURN FALSE;
  END IF;

  -- Deduct from active, non-expired batches in FEFO order if batches exist
  FOR v_batch IN
    SELECT id, available_qty
    FROM inventory_batches
    WHERE variant_id = p_variant_id
      AND status = 'active'
      AND available_qty > 0
      AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
    ORDER BY expiry_date ASC NULLS LAST, received_at ASC
    FOR UPDATE
  LOOP
    EXIT WHEN v_remaining <= 0;
    v_take := LEAST(v_batch.available_qty, v_remaining);
    UPDATE inventory_batches
    SET available_qty = available_qty - v_take,
        status = CASE WHEN available_qty - v_take = 0 THEN 'exhausted' ELSE 'active' END
    WHERE id = v_batch.id;
    v_remaining := v_remaining - v_take;
  END LOOP;

  v_new_balance := v_on_hand - p_qty;

  UPDATE product_variants
  SET stock_on_hand = v_new_balance,
      stock_reserved = CASE WHEN p_from_reservation THEN GREATEST(0, stock_reserved - p_qty) ELSE stock_reserved END
  WHERE id = p_variant_id;

  INSERT INTO stock_movements (
    variant_id, movement_type, quantity_delta, balance_after,
    reference_type, reference_id, actor_id
  ) VALUES (
    p_variant_id, p_movement_type, -p_qty, v_new_balance,
    p_reference_type, p_reference_id, p_actor_id
  );

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 2. SUPABASE ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE pet_profiles ENABLE ROW LEVEL SECURITY;

-- Public catalog read policies
DO $$ BEGIN
  CREATE POLICY "Public read active products" ON products FOR SELECT USING (status = 'active');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Public read active variants" ON product_variants FOR SELECT USING (is_active = TRUE);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Public read active brands" ON brands FOR SELECT USING (is_active = TRUE);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Public read active categories" ON categories FOR SELECT USING (is_active = TRUE);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
