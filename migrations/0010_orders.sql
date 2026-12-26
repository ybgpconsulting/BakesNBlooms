-- Checkout records created when a customer opens the WhatsApp order draft.
-- Deliberately minimal: no customer name, phone, address or cake message is stored.
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,                -- client-generated order key (UUID), also the idempotency key
  reference TEXT NOT NULL UNIQUE,     -- short reference included in the WhatsApp message, e.g. BNB-3F9A12C4
  items_json TEXT NOT NULL,           -- [{productId, name, weight, flavour, quantity, unitPrice, lineTotal}]
  item_count INTEGER NOT NULL,
  subtotal REAL NOT NULL,             -- recomputed by the Worker from catalogue prices
  delivery_pincode TEXT,
  status TEXT NOT NULL DEFAULT 'whatsapp_started'
    CHECK (status IN ('whatsapp_started', 'confirmed', 'delivered', 'cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS orders_created_idx ON orders(created_at);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status, created_at);
