-- Saves the SKU the admin form and menu importer already collect (used to spot duplicates).
-- Not unique: older menus may repeat a code, and that must not block a save.
ALTER TABLE products ADD COLUMN sku TEXT;
CREATE INDEX IF NOT EXISTS products_sku_idx ON products(sku);

-- Product pages link to their category through these copies; refresh any that are missing or stale.
UPDATE products
SET category_name = (SELECT c.name FROM categories AS c WHERE c.id = products.category_id),
    category_slug = (SELECT c.slug FROM categories AS c WHERE c.id = products.category_id)
WHERE EXISTS (SELECT 1 FROM categories AS c WHERE c.id = products.category_id);
