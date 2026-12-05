-- D6: extend Orders without adding a table or changing historical totals.
BEGIN;

-- Existing orders retain zero shipping; the default is then set for future orders.
ALTER TABLE "orders"
ADD COLUMN "shipping_fee" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "expires_at" TIMESTAMP(3),
ADD COLUMN "idempotency_key" VARCHAR(128),
ADD COLUMN "request_fingerprint" CHAR(64),
ADD COLUMN "confirmed_at" TIMESTAMP(3),
ADD COLUMN "paid_at" TIMESTAMP(3),
ADD COLUMN "cancelled_at" TIMESTAMP(3),
ADD COLUMN "cancel_reason" VARCHAR(500);

ALTER TABLE "orders" ALTER COLUMN "shipping_fee" SET DEFAULT 30000;

-- NULL keys on historical orders are intentional. New checkout requires a key.
CREATE UNIQUE INDEX "orders_buyer_id_idempotency_key_key" ON "orders"("buyer_id", "idempotency_key");
CREATE INDEX "orders_status_expires_at_idx" ON "orders"("status", "expires_at");

COMMIT;
