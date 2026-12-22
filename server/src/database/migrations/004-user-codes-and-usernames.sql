ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(60);
ALTER TABLE users ADD COLUMN IF NOT EXISTS user_code VARCHAR(32);
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique_idx ON users (LOWER(email)) WHERE email IS NOT NULL;

WITH base AS (
  SELECT
    id,
    CASE
      WHEN LENGTH(REGEXP_REPLACE(LOWER(SPLIT_PART(COALESCE(email, ''), '@', 1)), '[^a-z0-9._-]', '', 'g')) >= 3
        THEN LEFT(REGEXP_REPLACE(LOWER(SPLIT_PART(COALESCE(email, ''), '@', 1)), '[^a-z0-9._-]', '', 'g'), 50)
      ELSE RPAD(COALESCE(NULLIF(REGEXP_REPLACE(LOWER(SPLIT_PART(COALESCE(email, ''), '@', 1)), '[^a-z0-9._-]', '', 'g'), ''), 'usr'), 3, '0')
    END AS norm_username,
    RPAD(
      CASE
        WHEN LENGTH(REGEXP_REPLACE(LOWER(SPLIT_PART(COALESCE(email, ''), '@', 1)), '[^a-z]', '', 'g')) >= 4
          THEN LEFT(REGEXP_REPLACE(LOWER(SPLIT_PART(COALESCE(email, ''), '@', 1)), '[^a-z]', '', 'g'), 4)
        ELSE LEFT(REGEXP_REPLACE(LOWER(SPLIT_PART(COALESCE(email, ''), '@', 1)), '[^a-z0-9]', '', 'g'), 4)
      END,
      4,
      'x'
    ) || TO_CHAR(COALESCE(created_at, NOW()), 'YYYY') AS base_code,
    created_at
  FROM users
),
ranked AS (
  SELECT
    id,
    norm_username,
    ROW_NUMBER() OVER (PARTITION BY norm_username ORDER BY created_at ASC, id ASC) AS uname_rn,
    base_code,
    ROW_NUMBER() OVER (PARTITION BY base_code ORDER BY created_at ASC, id ASC) AS code_rn
  FROM base
)
UPDATE users u
SET
  username = COALESCE(
    u.username,
    CASE WHEN r.uname_rn = 1 THEN r.norm_username ELSE LEFT(r.norm_username, 44) || '-' || r.uname_rn::text END
  ),
  user_code = COALESCE(
    u.user_code,
    CASE WHEN r.code_rn = 1 THEN r.base_code ELSE r.base_code || '-' || r.code_rn::text END
  )
FROM ranked r
WHERE u.id = r.id
  AND (u.username IS NULL OR u.user_code IS NULL);

