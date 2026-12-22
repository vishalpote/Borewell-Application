ALTER TABLE materials ADD CONSTRAINT materials_shop_id_id_unique UNIQUE (shop_id, id);

CREATE TABLE quotations (
  id UUID PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  quotation_number VARCHAR(32) NOT NULL,
  quotation_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  customer_name VARCHAR(160) NOT NULL,
  customer_mobile VARCHAR(20),
  customer_address TEXT,
  customer_gstin VARCHAR(15),
  place_of_supply VARCHAR(100),
  place_of_supply_state_code VARCHAR(2),
  is_gst BOOLEAN NOT NULL DEFAULT FALSE,
  subtotal NUMERIC(12, 2) NOT NULL,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  taxable_amount NUMERIC(12, 2) NOT NULL,
  total_gst NUMERIC(12, 2) NOT NULL DEFAULT 0,
  cgst NUMERIC(12, 2) NOT NULL DEFAULT 0,
  sgst NUMERIC(12, 2) NOT NULL DEFAULT 0,
  igst NUMERIC(12, 2) NOT NULL DEFAULT 0,
  grand_total NUMERIC(12, 2) NOT NULL,
  tax_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  shop_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT quotations_shop_id_id_unique UNIQUE (shop_id, id),
  CONSTRAINT quotations_shop_number_unique UNIQUE (shop_id, quotation_number),
  CONSTRAINT quotations_status_check CHECK (status IN ('draft'))
);
CREATE INDEX quotations_shop_date_idx ON quotations(shop_id, quotation_date);
CREATE INDEX quotations_shop_customer_idx ON quotations(shop_id, customer_name);

CREATE TABLE quotation_items (
  id UUID PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  quotation_id UUID NOT NULL,
  material_id UUID NOT NULL,
  line_number INTEGER NOT NULL,
  material_name VARCHAR(180) NOT NULL,
  specification JSONB NOT NULL DEFAULT '{}'::jsonb,
  hsn_code VARCHAR(20),
  unit_name VARCHAR(40) NOT NULL,
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  gst_rate NUMERIC(5, 2),
  price_includes_gst BOOLEAN NOT NULL,
  line_subtotal NUMERIC(12, 2) NOT NULL,
  discount_allocated NUMERIC(12, 2) NOT NULL DEFAULT 0,
  taxable_amount NUMERIC(12, 2) NOT NULL,
  gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT quotation_items_shop_quotation_fk FOREIGN KEY (shop_id, quotation_id) REFERENCES quotations(shop_id, id) ON DELETE CASCADE,
  CONSTRAINT quotation_items_shop_material_fk FOREIGN KEY (shop_id, material_id) REFERENCES materials(shop_id, id) ON DELETE RESTRICT,
  CONSTRAINT quotation_items_number_unique UNIQUE (quotation_id, line_number)
);
CREATE INDEX quotation_items_shop_quotation_idx ON quotation_items(shop_id, quotation_id);
