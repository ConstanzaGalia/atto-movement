-- Cambios de prenda: stock atómico, historial y qty restante al cancelar.
-- Pegá el archivo completo en el SQL editor y dale Run (no un fragmento).

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS quantity_exchanged INTEGER NOT NULL DEFAULT 0;

ALTER TABLE order_items
  DROP CONSTRAINT IF EXISTS order_items_quantity_exchanged_check;
ALTER TABLE order_items
  ADD CONSTRAINT order_items_quantity_exchanged_check
  CHECK (quantity_exchanged >= 0 AND quantity_exchanged <= quantity);

CREATE TABLE IF NOT EXISTS order_exchanges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_order_item_id UUID REFERENCES order_items(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  from_product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  from_product_name TEXT NOT NULL,
  from_variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
  from_variant_color TEXT,
  from_variant_size_id UUID REFERENCES product_variant_sizes(id) ON DELETE SET NULL,
  from_variant_size TEXT,
  from_unit_price DECIMAL(10, 2) NOT NULL,
  to_product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  to_product_name TEXT NOT NULL,
  to_variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
  to_variant_color TEXT,
  to_variant_size_id UUID REFERENCES product_variant_sizes(id) ON DELETE SET NULL,
  to_variant_size TEXT,
  to_unit_price DECIMAL(10, 2) NOT NULL,
  credit_amount DECIMAL(10, 2) NOT NULL,
  charge_amount DECIMAL(10, 2) NOT NULL,
  delta DECIMAL(10, 2) NOT NULL,
  settlement_method TEXT NOT NULL CHECK (
    settlement_method IN ('transfer', 'mercadopago', 'cash', 'account_credit', 'gift_card', 'pending')
  ),
  settlement_status TEXT NOT NULL CHECK (
    settlement_status IN ('settled', 'pending_collect', 'pending_refund')
  ),
  gift_card_id UUID REFERENCES gift_cards(id) ON DELETE SET NULL,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_order_exchanges_order ON order_exchanges(order_id);
CREATE INDEX IF NOT EXISTS idx_order_exchanges_status ON order_exchanges(settlement_status);

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS source_exchange_id UUID REFERENCES order_exchanges(id) ON DELETE SET NULL;

ALTER TABLE gift_card_redemptions
  ADD COLUMN IF NOT EXISTS exchange_id UUID REFERENCES order_exchanges(id) ON DELETE SET NULL;

ALTER TABLE order_exchanges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage order_exchanges" ON order_exchanges;
CREATE POLICY "Admins manage order_exchanges" ON order_exchanges
  FOR ALL USING (
    EXISTS (SELECT 1 FROM admin_users WHERE admin_users.id = auth.uid())
  );

DROP POLICY IF EXISTS "Service role order_exchanges" ON order_exchanges;
CREATE POLICY "Service role order_exchanges" ON order_exchanges
  FOR ALL USING (auth.role() = 'service_role');

GRANT ALL ON order_exchanges TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION restore_order_stock(p_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $restore$
DECLARE
  v_restored timestamptz;
  item record;
  v_size_variants uuid[] := '{}';
  v_products uuid[] := '{}';
  v_id uuid;
  v_qty integer;
BEGIN
  SELECT stock_restored_at
  INTO v_restored
  FROM orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND OR v_restored IS NOT NULL THEN
    RETURN;
  END IF;

  FOR v_id IN
    SELECT DISTINCT pid
    FROM (
      SELECT product_id AS pid
      FROM order_items
      WHERE order_id = p_order_id AND product_id IS NOT NULL
      UNION
      SELECT pv.product_id
      FROM order_items oi
      JOIN product_variant_sizes pvs ON pvs.id = oi.variant_size_id
      JOIN product_variants pv ON pv.id = pvs.variant_id
      WHERE oi.order_id = p_order_id
    ) ids
    WHERE pid IS NOT NULL
    ORDER BY pid
  LOOP
    PERFORM 1 FROM products WHERE id = v_id FOR UPDATE;
  END LOOP;

  FOR v_id IN
    SELECT DISTINCT vid
    FROM (
      SELECT variant_id AS vid
      FROM order_items
      WHERE order_id = p_order_id AND variant_id IS NOT NULL
      UNION
      SELECT pvs.variant_id
      FROM order_items oi
      JOIN product_variant_sizes pvs ON pvs.id = oi.variant_size_id
      WHERE oi.order_id = p_order_id
    ) ids
    WHERE vid IS NOT NULL
    ORDER BY vid
  LOOP
    PERFORM 1 FROM product_variants WHERE id = v_id FOR UPDATE;
  END LOOP;

  FOR v_id IN
    SELECT DISTINCT variant_size_id
    FROM order_items
    WHERE order_id = p_order_id AND variant_size_id IS NOT NULL
    ORDER BY variant_size_id
  LOOP
    PERFORM 1 FROM product_variant_sizes WHERE id = v_id FOR UPDATE;
  END LOOP;

  FOR item IN
    SELECT product_id, variant_id, variant_size_id, quantity, quantity_exchanged, source_exchange_id
    FROM order_items
    WHERE order_id = p_order_id
  LOOP
    IF item.source_exchange_id IS NOT NULL THEN
      v_qty := COALESCE(item.quantity, 0);
    ELSE
      v_qty := GREATEST(COALESCE(item.quantity, 0) - COALESCE(item.quantity_exchanged, 0), 0);
    END IF;

    IF v_qty < 1 THEN
      CONTINUE;
    END IF;

    IF item.variant_size_id IS NOT NULL THEN
      UPDATE product_variant_sizes
      SET stock = stock + v_qty
      WHERE id = item.variant_size_id;

      SELECT variant_id INTO v_id FROM product_variant_sizes WHERE id = item.variant_size_id;
      IF v_id IS NOT NULL THEN
        v_size_variants := array_append(v_size_variants, v_id);
      END IF;
      IF item.product_id IS NOT NULL THEN
        v_products := array_append(v_products, item.product_id);
      END IF;
    ELSIF item.variant_id IS NOT NULL THEN
      UPDATE product_variants
      SET stock = stock + v_qty
      WHERE id = item.variant_id;
      IF item.product_id IS NOT NULL THEN
        v_products := array_append(v_products, item.product_id);
      END IF;
    ELSIF item.product_id IS NOT NULL THEN
      UPDATE products
      SET stock = stock + v_qty
      WHERE id = item.product_id;
    END IF;
  END LOOP;

  PERFORM sync_stock_totals(v_size_variants, v_products);

  UPDATE orders
  SET stock_restored_at = now(),
      updated_at = now()
  WHERE id = p_order_id;
END;
$restore$;

CREATE OR REPLACE FUNCTION exchange_order_item(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_order orders%ROWTYPE;
  v_from order_items%ROWTYPE;
  v_to_product products%ROWTYPE;
  v_qty integer;
  v_remaining integer;
  v_to_size_id uuid;
  v_to_variant_id uuid;
  v_to_product_id uuid;
  v_to_color text;
  v_to_size text;
  v_to_name text;
  v_to_price numeric;
  v_credit numeric;
  v_charge numeric;
  v_delta numeric;
  v_method text;
  v_status text;
  v_from_stock int;
  v_to_stock int;
  v_from_variant uuid;
  v_from_product uuid;
  v_lock uuid;
  v_exchange_id uuid;
  v_new_item_id uuid;
  v_size_variants uuid[] := '{}';
  v_products uuid[] := '{}';
  v_created_by uuid;
  v_notes text;
BEGIN
  IF payload IS NULL THEN
    RAISE EXCEPTION 'INVALID_PAYLOAD';
  END IF;

  v_qty := COALESCE((payload->>'quantity')::integer, 0);
  v_to_size_id := NULLIF(payload->>'to_variant_size_id', '')::uuid;
  v_to_price := COALESCE((payload->>'to_unit_price')::numeric, -1);
  v_credit := COALESCE((payload->>'credit_amount')::numeric, -1);
  v_charge := COALESCE((payload->>'charge_amount')::numeric, -1);
  v_delta := COALESCE((payload->>'delta')::numeric, 0);
  v_method := COALESCE(payload->>'settlement_method', 'pending');
  v_status := COALESCE(payload->>'settlement_status', 'pending_collect');
  v_to_name := COALESCE(NULLIF(payload->>'to_product_name', ''), 'producto');
  v_created_by := NULLIF(payload->>'created_by', '')::uuid;
  v_notes := NULLIF(payload->>'notes', '');

  IF v_qty < 1 THEN
    RAISE EXCEPTION 'INVALID_QTY';
  END IF;
  IF v_to_size_id IS NULL THEN
    RAISE EXCEPTION 'SIZE_REQUIRED';
  END IF;
  IF v_to_price < 0 OR v_credit < 0 OR v_charge < 0 THEN
    RAISE EXCEPTION 'INVALID_PRICE';
  END IF;
  IF v_method NOT IN ('transfer', 'mercadopago', 'cash', 'account_credit', 'gift_card', 'pending') THEN
    RAISE EXCEPTION 'INVALID_SETTLEMENT_METHOD';
  END IF;
  IF v_status NOT IN ('settled', 'pending_collect', 'pending_refund') THEN
    RAISE EXCEPTION 'INVALID_SETTLEMENT_STATUS';
  END IF;

  SELECT * INTO v_order
  FROM orders
  WHERE id = NULLIF(payload->>'order_id', '')::uuid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;
  IF v_order.status = 'cancelled' THEN
    RAISE EXCEPTION 'ORDER_CANCELLED';
  END IF;
  IF v_order.stock_restored_at IS NOT NULL THEN
    RAISE EXCEPTION 'ORDER_STOCK_RESTORED';
  END IF;

  SELECT * INTO v_from
  FROM order_items
  WHERE id = NULLIF(payload->>'from_order_item_id', '')::uuid
  FOR UPDATE;

  IF NOT FOUND OR v_from.order_id <> v_order.id THEN
    RAISE EXCEPTION 'ITEM_NOT_FOUND';
  END IF;

  v_remaining := v_from.quantity - COALESCE(v_from.quantity_exchanged, 0);
  IF v_qty > v_remaining THEN
    RAISE EXCEPTION 'INVALID_QTY';
  END IF;

  IF v_from.variant_size_id IS NOT NULL AND v_from.variant_size_id = v_to_size_id THEN
    RAISE EXCEPTION 'SAME_ITEM';
  END IF;

  IF ABS(v_credit - ROUND(v_from.product_price * v_qty, 2)) > 0.009 THEN
    RAISE EXCEPTION 'CREDIT_MISMATCH';
  END IF;
  IF ABS(v_charge - ROUND(v_to_price * v_qty, 2)) > 0.009 THEN
    RAISE EXCEPTION 'CHARGE_MISMATCH';
  END IF;
  IF ABS(v_delta - ROUND(v_charge - v_credit, 2)) > 0.009 THEN
    RAISE EXCEPTION 'DELTA_MISMATCH';
  END IF;

  SELECT pvs.stock, pvs.variant_id, pv.product_id, pv.color, pvs.size
  INTO v_to_stock, v_to_variant_id, v_to_product_id, v_to_color, v_to_size
  FROM product_variant_sizes pvs
  JOIN product_variants pv ON pv.id = pvs.variant_id
  WHERE pvs.id = v_to_size_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SIZE_NOT_FOUND';
  END IF;

  SELECT * INTO v_to_product FROM products WHERE id = v_to_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PRODUCT_NOT_FOUND';
  END IF;
  IF v_to_price > v_to_product.price + 0.009 THEN
    RAISE EXCEPTION 'PRICE_ABOVE_CATALOG';
  END IF;

  IF NULLIF(payload->>'to_product_id', '')::uuid IS NOT NULL
     AND NULLIF(payload->>'to_product_id', '')::uuid <> v_to_product_id THEN
    RAISE EXCEPTION 'SIZE_PRODUCT_MISMATCH';
  END IF;

  -- Mismo orden de locks que place_order: producto, variante, talle.
  FOR v_lock IN
    SELECT DISTINCT pid
    FROM unnest(ARRAY[v_from.product_id, v_to_product_id]) AS pid
    WHERE pid IS NOT NULL
    ORDER BY pid
  LOOP
    PERFORM 1 FROM products WHERE id = v_lock FOR UPDATE;
  END LOOP;

  FOR v_lock IN
    SELECT DISTINCT vid
    FROM unnest(ARRAY[v_from.variant_id, v_to_variant_id]) AS vid
    WHERE vid IS NOT NULL
    ORDER BY vid
  LOOP
    PERFORM 1 FROM product_variants WHERE id = v_lock FOR UPDATE;
  END LOOP;

  FOR v_lock IN
    SELECT DISTINCT sid
    FROM unnest(ARRAY[v_from.variant_size_id, v_to_size_id]) AS sid
    WHERE sid IS NOT NULL
    ORDER BY sid
  LOOP
    PERFORM 1 FROM product_variant_sizes WHERE id = v_lock FOR UPDATE;
  END LOOP;

  IF v_from.variant_size_id IS NOT NULL THEN
    SELECT pvs.stock, pvs.variant_id, pv.product_id
    INTO v_from_stock, v_from_variant, v_from_product
    FROM product_variant_sizes pvs
    JOIN product_variants pv ON pv.id = pvs.variant_id
    WHERE pvs.id = v_from.variant_size_id;

    UPDATE product_variant_sizes
    SET stock = stock + v_qty
    WHERE id = v_from.variant_size_id;

    v_size_variants := array_append(v_size_variants, v_from_variant);
    IF v_from.product_id IS NOT NULL THEN
      v_products := array_append(v_products, v_from.product_id);
    END IF;
  ELSIF v_from.variant_id IS NOT NULL THEN
    UPDATE product_variants
    SET stock = stock + v_qty
    WHERE id = v_from.variant_id;
    IF v_from.product_id IS NOT NULL THEN
      v_products := array_append(v_products, v_from.product_id);
    END IF;
  ELSIF v_from.product_id IS NOT NULL THEN
    UPDATE products
    SET stock = stock + v_qty
    WHERE id = v_from.product_id;
  END IF;

  SELECT stock INTO v_to_stock FROM product_variant_sizes WHERE id = v_to_size_id;
  IF v_to_stock < v_qty THEN
    RAISE EXCEPTION 'STOCK_INSUFFICIENT';
  END IF;

  UPDATE product_variant_sizes
  SET stock = stock - v_qty
  WHERE id = v_to_size_id;

  v_size_variants := array_append(v_size_variants, v_to_variant_id);
  v_products := array_append(v_products, v_to_product_id);

  INSERT INTO order_exchanges (
    order_id,
    from_order_item_id,
    quantity,
    from_product_id,
    from_product_name,
    from_variant_id,
    from_variant_color,
    from_variant_size_id,
    from_variant_size,
    from_unit_price,
    to_product_id,
    to_product_name,
    to_variant_id,
    to_variant_color,
    to_variant_size_id,
    to_variant_size,
    to_unit_price,
    credit_amount,
    charge_amount,
    delta,
    settlement_method,
    settlement_status,
    notes,
    created_by,
    settled_at
  )
  VALUES (
    v_order.id,
    v_from.id,
    v_qty,
    v_from.product_id,
    v_from.product_name,
    v_from.variant_id,
    v_from.variant_color,
    v_from.variant_size_id,
    v_from.variant_size,
    v_from.product_price,
    v_to_product_id,
    v_to_name,
    v_to_variant_id,
    COALESCE(NULLIF(payload->>'to_variant_color', ''), v_to_color),
    v_to_size_id,
    COALESCE(NULLIF(payload->>'to_variant_size', ''), v_to_size),
    v_to_price,
    ROUND(v_credit, 2),
    ROUND(v_charge, 2),
    ROUND(v_delta, 2),
    v_method,
    v_status,
    v_notes,
    v_created_by,
    CASE WHEN v_status = 'settled' THEN now() ELSE NULL END
  )
  RETURNING id INTO v_exchange_id;

  UPDATE order_items
  SET quantity_exchanged = COALESCE(quantity_exchanged, 0) + v_qty
  WHERE id = v_from.id;

  INSERT INTO order_items (
    order_id,
    product_id,
    product_name,
    product_price,
    quantity,
    subtotal,
    variant_id,
    variant_color,
    variant_size_id,
    variant_size,
    quantity_exchanged,
    source_exchange_id
  )
  VALUES (
    v_order.id,
    v_to_product_id,
    v_to_name,
    v_to_price,
    v_qty,
    ROUND(v_to_price * v_qty, 2),
    v_to_variant_id,
    COALESCE(NULLIF(payload->>'to_variant_color', ''), v_to_color),
    v_to_size_id,
    COALESCE(NULLIF(payload->>'to_variant_size', ''), v_to_size),
    0,
    v_exchange_id
  )
  RETURNING id INTO v_new_item_id;

  INSERT INTO stock_adjustments (
    product_id, variant_id, variant_size_id, delta, reason, created_by
  )
  VALUES
    (v_from.product_id, v_from.variant_id, v_from.variant_size_id, v_qty, 'cambio', v_created_by),
    (v_to_product_id, v_to_variant_id, v_to_size_id, -v_qty, 'cambio', v_created_by);

  PERFORM sync_stock_totals(v_size_variants, v_products);

  UPDATE orders SET updated_at = now() WHERE id = v_order.id;

  RETURN jsonb_build_object(
    'exchange_id', v_exchange_id,
    'to_order_item_id', v_new_item_id,
    'delta', ROUND(v_delta, 2)
  );
END;
$fn$;

GRANT EXECUTE ON FUNCTION exchange_order_item(jsonb) TO service_role;
