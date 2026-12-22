CREATE TABLE shops (
  id UUID PRIMARY KEY,
  shop_name VARCHAR(160) NOT NULL,
  owner_name VARCHAR(120) NOT NULL,
  address TEXT,
  mobile VARCHAR(20),
  alternate_mobile VARCHAR(20),
  email VARCHAR(254),
  gst_registered BOOLEAN NOT NULL DEFAULT FALSE,
  gstin VARCHAR(15),
  state VARCHAR(100),
  state_code VARCHAR(2),
  logo_url VARCHAR(500),
  pan_number VARCHAR(10),
  bank_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  upi_id VARCHAR(100),
  terms TEXT,
  invoice_footer TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
  id UUID PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'owner',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT users_shop_id_id_unique UNIQUE (shop_id, id)
);
CREATE INDEX users_shop_id_idx ON users(shop_id);

CREATE TABLE categories (
  id UUID PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT categories_shop_name_unique UNIQUE (shop_id, name),
  CONSTRAINT categories_shop_id_id_unique UNIQUE (shop_id, id)
);
CREATE INDEX categories_shop_active_idx ON categories(shop_id, active);

CREATE TABLE units (
  id UUID PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name VARCHAR(40) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT units_shop_name_unique UNIQUE (shop_id, name),
  CONSTRAINT units_shop_id_id_unique UNIQUE (shop_id, id)
);

CREATE TABLE materials (
  id UUID PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  category_id UUID NOT NULL,
  unit_id UUID NOT NULL,
  name VARCHAR(180) NOT NULL,
  type VARCHAR(40) NOT NULL DEFAULT 'other',
  brand VARCHAR(100),
  specification JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT,
  selling_price NUMERIC(12, 2) NOT NULL CHECK (selling_price >= 0),
  gst_rate NUMERIC(5, 2) CHECK (gst_rate IS NULL OR (gst_rate >= 0 AND gst_rate <= 100)),
  hsn_code VARCHAR(20),
  price_includes_gst BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT materials_shop_category_fk FOREIGN KEY (shop_id, category_id) REFERENCES categories(shop_id, id) ON DELETE RESTRICT,
  CONSTRAINT materials_shop_unit_fk FOREIGN KEY (shop_id, unit_id) REFERENCES units(shop_id, id) ON DELETE RESTRICT
);
CREATE INDEX materials_shop_category_active_idx ON materials(shop_id, category_id, active);
CREATE INDEX materials_shop_name_idx ON materials(shop_id, name);