ALTER TABLE users ALTER COLUMN username SET NOT NULL;
ALTER TABLE users ALTER COLUMN user_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique_idx ON users (LOWER(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_user_code_unique_idx ON users (LOWER(user_code));

ALTER TABLE shops ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS user_code VARCHAR(32);

UPDATE shops s
SET
  user_id = owner_user.id,
  user_code = owner_user.user_code
FROM (
  SELECT DISTINCT ON (shop_id) id, shop_id, user_code
  FROM users
  ORDER BY shop_id, created_at ASC, id ASC
) owner_user
WHERE s.id = owner_user.shop_id
  AND (s.user_id IS NULL OR s.user_code IS NULL);

CREATE INDEX IF NOT EXISTS shops_user_code_idx ON shops (user_code);

ALTER TABLE categories ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS user_code VARCHAR(32);
UPDATE categories t
SET user_id = owner_user.id, user_code = owner_user.user_code
FROM (
  SELECT DISTINCT ON (shop_id) id, shop_id, user_code
  FROM users
  ORDER BY shop_id, created_at ASC, id ASC
) owner_user
WHERE t.shop_id = owner_user.shop_id
  AND (t.user_id IS NULL OR t.user_code IS NULL);
ALTER TABLE categories ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE categories ALTER COLUMN user_code SET NOT NULL;
CREATE INDEX IF NOT EXISTS categories_shop_user_code_idx ON categories (shop_id, user_code);
CREATE INDEX IF NOT EXISTS categories_user_code_idx ON categories (user_code);

ALTER TABLE units ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE units ADD COLUMN IF NOT EXISTS user_code VARCHAR(32);
UPDATE units t
SET user_id = owner_user.id, user_code = owner_user.user_code
FROM (
  SELECT DISTINCT ON (shop_id) id, shop_id, user_code
  FROM users
  ORDER BY shop_id, created_at ASC, id ASC
) owner_user
WHERE t.shop_id = owner_user.shop_id
  AND (t.user_id IS NULL OR t.user_code IS NULL);
ALTER TABLE units ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE units ALTER COLUMN user_code SET NOT NULL;
CREATE INDEX IF NOT EXISTS units_shop_user_code_idx ON units (shop_id, user_code);
CREATE INDEX IF NOT EXISTS units_user_code_idx ON units (user_code);

ALTER TABLE materials ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS user_code VARCHAR(32);
UPDATE materials t
SET user_id = owner_user.id, user_code = owner_user.user_code
FROM (
  SELECT DISTINCT ON (shop_id) id, shop_id, user_code
  FROM users
  ORDER BY shop_id, created_at ASC, id ASC
) owner_user
WHERE t.shop_id = owner_user.shop_id
  AND (t.user_id IS NULL OR t.user_code IS NULL);
ALTER TABLE materials ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE materials ALTER COLUMN user_code SET NOT NULL;
CREATE INDEX IF NOT EXISTS materials_shop_user_code_idx ON materials (shop_id, user_code);
CREATE INDEX IF NOT EXISTS materials_user_code_idx ON materials (user_code);

ALTER TABLE quotations ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS user_code VARCHAR(32);
UPDATE quotations t
SET user_id = owner_user.id, user_code = owner_user.user_code
FROM (
  SELECT DISTINCT ON (shop_id) id, shop_id, user_code
  FROM users
  ORDER BY shop_id, created_at ASC, id ASC
) owner_user
WHERE t.shop_id = owner_user.shop_id
  AND (t.user_id IS NULL OR t.user_code IS NULL);
ALTER TABLE quotations ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE quotations ALTER COLUMN user_code SET NOT NULL;
CREATE INDEX IF NOT EXISTS quotations_shop_user_code_idx ON quotations (shop_id, user_code);
CREATE INDEX IF NOT EXISTS quotations_user_code_idx ON quotations (user_code);

ALTER TABLE quotation_items ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE quotation_items ADD COLUMN IF NOT EXISTS user_code VARCHAR(32);
UPDATE quotation_items t
SET user_id = q.user_id, user_code = q.user_code
FROM quotations q
WHERE t.quotation_id = q.id
  AND (t.user_id IS NULL OR t.user_code IS NULL);
ALTER TABLE quotation_items ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE quotation_items ALTER COLUMN user_code SET NOT NULL;
CREATE INDEX IF NOT EXISTS quotation_items_user_code_idx ON quotation_items (user_code);

ALTER TABLE invoices ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS user_code VARCHAR(32);
UPDATE invoices t
SET user_id = owner_user.id, user_code = owner_user.user_code
FROM (
  SELECT DISTINCT ON (shop_id) id, shop_id, user_code
  FROM users
  ORDER BY shop_id, created_at ASC, id ASC
) owner_user
WHERE t.shop_id = owner_user.shop_id
  AND (t.user_id IS NULL OR t.user_code IS NULL);
ALTER TABLE invoices ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE invoices ALTER COLUMN user_code SET NOT NULL;
CREATE INDEX IF NOT EXISTS invoices_shop_user_code_idx ON invoices (shop_id, user_code);
CREATE INDEX IF NOT EXISTS invoices_user_code_idx ON invoices (user_code);

ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS user_code VARCHAR(32);
UPDATE invoice_items t
SET user_id = i.user_id, user_code = i.user_code
FROM invoices i
WHERE t.invoice_id = i.id
  AND (t.user_id IS NULL OR t.user_code IS NULL);
ALTER TABLE invoice_items ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE invoice_items ALTER COLUMN user_code SET NOT NULL;
CREATE INDEX IF NOT EXISTS invoice_items_user_code_idx ON invoice_items (user_code);
