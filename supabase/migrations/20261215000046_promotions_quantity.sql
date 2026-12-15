-- Quantity deals: every N units, the M cheapest get a percent off (100 = free).
ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS mechanic TEXT NOT NULL DEFAULT 'unit',
  ADD COLUMN IF NOT EXISTS buy_quantity INTEGER,
  ADD COLUMN IF NOT EXISTS discounted_quantity INTEGER;

ALTER TABLE promotions DROP CONSTRAINT IF EXISTS promotions_mechanic_check;
ALTER TABLE promotions
  ADD CONSTRAINT promotions_mechanic_check
  CHECK (mechanic IN ('unit', 'bundle'));

ALTER TABLE promotions DROP CONSTRAINT IF EXISTS promotions_bundle_shape_check;
ALTER TABLE promotions
  ADD CONSTRAINT promotions_bundle_shape_check
  CHECK (
    (
      mechanic = 'unit'
      AND buy_quantity IS NULL
      AND discounted_quantity IS NULL
    )
    OR (
      mechanic = 'bundle'
      AND buy_quantity >= 2
      AND discounted_quantity >= 1
      AND discounted_quantity < buy_quantity
      AND discount_type = 'percentage'
      AND discount_value >= 0
      AND discount_value <= 100
    )
  );
