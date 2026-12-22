CREATE SEQUENCE IF NOT EXISTS user_code_seq START WITH 1 INCREMENT BY 1 MINVALUE 1;

WITH existing_max AS (
  SELECT COALESCE(MAX(SUBSTRING(user_code FROM 2)::INTEGER), 0) AS max_num
  FROM users
  WHERE user_code ~ '^X[0-9]+$'
),
to_update AS (
  SELECT
    id,
    'X' || LPAD(
      (em.max_num + ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC))::text,
      3,
      '0'
    ) AS next_code
  FROM users
  CROSS JOIN existing_max em
  WHERE user_code !~ '^X[0-9]{3,}$'
)
UPDATE users u
SET user_code = tu.next_code
FROM to_update tu
WHERE u.id = tu.id;

UPDATE shops s
SET user_code = u.user_code
FROM users u
WHERE s.user_id = u.id
  AND s.user_code IS DISTINCT FROM u.user_code;

UPDATE categories c
SET user_code = u.user_code
FROM users u
WHERE c.user_id = u.id
  AND c.user_code IS DISTINCT FROM u.user_code;

UPDATE units un
SET user_code = u.user_code
FROM users u
WHERE un.user_id = u.id
  AND un.user_code IS DISTINCT FROM u.user_code;

UPDATE materials m
SET user_code = u.user_code
FROM users u
WHERE m.user_id = u.id
  AND m.user_code IS DISTINCT FROM u.user_code;

UPDATE quotations q
SET
  user_code = u.user_code,
  shop_snapshot = CASE
    WHEN q.shop_snapshot ? 'userCode'
      THEN jsonb_set(q.shop_snapshot, '{userCode}', to_jsonb(u.user_code))
    ELSE q.shop_snapshot
  END
FROM users u
WHERE q.user_id = u.id
  AND q.user_code IS DISTINCT FROM u.user_code;

UPDATE quotation_items qi
SET user_code = u.user_code
FROM users u
WHERE qi.user_id = u.id
  AND qi.user_code IS DISTINCT FROM u.user_code;

UPDATE invoices i
SET
  user_code = u.user_code,
  shop_snapshot = CASE
    WHEN i.shop_snapshot ? 'userCode'
      THEN jsonb_set(i.shop_snapshot, '{userCode}', to_jsonb(u.user_code))
    ELSE i.shop_snapshot
  END
FROM users u
WHERE i.user_id = u.id
  AND i.user_code IS DISTINCT FROM u.user_code;

UPDATE invoice_items ii
SET user_code = u.user_code
FROM users u
WHERE ii.user_id = u.id
  AND ii.user_code IS DISTINCT FROM u.user_code;

SELECT SETVAL(
  'user_code_seq',
  GREATEST(
    COALESCE((SELECT MAX(SUBSTRING(user_code FROM 2)::INTEGER) FROM users WHERE user_code ~ '^X[0-9]+$'), 0),
    1
  ),
  EXISTS (SELECT 1 FROM users WHERE user_code ~ '^X[0-9]+$')
);
